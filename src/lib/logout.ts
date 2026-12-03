"use server";

import { auth } from "@/lib/auth";
import { revokeGithubGrant } from "@/lib/github";
import { clearAccountLocalData } from "@/lib/account-data";
import { readStoredAccounts } from "@/lib/github-session-store";

/**
 * Révoque tous les jetons de la session. Sans session valide, ne fait rien
 * (cette action est joignable par POST direct : elle ne doit jamais effacer de données
 * pour un appelant non authentifié).
 */
export async function revokeGithubSession(): Promise<void> {
  const session = await auth();
  if (!session?.accessToken) return;

  const accounts = await readStoredAccounts();
  const tokens = [...new Set(accounts.map((account) => account.accessToken).concat(session.accessToken))];
  await Promise.all(tokens.map((token) => revokeGithubGrant(token)));

  try {
    const logins = accounts.map((account) => account.login);
    if (logins.length === 0 && session.githubLogin) logins.push(session.githubLogin);
    await clearAccountLocalData(logins, true);
  } catch (err) {
    console.warn("[logout] impossible de nettoyer la base locale:", err);
  }
}
