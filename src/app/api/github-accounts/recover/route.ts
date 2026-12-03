import { NextResponse } from "next/server";
import { accountsFromToken, removeAccount } from "@/lib/github-accounts-core";
import { readAuthJwt, stampActive, writeAuthJwt } from "@/lib/github-session-store";
import { getGithubLogin, isGithubUnauthorized, revokeGithubGrant } from "@/lib/github";
import { clearAccountLocalData } from "@/lib/account-data";

export const dynamic = "force-dynamic";

/**
 * Le jeton actif ne répond plus (401). On ne révoque que lui : les autres comptes
 * de la session restent utilisables. Un appel externe ne retire rien si le jeton marche encore.
 */
export async function GET(request: Request) {
  const home = new URL("/", request.url);
  const token = await readAuthJwt();
  const accounts = token ? accountsFromToken(token) : [];
  const activeLogin = typeof token?.githubLogin === "string" ? token.githubLogin : accounts[0]?.login;
  const active = accounts.find((account) => account.login === activeLogin) ?? accounts[0];
  if (!token || !active) return NextResponse.redirect(home);

  try {
    await getGithubLogin(active.accessToken);
    return NextResponse.redirect(new URL("/issues", request.url));
  } catch (error) {
    if (!isGithubUnauthorized(error)) return NextResponse.redirect(new URL("/issues", request.url));
  }

  await revokeGithubGrant(active.accessToken);
  const next = removeAccount(accounts, active.login, active.login);
  if (!next.activeLogin) {
    await clearAccountLocalData(accounts.map((account) => account.login), true);
    await writeAuthJwt(null);
    return NextResponse.redirect(home);
  }
  await clearAccountLocalData([active.login], false);
  await writeAuthJwt(stampActive(token, next.accounts, next.activeLogin));
  return NextResponse.redirect(new URL("/issues", request.url));
}
