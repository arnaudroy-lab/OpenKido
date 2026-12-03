import type { NextRequest } from "next/server";
import { handlers } from "@/lib/auth";

/**
 * `/api/auth/session` (GET et POST/update) est lisible par le JavaScript du navigateur :
 * on en retire le jeton GitHub (scope `repo`). Le serveur le lit toujours via `auth()`.
 */
function scrubClientSession(body: unknown): unknown {
  if (!body || typeof body !== "object") return body;
  const session = { ...(body as Record<string, unknown>) };
  delete session.accessToken;
  if (Array.isArray(session.accounts)) {
    session.accounts = (session.accounts as { login?: unknown; name?: unknown; image?: unknown }[]).map(
      (account) => ({
        login: account.login,
        name: account.name ?? null,
        image: account.image ?? null,
      })
    );
  }
  return session;
}

async function withScrubbedSession(request: NextRequest, response: Response): Promise<Response> {
  if (!new URL(request.url).pathname.endsWith("/session")) return response;

  let body: unknown;
  try {
    body = await response.clone().json();
  } catch {
    return response;
  }

  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.delete("content-encoding");
  headers.set("cache-control", "no-store");
  headers.set("content-type", "application/json");
  return new Response(JSON.stringify(scrubClientSession(body)), { status: response.status, headers });
}

export async function GET(request: NextRequest) {
  return withScrubbedSession(request, await handlers.GET(request));
}

export async function POST(request: NextRequest) {
  return withScrubbedSession(request, await handlers.POST(request));
}
