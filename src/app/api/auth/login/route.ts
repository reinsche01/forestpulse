import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  timingSafeEqualStrings,
} from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const expectedPassword = process.env.ADMIN_PASSWORD;
    const expectedUsername = process.env.ADMIN_USERNAME || "petugas";

    if (!expectedPassword) {
      return NextResponse.json(
        { error: "Konfigurasi ADMIN_PASSWORD belum diatur di environment server." },
        { status: 500 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      username?: string;
      password?: string;
    };
    const username = String(body.username ?? "").trim();
    const password = String(body.password ?? "");

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi." },
        { status: 400 }
      );
    }

    const userMatch = timingSafeEqualStrings(username, expectedUsername);
    const passMatch = timingSafeEqualStrings(password, expectedPassword);

    if (!userMatch || !passMatch) {
      return NextResponse.json(
        { error: "Username atau password petugas salah." },
        { status: 401 }
      );
    }

    const token = await createSessionToken(expectedUsername);
    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.nextUrl.protocol === "https:";

    const response = NextResponse.json({
      authenticated: true,
      username: expectedUsername,
      role: "ADMIN",
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json({ error: "Gagal memproses login." }, { status: 500 });
  }
}
