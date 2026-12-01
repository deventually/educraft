import type { Route } from "./+types/api.work-documents";
import { z } from "zod";
import { MAX_DOC_SIZE, validateDocFile } from "~/lib/documents/extract";
import { getToolBySlug } from "~/lib/registry";
import { requireUser } from "~/server/auth.server";
import { getGeneration } from "~/server/repositories/generations.server";
import { keepWorkDocuments } from "~/server/repositories/workDocuments.server";
import { studentWorkKeptHere } from "~/server/studentWorkSeal.server";

/** As many files as a document field takes at once. */
const MAX_FILES = 10;
const MAX_CODES = 500;

const KeepBodySchema = z.object({
  generationId: z.string().min(1).max(100),
  field: z.string().min(1).max(100),
  trackId: z.string().max(100).optional(),
  files: z.array(z.instanceof(File)).max(MAX_FILES),
  codes: z
    .string()
    .max(64 * 1024)
    .optional()
    .transform((raw, ctx) => {
      if (!raw) return undefined;
      const parsed = z
        .record(z.string().max(200), z.string().max(200))
        .refine((r) => Object.keys(r).length <= MAX_CODES)
        .safeParse(JSON.parse(raw));
      if (!parsed.success) ctx.addIssue({ code: "custom", message: "codes" });
      return parsed.data;
    }),
});

/**
 * Resource route (no UI): keep the originals of student work and the anonymiseerpoort's
 * names with the teacher's own work, so going on brings them back (BESLUIT-2026-12-01-2).
 * Only a tool that handles student work, only its document field, only PDF or Word; sealed
 * in the repository. Off (404) where the server has no key.
 */
export async function action({ request }: Route.ActionArgs) {
  const user = await requireUser(request);
  if (!studentWorkKeptHere()) return Response.json({ error: "off" }, { status: 404 });
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > MAX_FILES * MAX_DOC_SIZE + 128 * 1024)
    return Response.json({ error: "tooLarge" }, { status: 413 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "invalid" }, { status: 400 });
  }
  let parsed: ReturnType<typeof KeepBodySchema.safeParse>;
  try {
    parsed = KeepBodySchema.safeParse({
      generationId: form.get("generationId"),
      field: form.get("field"),
      trackId: form.get("trackId") ?? undefined,
      files: form.getAll("file"),
      codes: form.get("codes") ?? undefined,
    });
  } catch {
    return Response.json({ error: "invalid" }, { status: 400 });
  }
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  const body = parsed.data;

  const generation = await getGeneration(user.id, body.generationId);
  if (!generation) return Response.json({ error: "notFound" }, { status: 404 });
  const tool = getToolBySlug(generation.toolSlug);
  const field = tool?.inputs.find((f) => f.name === body.field && f.kind === "document");
  if (!tool?.handlesStudentWork || !field)
    return Response.json({ error: "invalid" }, { status: 400 });
  if (body.files.some((f) => validateDocFile(f.size, f.type)))
    return Response.json({ error: "invalid" }, { status: 400 });

  const files = await Promise.all(
    body.files.map(async (f) => ({
      field: field.name,
      name: f.name.slice(0, 200),
      type: f.type,
      bytes: new Uint8Array(await f.arrayBuffer()),
    })),
  );
  const kept = await keepWorkDocuments(user.id, generation.id, {
    files,
    codes: body.codes,
    trackId: body.trackId,
  });
  return kept ? Response.json({ ok: true }) : Response.json({ error: "notFound" }, { status: 404 });
}
