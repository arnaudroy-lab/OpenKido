"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { IconBrandGithub, IconCheck, IconLoader2, IconPlus, IconTrash } from "@tabler/icons-react";
import { buttonVariants } from "@/components/ui/button";
import { removeGithubAccount, switchGithubAccount } from "@/lib/actions/github-accounts";
import { cn } from "@/lib/utils";

interface AccountProfile {
  login: string;
  name: string | null;
  image: string | null;
}

export function GithubAccounts({
  accounts,
  activeLogin,
}: {
  accounts: AccountProfile[];
  activeLogin?: string | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendingLogin, setPendingLogin] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [, startTransition] = useTransition();
  const list = accounts.length > 0 ? accounts : activeLogin ? [{ login: activeLogin, name: null, image: null }] : [];

  function run(login: string, action: () => Promise<{ ok: true; empty?: boolean } | { ok: false; error: string }>) {
    setError(null);
    setPendingLogin(login);
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) {
          setError(result.error);
          return;
        }
        if (result.empty) {
          window.location.assign("/");
          return;
        }
        router.refresh();
      } catch {
        setError("Action impossible pour le moment");
      } finally {
        setPendingLogin(null);
      }
    });
  }

  async function addAccount() {
    if (adding) return;
    setAdding(true);
    setError(null);
    try {
      // Electron a son propre cookie jar GitHub : le vider affiche le choix de compte
      // sans toucher à la session OpenKido déjà ouverte.
      await window.electronAPI?.clearGithubSession?.();
      await signIn("github", { callbackUrl: "/settings" });
    } catch {
      setAdding(false);
      setError("Connexion GitHub impossible");
    }
  }

  return (
    <div className="rounded-lg border border-border bg-white px-5 py-4 space-y-3">
      <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Comptes GitHub</p>
      <ul className="space-y-2">
        {list.map((account) => {
          const active = account.login === activeLogin;
          const pending = pendingLogin === account.login;
          return (
            <li key={account.login} className="flex items-center gap-3">
              {account.image ? (
                <Image src={account.image} alt="" width={32} height={32} className="rounded-full shrink-0" />
              ) : (
                <div className="h-8 w-8 rounded-full bg-violet-700 flex items-center justify-center text-xs text-white font-medium shrink-0">
                  {(account.name ?? account.login)[0]?.toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{account.name ?? account.login}</p>
                <p className="text-xs text-muted-foreground truncate">@{account.login}</p>
              </div>
              {active ? (
                <span className="inline-flex items-center gap-1 text-[11px] text-violet-700 shrink-0">
                  <IconCheck size={12} />
                  Actif
                </span>
              ) : (
                <button
                  type="button"
                  disabled={pendingLogin !== null || adding}
                  onClick={() => run(account.login, () => switchGithubAccount(account.login))}
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                >
                  {pending ? <IconLoader2 className="animate-spin" /> : null}
                  Utiliser
                </button>
              )}
              <button
                type="button"
                title={`Retirer @${account.login}`}
                disabled={pendingLogin !== null || adding}
                onClick={() => {
                  if (!window.confirm(`Retirer @${account.login} ? Son accès GitHub à OpenKido sera révoqué.`)) return;
                  run(account.login, () => removeGithubAccount(account.login));
                }}
                className={cn(buttonVariants({ variant: "ghost", size: "icon-xs" }), "text-muted-foreground")}
              >
                <IconTrash />
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-[11px] text-muted-foreground">
        Sur le web, connectez-vous d&apos;abord au bon compte sur github.com, puis ajoutez-le ici.
        L&apos;application de bureau affiche l&apos;écran de choix de compte.
        Tous les comptes partagent le même cookie de session : retirez ceux dont vous n&apos;avez plus besoin.
      </p>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <button
        type="button"
        onClick={addAccount}
        disabled={adding || pendingLogin !== null}
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        {adding ? <IconLoader2 className="animate-spin" /> : <IconPlus />}
        <IconBrandGithub />
        Ajouter un compte
      </button>
    </div>
  );
}
