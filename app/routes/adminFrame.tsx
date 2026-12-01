import { Outlet } from "react-router";
import type { Route } from "./+types/adminFrame";
import { isOwner, requireUser } from "~/server/auth.server";
import { adminHealth } from "~/server/health.server";
import { gateHealth } from "~/server/repositories/gateCounts.server";
import { AdminFrame } from "~/components/admin/AdminFrame";

/**
 * Pathless layout around Teams and AI use (stuk 11): both are in the menu of Beheer but live
 * outside /admin, because teachers use them too. An admin keeps the Beheer menu on the left;
 * anyone else sees the page alone. The pages check access themselves, as before.
 */
export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireUser(request);
  if (user.role !== "admin") return { admin: null };
  return {
    admin: { isOwner: await isOwner(user), health: adminHealth(), gate: await gateHealth() },
  };
}

export default function AdminFrameLayout({ loaderData }: Route.ComponentProps) {
  return loaderData.admin ? (
    <AdminFrame data={loaderData.admin}>
      <Outlet />
    </AdminFrame>
  ) : (
    <Outlet />
  );
}
