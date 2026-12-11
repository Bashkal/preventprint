import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, LOCALE_COOKIE, hasLocale, type Locale } from "@/lib/i18n/config";

/**
 * 1. Every page lives under /en or /tr. A path without a language (e.g. an old link to /blueprints/x)
 *    is redirected: the last language the visitor used (cookie), otherwise the browser's language.
 * 2. Opening a /en or /tr page remembers that language in a cookie.
 * 3. Team pages, sign-in and register: keeps the Supabase session fresh and keeps signed-out
 *    visitors out of /team. Public pages skip this so they stay static and cached.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const first = pathname.split("/")[1];

  // Email confirmation link: no language prefix, handled by app/auth/callback
  if (pathname.startsWith("/auth/")) return NextResponse.next({ request });
  // API routes (e.g. the daily Supabase keep-alive from Vercel Cron) have no language prefix
  if (pathname.startsWith("/api/")) return NextResponse.next({ request });

  if (!hasLocale(first)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${preferredLocale(request)}${pathname === "/" ? "" : pathname}`;
    url.search = search;
    return NextResponse.redirect(url);
  }

  const lang = first;
  const rest = pathname.slice(lang.length + 1) || "/";
  let response = NextResponse.next({ request });

  const teamArea = rest === "/team" || rest.startsWith("/team/");
  const authPage = rest === "/login" || rest === "/register";
  if (teamArea || authPage) {
    const { signedIn, response: withCookies } = await session(request);
    response = withCookies;
    if (!signedIn && teamArea) {
      const url = request.nextUrl.clone();
      url.pathname = `/${lang}/login`;
      url.search = `?next=${encodeURIComponent(pathname)}`;
      return remember(NextResponse.redirect(url), request, lang);
    }
    if (signedIn && authPage) {
      const url = request.nextUrl.clone();
      url.pathname = `/${lang}/team`;
      url.search = "";
      return remember(NextResponse.redirect(url), request, lang);
    }
  }
  return remember(response, request, lang);
}

/** Store the language only when it changed, so cached pages do not get a Set-Cookie on every visit. */
function remember(response: NextResponse, request: NextRequest, lang: Locale) {
  if (request.cookies.get(LOCALE_COOKIE)?.value !== lang) {
    response.cookies.set(LOCALE_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  }
  return response;
}

function preferredLocale(request: NextRequest): Locale {
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  if (hasLocale(saved)) return saved;
  // Accept-Language: "tr-TR,tr;q=0.9,en;q=0.8" -> the first of our languages by preference
  const ranked = (request.headers.get("accept-language") ?? "")
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { lang: tag.toLowerCase().split("-")[0], q: q ? Number(q) : 1 };
    })
    .sort((a, b) => b.q - a.q);
  return ranked.find((r) => hasLocale(r.lang))?.lang as Locale | undefined ?? DEFAULT_LOCALE;
}

async function session(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { signedIn: false, response };

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });
  // Validates the token and refreshes it when needed
  const { data } = await supabase.auth.getClaims();
  return { signedIn: Boolean(data?.claims?.sub), response };
}

export const config = {
  // Everything except Next.js internals and files with an extension (images, fonts, favicon…)
  matcher: ["/((?!_next/|.*\\..*).*)"],
};
