import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import "@auth/core/jwt";
import { getGithubLogin, listOrgs } from "@/lib/github";
import {
  accountsFromToken,
  selectActive,
  toProfiles,
  upsertAccount,
  type StoredGithubAccount,
} from "@/lib/github-accounts-core";
import { readStoredAccounts, stampActive } from "@/lib/github-session-store";

function parseList(value: string | undefined): string[] {
  return (value ?? "").split(",").map((v) => v.trim().toLowerCase()).filter(Boolean);
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  // Required when running behind a proxy (Dokploy) or on a non-standard
  // host like localhost:3001 (Electron).
  trustHost: true,
  providers: [
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      authorization: {
        params: {
          scope: "read:user user:email repo read:org",
          // Force l’écran d’autorisation GitHub (compte + orgs) au lieu d’un auto-login silencieux.
          prompt: "consent",
        },
      },
    }),
  ],
  callbacks: {
    // Liste blanche (instance web) : ALLOWED_GITHUB_LOGINS et/ou ALLOWED_GITHUB_ORGS, séparés
    // par des virgules. Vides = tout compte GitHub peut se connecter (usage desktop : chacun
    // ne voit que ses propres dépôts avec son propre jeton).
    async signIn({ account, profile }) {
      const logins = parseList(process.env.ALLOWED_GITHUB_LOGINS);
      const orgs = parseList(process.env.ALLOWED_GITHUB_ORGS);
      if (logins.length === 0 && orgs.length === 0) return true;

      const login = (profile as { login?: string } | undefined)?.login?.toLowerCase();
      if (login && logins.includes(login)) return true;

      if (orgs.length > 0 && account?.access_token) {
        try {
          const mine = await listOrgs(account.access_token);
          if (mine.some((o) => orgs.includes(o.login.toLowerCase()))) return true;
        } catch (error) {
          console.error("[auth] vérification des organisations impossible:", error);
        }
      }
      console.warn(`[auth] connexion refusée pour @${login ?? "?"} (hors liste autorisée)`);
      return false;
    },
    async jwt({ token, account, profile }) {
      let accounts = accountsFromToken(token);

      // Auth.js repart d'un jeton vide à chaque connexion : on relit le cookie
      // pour ajouter le compte au lieu de remplacer ceux déjà enregistrés.
      if (account?.access_token) {
        try {
          const previous = await readStoredAccounts();
          accounts = previous.reduce((list, item) => upsertAccount(list, item), accounts);
        } catch (error) {
          console.warn("[auth] comptes déjà connectés illisibles:", error);
        }

        let login = (profile as { login?: string } | undefined)?.login ?? null;
        if (!login) {
          try {
            login = await getGithubLogin(account.access_token);
          } catch {}
        }
        if (login) {
          const next: StoredGithubAccount = {
            login,
            name: typeof token.name === "string" ? token.name : null,
            image: typeof token.picture === "string" ? token.picture : null,
            email: typeof token.email === "string" ? token.email : null,
            accessToken: account.access_token,
          };
          return stampActive(token, upsertAccount(accounts, next), login);
        }
      }

      const active = selectActive(accounts, typeof token.githubLogin === "string" ? token.githubLogin : null);
      if (!active) return token;
      return stampActive(token, accounts, active.login);
    },
    async session({ session, token }) {
      const accounts = accountsFromToken(token);
      const active = selectActive(accounts, typeof token.githubLogin === "string" ? token.githubLogin : null);
      session.accessToken = active?.accessToken ?? (typeof token.accessToken === "string" ? token.accessToken : "");
      if (active) {
        session.githubLogin = active.login;
        if (active.name) session.user.name = active.name;
        if (active.email) session.user.email = active.email;
        if (active.image) session.user.image = active.image;
      }
      session.accounts = toProfiles(accounts);
      return session;
    },
  },
});

declare module "next-auth" {
  interface Session {
    accessToken: string;
    githubLogin?: string;
    accounts?: { login: string; name: string | null; image: string | null }[];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    accessToken?: string;
    githubLogin?: string;
    accounts?: StoredGithubAccount[];
  }
}
