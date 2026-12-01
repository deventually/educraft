import { layout, route } from "@react-router/dev/routes";
import type { RouteArea } from "./types";

/**
 * AI use and costs (PR C): one page for every role; the server decides who sees what. For an
 * admin it sits in the frame of Beheer (stuk 11), whose menu links here.
 */
export const usage: RouteArea = {
  shell: [
    layout("routes/adminFrame.tsx", { id: "admin-frame-usage" }, [
      route("usage", "routes/usage.tsx"),
    ]),
  ],
};
