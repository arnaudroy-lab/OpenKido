/** Comptes GitHub gardés dans le JWT. Le plafond limite la taille du cookie de session. */
export const MAX_GITHUB_ACCOUNTS = 6;

export interface StoredGithubAccount {
  login: string;
  name: string | null;
  image: string | null;
  email: string | null;
  accessToken: string;
}

export interface GithubAccountProfile {
  login: string;
  name: string | null;
  image: string | null;
}

const LOGIN = /^[A-Za-z0-9-]{1,39}$/;

export function isGithubLogin(value: unknown): value is string {
  return typeof value === "string" && LOGIN.test(value);
}

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) return null;
  return trimmed;
}

export function parseStoredAccount(value: unknown): StoredGithubAccount | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (!isGithubLogin(row.login)) return null;
  if (typeof row.accessToken !== "string" || row.accessToken.length < 8 || row.accessToken.length > 2048) {
    return null;
  }
  return {
    login: row.login,
    name: cleanText(row.name, 200),
    image: cleanText(row.image, 500),
    email: cleanText(row.email, 200),
    accessToken: row.accessToken,
  };
}

type TokenShape = {
  accounts?: unknown;
  accessToken?: unknown;
  githubLogin?: unknown;
  name?: unknown;
  picture?: unknown;
  email?: unknown;
};

/**
 * Session déjà ouverte avant les comptes multiples : un seul jeton, sans tableau.
 * On le relit pour ne pas forcer une reconnexion au déploiement.
 */
export function accountsFromToken(token: TokenShape): StoredGithubAccount[] {
  if (Array.isArray(token.accounts)) {
    const out: StoredGithubAccount[] = [];
    for (const row of token.accounts) {
      const parsed = parseStoredAccount(row);
      if (parsed && !out.some((account) => account.login === parsed.login)) out.push(parsed);
    }
    if (out.length > 0) return out;
  }
  const legacy = parseStoredAccount({
    login: token.githubLogin,
    name: token.name,
    image: token.picture,
    email: token.email,
    accessToken: token.accessToken,
  });
  return legacy ? [legacy] : [];
}

export function toProfiles(accounts: StoredGithubAccount[]): GithubAccountProfile[] {
  return accounts.map(({ login, name, image }) => ({ login, name, image }));
}

/** Le compte actif est en fin de liste : au-delà du plafond, on oublie le plus ancien. */
export function upsertAccount(accounts: StoredGithubAccount[], next: StoredGithubAccount): StoredGithubAccount[] {
  const merged = [...accounts.filter((account) => account.login !== next.login), next];
  if (merged.length <= MAX_GITHUB_ACCOUNTS) return merged;
  const drop = merged.find((account) => account.login !== next.login);
  return drop ? merged.filter((account) => account.login !== drop.login) : merged.slice(-MAX_GITHUB_ACCOUNTS);
}

export function selectActive(accounts: StoredGithubAccount[], login: string | null | undefined): StoredGithubAccount | null {
  if (accounts.length === 0) return null;
  if (login) {
    const found = accounts.find((account) => account.login === login);
    if (found) return found;
  }
  return accounts[0];
}

export function removeAccount(
  accounts: StoredGithubAccount[],
  login: string,
  activeLogin: string | null | undefined
): { accounts: StoredGithubAccount[]; activeLogin: string | null } {
  const next = accounts.filter((account) => account.login !== login);
  if (next.length === 0) return { accounts: [], activeLogin: null };
  const preferred = activeLogin && activeLogin !== login ? activeLogin : next[0].login;
  return { accounts: next, activeLogin: selectActive(next, preferred)?.login ?? null };
}
