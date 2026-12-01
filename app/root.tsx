import {
  data,
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLoaderData,
  useRouteLoaderData,
} from "react-router";

import type { Route } from "./+types/root";
import "./app.css";
import "~/lib/zodCsp";
import { ToastProvider, useFlashToast } from "~/components/Toast";
import { LimitToast } from "~/components/usage/LimitToast";
import { AiLeaveGuard } from "~/components/AiLeaveGuard";
import { DEFAULT_LOCALE, getMessages, type Locale } from "~/lib/i18n";
import { getLocale } from "~/lib/i18n/locale.server";
import { getUser } from "~/server/auth.server";
import { portfolioAccess } from "~/server/portfolioAccess.server";
import { effectiveFeatures } from "~/server/availability.server";
import { takeFlash } from "~/server/flash.server";
import { dictationEnabled } from "~/server/speechToText.server";
import { announcementsFor } from "~/server/repositories/announcements.server";
import { DEFAULT_TIME_ZONE, todayIn } from "~/lib/calendar/weeks";
import { securityHeadersMiddleware } from "~/server/securityHeaders.server";
import { requestIdMiddleware } from "~/server/requestId.server";
import { ErrorReportHint } from "~/components/ErrorReportHint";
import { sessionRefreshMiddleware } from "~/server/session.server";
import { currentTenantOrNull, tenantRouting } from "~/server/tenants.server";
import { DictationProvider } from "~/lib/speech/dictation";
import type { FeatureId } from "~/lib/features";
import { PageTitle } from "~/components/ui";

/** The body font, preloaded so text renders in Inter without a late swap (self-hosted, P1). */
export const links: Route.LinksFunction = () => [
  {
    rel: "preload",
    href: "/fonts/inter-normal-latin.woff2",
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous",
  },
];

/**
 * Every response, also `/api/*` and exports (not just pages): first a request id (for the
 * error log), then the security headers, the institution of the address (its own database, or
 * 404) and the sliding 8-hour session window (every request counts as activity, P1-4).
 */
export const middleware: Route.MiddlewareFunction[] = [
  requestIdMiddleware,
  securityHeadersMiddleware,
  tenantRouting,
  sessionRefreshMiddleware,
];

export async function loader({ request }: Route.LoaderArgs) {
  const user = await getUser(request);
  // A redirecting action's one-shot toast (P16), cleared as it is read.
  const { flash, clearCookie } = await takeFlash(request);
  const body = {
    locale: getLocale(request),
    flash,
    // Only the display-safe fields reach the client (never the password hash).
    // `portfolio` and `features`: which parts the menu shows (P27, P28.3); the routes
    // enforce them.
    user: user
      ? {
          name: user.name,
          role: user.role,
          portfolio: await portfolioAccess(user),
          features: Object.fromEntries(
            Object.entries(await effectiveFeatures(user)).map(([id, d]) => [id, d.on]),
          ) as Record<FeatureId, boolean>,
        }
      : null,
    // The admin's banners for this user (closed ones stay away).
    announcements: user
      ? await announcementsFor(user.id, todayIn(DEFAULT_TIME_ZONE, new Date()))
      : [],
    // Dictation needs a speech server (`speechToText` in config/models.json).
    dictation: user ? dictationEnabled() : false,
    // On the platform address the shell shows only the platform's own pages.
    platform: currentTenantOrNull()?.platform === true,
  };
  return data(body, clearCookie ? { headers: { "Set-Cookie": clearCookie } } : undefined);
}

export function meta({ loaderData: data }: Route.MetaArgs) {
  const m = getMessages(data?.locale);
  return [{ title: m.meta.homeTitle }, { name: "description", content: m.meta.description }];
}

export function Layout({ children }: { children: React.ReactNode }) {
  const data = useRouteLoaderData<typeof loader>("root");
  const locale: Locale = data?.locale ?? DEFAULT_LOCALE;
  return (
    <html lang={locale}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  // Wraps every route (incl. the auth routes outside AppShell) and sits above
  // every Form/action, so the toast viewport is available app-wide. The
  // viewport renders inside <body> via ToastProvider, with the root loader
  // context useT() needs.
  return (
    <ToastProvider>
      <FlashToast />
      <TeacherLimitToast />
      <DictationProvider enabled={useLoaderData<typeof loader>().dictation}>
        {/* Leaving while the AI works asks: keep running, stop, or stay. */}
        <AiLeaveGuard>
          <Outlet />
        </AiLeaveGuard>
      </DictationProvider>
    </ToastProvider>
  );
}

/** The monthly AI limit as a toast, for a signed-in teacher (admins have no limit). */
function TeacherLimitToast() {
  const user = useLoaderData<typeof loader>().user;
  return user && user.role !== "admin" ? <LimitToast /> : null;
}

/** Shows the root loader's flash (P16) inside the provider. */
function FlashToast() {
  useFlashToast(useLoaderData<typeof loader>().flash);
  return null;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const data = useRouteLoaderData<typeof loader>("root");
  const m = getMessages(data?.locale);
  let message = m.error.title;
  let details = m.error.generic;
  let stack: string | undefined;
  // A 404 is a wrong link, not a bug: nothing to report.
  let reportable = true;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? m.error.notFoundTitle : m.error.serverErrorTitle;
    details = error.status === 404 ? m.error.notFound : error.statusText || details;
    reportable = error.status >= 500;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="pt-16 p-4 container mx-auto">
      <PageTitle>{message}</PageTitle>
      <p>{details}</p>
      {reportable && <ErrorReportHint />}
      {stack && (
        <pre className="w-full p-4 overflow-x-auto">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
