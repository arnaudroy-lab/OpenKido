import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { TopBar, PageHeader } from "@/components/app/sidebar";
import { buttonVariants } from "@/components/ui/button";
import { SignOutButton } from "@/components/app/sign-out-button";
import { GithubAccounts } from "@/components/app/github-accounts";
import { IconBrandGithub, IconBook2, IconExternalLink, IconLogout } from "@tabler/icons-react";
import pkg from "../../../package.json";
import { getSelectedOrg } from "@/lib/selected-org";
import { isDemo } from "@/lib/demo";
import path from "path";
import { pathToFileURL } from "url";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user) redirect("/");

  const selectedOrg = await getSelectedOrg();
  const dbUrl =
    process.env.DATABASE_URL ??
    pathToFileURL(path.join(process.cwd(), "prisma", "openkido.db")).href;
  const dbLabel = isDemo()
    ? "base de démonstration (données fictives)"
    : dbUrl.startsWith("file:")
    ? decodeURIComponent(dbUrl.replace(/^file:\/\//, "").replace(/^file:/, ""))
    : dbUrl;
  const filterLabel =
    selectedOrg === "@me"
      ? "Compte personnel"
      : selectedOrg
        ? selectedOrg
        : "Tous les dépôts";

  return (
    <div className="flex flex-col flex-1 bg-background">
      <TopBar breadcrumb="Paramètres" />
      <PageHeader title="Paramètres" subtitle="Comptes GitHub et session." />

      <div className="px-4 md:px-6 py-6 max-w-xl space-y-4">
        <GithubAccounts accounts={session.accounts ?? []} activeLogin={session.githubLogin} />

        <div className="rounded-lg border border-border bg-white px-5 py-4 space-y-2">
          <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Diagnostic</p>
          <p className="text-xs text-muted-foreground">
            Filtre : <span className="font-medium text-foreground">{filterLabel}</span>
          </p>
          <p className="text-[11px] font-mono text-muted-foreground break-all">
            Base : {dbLabel}
          </p>
          {process.env.OPENKIDO_DESKTOP === "1" && process.env.PORT && (
            <p className="text-xs text-muted-foreground" title="Port du serveur local de l'application de bureau. Si le port 3000 est déjà pris par une autre application, le suivant est utilisé automatiquement.">
              Serveur local : port <span className="font-mono font-medium text-foreground">{process.env.PORT}</span>
              {process.env.PORT !== "3000" && " (le port 3000 était occupé)"}
            </p>
          )}
        </div>

        <div className="rounded-lg border border-border bg-white px-5 py-4 space-y-3">
          <p className="text-[11px] text-muted-foreground uppercase tracking-wider">À propos</p>
          <p className="text-xs text-muted-foreground">
            OpenKido <span className="font-mono text-foreground">v{pkg.version}</span> — audit de sécurité de vos dépôts GitHub et de vos domaines.
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            <a
              href="https://github.com/arnaudroy-lab/OpenKido"
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <IconBrandGithub />
              Dépôt GitHub
              <IconExternalLink className="opacity-50" />
            </a>
            <a
              href="https://github.com/arnaudroy-lab/OpenKido#readme"
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <IconBook2 />
              Documentation
              <IconExternalLink className="opacity-50" />
            </a>
          </div>
        </div>

        <SignOutButton className={buttonVariants({ variant: "outline", size: "sm" })}>
          <IconLogout />
          {(session.accounts?.length ?? 0) > 1 ? "Tout déconnecter" : "Se déconnecter"}
        </SignOutButton>
      </div>
    </div>
  );
}
