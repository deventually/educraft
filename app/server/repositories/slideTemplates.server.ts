/**
 * PowerPoint templates (P30.7b): at most one per teacher, one per team and one for the school.
 * Repository rule: a teacher reads and changes only their own; a team's template is set and
 * removed by the team's lead and read by its members; the school's is set and removed by an
 * admin and read by everyone of the institution (each institution has its own database). All
 * checked in the WHERE clause or before the write. The file was checked at the boundary
 * (`checkPptxTemplate`) before it gets here.
 */
import { randomUUID } from "node:crypto";
import { and, asc, eq, sql } from "drizzle-orm";
import { getDb } from "../db.server";
import { slideTemplates, teamMembers, teams } from "../schema.server";

type OwnerKind = "user" | "team" | "school";
/** The one owner id of the school's template. */
const SCHOOL = "school";

export interface SlideTemplateInfo {
  id: string;
  name: string;
  scope: "own" | "team" | "school";
  /** The team's name, for a team template. */
  teamName?: string;
  createdAt: Date;
}

function save(kind: OwnerKind, ownerId: string, name: string, bytes: Uint8Array): void {
  const db = getDb();
  db.transaction((tx) => {
    tx.delete(slideTemplates)
      .where(and(eq(slideTemplates.ownerKind, kind), eq(slideTemplates.ownerId, ownerId)))
      .run();
    tx.insert(slideTemplates)
      .values({
        id: randomUUID(),
        ownerKind: kind,
        ownerId,
        name: name.slice(0, 200),
        data: Buffer.from(bytes),
        size: bytes.byteLength,
        createdAt: new Date(),
      })
      .run();
  });
}

function remove(kind: OwnerKind, ownerId: string): void {
  getDb()
    .delete(slideTemplates)
    .where(and(eq(slideTemplates.ownerKind, kind), eq(slideTemplates.ownerId, ownerId)))
    .run();
}

function leads(userId: string, teamId: string): boolean {
  return !!getDb()
    .select({ lead: teamMembers.isLead })
    .from(teamMembers)
    .where(
      and(
        eq(teamMembers.teamId, teamId),
        eq(teamMembers.userId, userId),
        eq(teamMembers.isLead, true),
      ),
    )
    .get();
}

export async function saveOwnTemplate(userId: string, name: string, bytes: Uint8Array) {
  save("user", userId, name, bytes);
}

export async function deleteOwnTemplate(userId: string): Promise<void> {
  remove("user", userId);
}

/** Only the team's lead; false for anyone else. */
export async function saveTeamTemplate(
  callerId: string,
  teamId: string,
  name: string,
  bytes: Uint8Array,
): Promise<boolean> {
  if (!leads(callerId, teamId)) return false;
  save("team", teamId, name, bytes);
  return true;
}

export async function deleteTeamTemplate(callerId: string, teamId: string): Promise<boolean> {
  if (!leads(callerId, teamId)) return false;
  remove("team", teamId);
  return true;
}

/** The team's template as its lead sees it on the team page; null for anyone else. */
export async function getTeamTemplate(
  callerId: string,
  teamId: string,
): Promise<{ name: string; createdAt: Date } | null> {
  if (!leads(callerId, teamId)) return null;
  return (
    getDb()
      .select({ name: slideTemplates.name, createdAt: slideTemplates.createdAt })
      .from(slideTemplates)
      .where(and(eq(slideTemplates.ownerKind, "team"), eq(slideTemplates.ownerId, teamId)))
      .get() ?? null
  );
}

/** Only an admin; false for anyone else. */
export async function saveSchoolTemplate(
  caller: { role: string },
  name: string,
  bytes: Uint8Array,
): Promise<boolean> {
  if (caller.role !== "admin") return false;
  save("school", SCHOOL, name, bytes);
  return true;
}

export async function deleteSchoolTemplate(caller: { role: string }): Promise<boolean> {
  if (caller.role !== "admin") return false;
  remove("school", SCHOOL);
  return true;
}

/** The school's template as an admin sees it on the organisation page; null for anyone else. */
export async function getSchoolTemplate(caller: {
  role: string;
}): Promise<{ name: string; createdAt: Date } | null> {
  if (caller.role !== "admin") return null;
  return (
    getDb()
      .select({ name: slideTemplates.name, createdAt: slideTemplates.createdAt })
      .from(slideTemplates)
      .where(and(eq(slideTemplates.ownerKind, "school"), eq(slideTemplates.ownerId, SCHOOL)))
      .get() ?? null
  );
}

/** Where the caller may read a template: their own, one of a team they are in, the school's. */
const readableBy = (userId: string) =>
  sql`((${slideTemplates.ownerKind} = 'user' and ${slideTemplates.ownerId} = ${userId})
    or (${slideTemplates.ownerKind} = 'team' and exists (select 1 from ${teamMembers} m
      where m.team_id = ${slideTemplates.ownerId} and m.user_id = ${userId}))
    or (${slideTemplates.ownerKind} = 'school' and ${slideTemplates.ownerId} = ${SCHOOL}))`;

const ORDER: Record<string, number> = { user: 0, team: 1, school: 2 };
const SCOPE = { user: "own", team: "team", school: "school" } as const;

/** The templates the caller may use: their own first, then their teams' by team name, then the school's. */
export async function listTemplatesForUser(userId: string): Promise<SlideTemplateInfo[]> {
  const rows = getDb()
    .select({
      id: slideTemplates.id,
      name: slideTemplates.name,
      kind: slideTemplates.ownerKind,
      teamName: teams.name,
      createdAt: slideTemplates.createdAt,
    })
    .from(slideTemplates)
    .leftJoin(
      teams,
      and(eq(slideTemplates.ownerKind, "team"), eq(teams.id, slideTemplates.ownerId)),
    )
    .where(readableBy(userId))
    .orderBy(asc(slideTemplates.ownerKind), asc(teams.name))
    .limit(50)
    .all();
  return rows
    .sort((a, b) => (ORDER[a.kind] ?? 3) - (ORDER[b.kind] ?? 3))
    .map((r) => ({
      id: r.id,
      name: r.name,
      scope: SCOPE[r.kind as OwnerKind],
      ...(r.kind === "team" && r.teamName ? { teamName: r.teamName } : {}),
      createdAt: r.createdAt,
    }));
}

/** The file, if the caller may use it; null otherwise (also for an unknown id). */
export async function getTemplateFile(userId: string, id: string): Promise<Uint8Array | null> {
  const row = getDb()
    .select({ data: slideTemplates.data })
    .from(slideTemplates)
    .where(and(eq(slideTemplates.id, id), readableBy(userId)))
    .get();
  return row ? new Uint8Array(row.data) : null;
}
