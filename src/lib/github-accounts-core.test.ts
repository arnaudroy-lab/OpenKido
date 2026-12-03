import { describe, expect, it } from "vitest";
import {
  MAX_GITHUB_ACCOUNTS,
  accountsFromToken,
  removeAccount,
  selectActive,
  upsertAccount,
  type StoredGithubAccount,
} from "./github-accounts-core";

function account(login: string, accessToken = `gho_${login}_token`): StoredGithubAccount {
  return { login, name: login, image: null, email: null, accessToken };
}

describe("comptes GitHub en session", () => {
  it("relit une session ancienne qui n'a qu'un jeton", () => {
    const accounts = accountsFromToken({ accessToken: "gho_legacy_token", githubLogin: "ada", name: "Ada" });
    expect(accounts).toEqual([
      { login: "ada", name: "Ada", image: null, email: null, accessToken: "gho_legacy_token" },
    ]);
  });

  it("ignore un login ou un jeton illisible", () => {
    expect(accountsFromToken({ accounts: [{ login: "../x", accessToken: "gho_ok_token" }] })).toEqual([]);
    expect(accountsFromToken({ accessToken: "court", githubLogin: "ada" })).toEqual([]);
  });

  it("remplace le jeton d'un compte déjà présent et borne la liste", () => {
    const initial = Array.from({ length: MAX_GITHUB_ACCOUNTS }, (_, i) => account(`user-${i}`));
    const next = upsertAccount(initial, account("user-0", "gho_user-0_nouveau"));
    expect(next).toHaveLength(MAX_GITHUB_ACCOUNTS);
    expect(next.at(-1)?.accessToken).toBe("gho_user-0_nouveau");

    const overflow = upsertAccount(initial, account("nouveau"));
    expect(overflow.map((item) => item.login)).not.toContain("user-0");
    expect(overflow.at(-1)?.login).toBe("nouveau");
  });

  it("bascule sur un autre compte quand on retire le compte actif", () => {
    const accounts = [account("ada"), account("grace")];
    expect(selectActive(accounts, "grace")?.login).toBe("grace");
    expect(selectActive(accounts, "inconnu")?.login).toBe("ada");
    expect(removeAccount(accounts, "ada", "ada")).toEqual({
      accounts: [account("grace")],
      activeLogin: "grace",
    });
    expect(removeAccount(accounts, "grace", "ada").activeLogin).toBe("ada");
    expect(removeAccount([account("ada")], "ada", "ada").activeLogin).toBeNull();
  });
});
