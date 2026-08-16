import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_PATHS = ["/lock", "/api/auth/pin", "/api/cron"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionToken = request.cookies.get("shop_session")?.value;

  // Allow public paths
  if (PUBLIC_PATHS.some((path) => pathname.startsWith(path))) {
    return NextResponse.next();
  }

  // Redirect to lock if no session
  if (!sessionToken) {
    const lockUrl = new URL("/lock", request.url);
    lockUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(lockUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Skip all static/internal paths
    "/((?!_next|favicon\\.ico|.*\\..*).*)",
  ],
};
