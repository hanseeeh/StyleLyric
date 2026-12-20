import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_COOKIE,
  ACCESS_MAX_AGE_S,
  createAccessToken,
  isPasswordCorrect,
  safeNextPath,
  sitePassword,
} from "@/lib/access";

/** Jeda saat password salah, memperlambat tebak-tebakan. */
const FAILURE_DELAY_MS = 800;

/** Redirect dengan Location relatif, supaya host tetap sama dengan yang dipakai browser. */
const seeOther = (path: string) => new NextResponse(null, { status: 303, headers: { Location: path } });

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const input = String(form.get("password") ?? "");
  const next = safeNextPath(String(form.get("next") ?? "/"));
  const password = sitePassword();

  if (!password || !(await isPasswordCorrect(input))) {
    await new Promise((resolve) => setTimeout(resolve, FAILURE_DELAY_MS));
    return seeOther(`/unlock?${new URLSearchParams({ next, error: "1" })}`);
  }

  const response = seeOther(next);
  response.cookies.set(ACCESS_COOKIE, await createAccessToken(password), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_MAX_AGE_S,
  });
  return response;
}
