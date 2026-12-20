import { NextResponse, type NextRequest } from "next/server";
import { gateDisabled, hasAccess, sitePassword } from "@/lib/access";

/** Semua halaman dan API butuh cookie akses, kecuali halaman unlock dan aset statis. */
export async function proxy(request: NextRequest) {
  if (gateDisabled()) return NextResponse.next();

  if (!sitePassword()) {
    return new NextResponse("SITE_PASSWORD belum di-set di environment variables.", { status: 503 });
  }

  if (await hasAccess(request)) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const unlockUrl = new URL("/unlock", request.url);
  unlockUrl.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(unlockUrl);
}

export const config = {
  // icon dan apple-icon dibiarkan terbuka supaya favicon tampil juga di halaman unlock
  matcher: ["/((?!unlock|api/unlock|_next/static|_next/image|favicon.ico|icon|apple-icon|robots.txt).*)"],
};
