import { NextRequest, NextResponse } from "next/server";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Public routes
  if (pathname === "/login" || pathname === "/admin/login" || pathname.startsWith("/api/auth")) {
    return NextResponse.next();
  }

  const token = req.cookies.get("session_token")?.value;
  const adminToken = req.cookies.get("admin_session_token")?.value;

  if (pathname.startsWith("/admin")) {
    if (!adminToken && !token) {
      return NextResponse.redirect(new URL("/admin/login", req.url));
    }
  }

  if (
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/attendance") ||
    pathname.startsWith("/leave") ||
    pathname.startsWith("/profile") ||
    pathname.startsWith("/remarks") ||
    pathname.startsWith("/my-reports")
  ) {
    if (!token && !adminToken) {
      return NextResponse.redirect(new URL("/login", req.url));
    }
  }

  if (pathname.startsWith("/api/admin")) {
    if (!adminToken && !token) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
  }

  if (
    pathname.startsWith("/api/employee") ||
    pathname.startsWith("/api/attendance") ||
    pathname.startsWith("/api/leave")
  ) {
    if (!token && !adminToken) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/admin/:path*",
    "/attendance/:path*",
    "/leave/:path*",
    "/profile/:path*",
    "/remarks/:path*",
    "/my-reports/:path*",
    "/api/admin/:path*",
    "/api/employee/:path*",
    "/api/attendance/:path*",
    "/api/leave/:path*",
  ],
};
