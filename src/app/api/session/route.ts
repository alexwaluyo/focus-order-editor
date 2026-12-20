import { NextResponse } from "next/server";
import { figmaGet, FigmaError } from "@/lib/figma";
import {
  isCrossSiteWrite,
  readSessionToken,
  SAMPLE_TOKEN,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/session";

export async function GET() {
  const token = await readSessionToken();
  if (!token) return NextResponse.json({ authenticated: false });
  return NextResponse.json({
    authenticated: true,
    sampleOnly: token === SAMPLE_TOKEN,
  });
}

export async function POST(request: Request) {
  if (isCrossSiteWrite(request)) {
    return NextResponse.json({ error: "This request was blocked." }, { status: 403 });
  }

  let token = "";
  try {
    const body = (await request.json()) as { token?: string };
    token = body.token?.trim() ?? "";
  } catch {
    return NextResponse.json({ error: "Enter a Figma personal access token." }, { status: 400 });
  }

  if (!token) {
    return NextResponse.json({ error: "Enter a Figma personal access token." }, { status: 400 });
  }

  if (token !== SAMPLE_TOKEN) {
    try {
      await figmaGet(token, "/v1/me");
    } catch (error) {
      const message = error instanceof FigmaError ? error.message : "Figma could not check that token.";
      return NextResponse.json({ error: message }, { status: 401 });
    }
  }

  const response = NextResponse.json({
    authenticated: true,
    sampleOnly: token === SAMPLE_TOKEN,
  });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return response;
}

export async function DELETE(request: Request) {
  if (isCrossSiteWrite(request)) {
    return NextResponse.json({ error: "This request was blocked." }, { status: 403 });
  }
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
  return response;
}
