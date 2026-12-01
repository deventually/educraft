import type { Route } from "./+types/admin.slide-template";
import { requireRole } from "~/server/auth.server";
import { deleteSchoolTemplate, saveSchoolTemplate } from "~/server/repositories/slideTemplates.server";
import { readTemplateForm } from "~/server/slideTemplateUpload.server";

/**
 * Resource route (no UI): POST /admin/slide-template → the school's PowerPoint template, upload
 * or remove, by an admin only (the form is on Beheer → Organisatie). Every teacher of the
 * institution can choose it when exporting slides. Anyone else gets a 403 before the body is read.
 */
export async function action({ request }: Route.ActionArgs) {
  const admin = await requireRole(request, "admin");
  const form = await readTemplateForm(request);
  if ("error" in form) return { error: form.error };
  if (form.intent === "delete") {
    await deleteSchoolTemplate(admin);
    return { ok: "deleted" as const };
  }
  await saveSchoolTemplate(admin, form.name, form.bytes);
  return { ok: "saved" as const, name: form.name };
}
