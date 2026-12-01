import { NextRequest, NextResponse } from "next/server";

const ADMIN_COOKIE = "admin_session_token";
const EMPLOYEE_COOKIE = "session_token";

/**
 * Fast, optimistic checks only: is there a cookie at all, and does a write come from our own
 * origin? Sessions are verified against the database in layouts and route handlers.
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/api/")) {
    const origin = req.headers.get("origin");
    if (origin && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
      if (!URL.canParse(origin) || new URL(origin).host !== host) {
        return NextResponse.json({ success: false, error: "Cross-origin request blocked" }, { status: 403 });
      }
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/admin")) {
    if (pathname !== "/admin/login" && !req.cookies.has(ADMIN_COOKIE)) {
      return NextResponse.redirect(new URL("/admin/login", req.url));
    }
  } else if (!req.cookies.has(EMPLOYEE_COOKIE)) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/api/:path*",
    "/admin/:path*",
    "/dashboard/:path*",
    "/attendance/:path*",
    "/leave/:path*",
    "/expenses/:path*",
    "/extra-hours/:path*",
    "/profile/:path*",
    "/remarks/:path*",
    "/my-reports/:path*",
  ],
};
