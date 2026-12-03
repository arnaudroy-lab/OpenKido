"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { IconLoader2 } from "@tabler/icons-react";
import { recoverActiveGithubAccount } from "@/lib/actions/github-accounts";

/** Page intermédiaire : déclenche la récupération via Server Action (POST), jamais en GET. */
export default function RecoverGithubAccountPage() {
  const router = useRouter();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      try {
        const result = await recoverActiveGithubAccount();
        if (!result.ok) {
          setError(result.error);
          return;
        }
        router.replace(result.redirectTo);
      } catch {
        setError("Impossible de rétablir la session");
      }
    })();
  }, [router]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 px-4 text-center">
      {error ? (
        <>
          <p className="text-sm text-destructive">{error}</p>
          <button
            type="button"
            className="text-sm underline text-muted-foreground"
            onClick={() => router.replace("/")}
          >
            Retour à l&apos;accueil
          </button>
        </>
      ) : (
        <>
          <IconLoader2 size={18} className="animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Vérification du compte GitHub…</p>
        </>
      )}
    </div>
  );
}
