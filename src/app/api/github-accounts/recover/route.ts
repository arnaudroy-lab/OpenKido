import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Ancienne route GET mutait la session (CSRF). La récupération passe par
 * la Server Action `recoverActiveGithubAccount` via `/auth/recover`.
 */
function methodNotAllowed() {
  return NextResponse.json(
    { error: "Utilisez /auth/recover" },
    { status: 405, headers: { Allow: "" } }
  );
}

export async function GET() {
  return methodNotAllowed();
}

export async function POST() {
  return methodNotAllowed();
}
