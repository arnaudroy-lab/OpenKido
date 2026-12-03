import "server-only";
import { cookies, headers } from "next/headers";
import { decode, encode, type JWT } from "next-auth/jwt";
import { accountsFromToken, selectActive, type StoredGithubAccount } from "@/lib/github-accounts-core";

const MAX_AGE = 30 * 24 * 60 * 60;
// Même marge qu'Auth.js : un cookie ne doit pas dépasser ~4 Ko une fois ses attributs ajoutés.
const CHUNK = 3936;
const NAMES = ["__Secure-authjs.session-token", "authjs.session-token"] as const;

function secret(): string {
  const value = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET manquant");
  return value;
}

function readChunks(jar: Awaited<ReturnType<typeof cookies>>, name: string): string | null {
  const direct = jar.get(name)?.value;
  if (direct) return direct;
  const parts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const part = jar.get(`${name}.${i}`)?.value;
    if (!part) break;
    parts.push(part);
  }
  return parts.length > 0 ? parts.join("") : null;
}

/** Décode le JWT Auth.js déjà posé par la connexion, y compris s'il est découpé en plusieurs cookies. */
export async function readAuthJwt(): Promise<JWT | null> {
  const jar = await cookies();
  for (const name of NAMES) {
    const raw = readChunks(jar, name);
    if (!raw) continue;
    try {
      const payload = await decode({ token: raw, secret: secret(), salt: name });
      if (payload) return payload;
    } catch {
      // Mauvais préfixe ou secret : on tente l'autre nom de cookie.
    }
  }
  return null;
}

export async function readStoredAccounts(): Promise<StoredGithubAccount[]> {
  const token = await readAuthJwt();
  return token ? accountsFromToken(token) : [];
}

async function cookieName(): Promise<(typeof NAMES)[number]> {
  const jar = await cookies();
  for (const name of NAMES) {
    if (jar.get(name)?.value || jar.get(`${name}.0`)?.value) return name;
  }
  const proto = ((await headers()).get("x-forwarded-proto") ?? "").split(",")[0]?.trim();
  const url = process.env.AUTH_URL || process.env.NEXTAUTH_URL || "";
  return proto === "https" || url.startsWith("https://") ? NAMES[0] : NAMES[1];
}

/** Le jeton et l'identité exposés au reste de l'app sont toujours ceux du compte actif. */
export function stampActive(token: JWT, accounts: StoredGithubAccount[], login: string): JWT {
  const active = selectActive(accounts, login);
  if (!active) return token;
  token.accounts = accounts;
  token.accessToken = active.accessToken;
  token.githubLogin = active.login;
  token.name = active.name;
  token.email = active.email;
  token.picture = active.image;
  return token;
}

export async function writeAuthJwt(token: JWT | null): Promise<void> {
  const name = await cookieName();
  const secure = name.startsWith("__Secure-");
  const jar = await cookies();
  const keep = new Set<string>();
  if (token) {
    const encoded = await encode({ token, secret: secret(), salt: name, maxAge: MAX_AGE });
    const expires = new Date(Date.now() + MAX_AGE * 1000);
    const options = { httpOnly: true, sameSite: "lax" as const, path: "/", secure, expires };
    if (encoded.length <= CHUNK) {
      keep.add(name);
      jar.set(name, encoded, options);
    } else {
      const count = Math.ceil(encoded.length / CHUNK);
      for (let i = 0; i < count; i++) {
        const chunkName = `${name}.${i}`;
        keep.add(chunkName);
        jar.set(chunkName, encoded.slice(i * CHUNK, (i + 1) * CHUNK), options);
      }
    }
  }
  for (const base of NAMES) {
    if (!keep.has(base)) jar.delete(base);
    for (let i = 0; i < 8; i++) {
      const chunkName = `${base}.${i}`;
      if (!keep.has(chunkName)) jar.delete(chunkName);
    }
  }
}
