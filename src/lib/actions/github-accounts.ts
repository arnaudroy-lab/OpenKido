"use server";

import { revalidatePath } from "next/cache";
import { accountsFromToken, isGithubLogin, removeAccount } from "@/lib/github-accounts-core";
import { readAuthJwt, stampActive, writeAuthJwt } from "@/lib/github-session-store";
import { getGithubLogin, isGithubUnauthorized, revokeGithubGrant } from "@/lib/github";
import { clearAccountLocalData } from "@/lib/account-data";
import { requireSession } from "@/lib/session";

export type AccountActionResult = { ok: true; empty?: boolean } | { ok: false; error: string };
export type RecoverAccountResult =
  | { ok: true; redirectTo: "/" | "/issues" }
  | { ok: false; error: string };

/** Change le compte dont le jeton sert aux appels GitHub, sans révoquer les autres. */
export async function switchGithubAccount(login: string): Promise<AccountActionResult> {
  await requireSession();
  if (!isGithubLogin(login)) return { ok: false, error: "Compte invalide" };
  const token = await readAuthJwt();
  if (!token) return { ok: false, error: "Session absente" };
  const accounts = accountsFromToken(token);
  if (!accounts.some((account) => account.login === login)) {
    return { ok: false, error: "Ce compte n'est pas connecté" };
  }
  await writeAuthJwt(stampActive(token, accounts, login));
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Révoque un seul compte. S'il était le dernier, la session est fermée. */
export async function removeGithubAccount(login: string): Promise<AccountActionResult> {
  await requireSession();
  if (!isGithubLogin(login)) return { ok: false, error: "Compte invalide" };
  const token = await readAuthJwt();
  if (!token) return { ok: false, error: "Session absente" };
  const accounts = accountsFromToken(token);
  const target = accounts.find((account) => account.login === login);
  if (!target) return { ok: false, error: "Ce compte n'est pas connecté" };

  await revokeGithubGrant(target.accessToken);
  const next = removeAccount(accounts, login, typeof token.githubLogin === "string" ? token.githubLogin : null);
  if (!next.activeLogin) {
    await clearAccountLocalData(accounts.map((account) => account.login), true);
    await writeAuthJwt(null);
    revalidatePath("/", "layout");
    return { ok: true, empty: true };
  }
  await clearAccountLocalData([login], false);
  await writeAuthJwt(stampActive(token, next.accounts, next.activeLogin));
  revalidatePath("/", "layout");
  return { ok: true, empty: false };
}

/**
 * Retire uniquement le compte actif si son jeton GitHub est bien en 401.
 * Server Action (POST + contrôle d'origine Next) : pas de mutation via GET.
 */
export async function recoverActiveGithubAccount(): Promise<RecoverAccountResult> {
  await requireSession();
  const token = await readAuthJwt();
  const accounts = token ? accountsFromToken(token) : [];
  const activeLogin = typeof token?.githubLogin === "string" ? token.githubLogin : accounts[0]?.login;
  const active = accounts.find((account) => account.login === activeLogin) ?? accounts[0];
  if (!token || !active) return { ok: true, redirectTo: "/" };

  try {
    await getGithubLogin(active.accessToken);
    return { ok: true, redirectTo: "/issues" };
  } catch (error) {
    if (!isGithubUnauthorized(error)) return { ok: true, redirectTo: "/issues" };
  }

  await revokeGithubGrant(active.accessToken);
  const next = removeAccount(accounts, active.login, active.login);
  if (!next.activeLogin) {
    await clearAccountLocalData(accounts.map((account) => account.login), true);
    await writeAuthJwt(null);
    revalidatePath("/", "layout");
    return { ok: true, redirectTo: "/" };
  }
  await clearAccountLocalData([active.login], false);
  await writeAuthJwt(stampActive(token, next.accounts, next.activeLogin));
  revalidatePath("/", "layout");
  return { ok: true, redirectTo: "/issues" };
}
