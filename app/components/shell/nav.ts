import { cn } from "~/lib/utils";

export function navLinkClass(isActive: boolean) {
  return cn(
    "rounded-full px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600",
    isActive ? "bg-white text-slate-900 shadow-sm" : "text-slate-700 hover:text-slate-900",
  );
}

/** A link inside a white panel (a submenu, the account menu, the phone menu). */
export function menuLinkClass(isActive: boolean) {
  return cn(
    "rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600",
    isActive
      ? "bg-slate-100 text-slate-900"
      : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
  );
}
