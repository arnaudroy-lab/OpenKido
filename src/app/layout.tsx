import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import { auth } from "@/lib/auth";
import { isGithubUnauthorized, listRepos } from "@/lib/github";
import { getStaleRepos } from "@/lib/scan";
import { countDomains } from "@/lib/domain-check";
import { filterReposByOrg, getSelectedOrg } from "@/lib/selected-org";
import { Sidebar } from "@/components/app/sidebar";
import { AuthSessionProvider } from "@/components/app/session-provider";
import { AutoScan } from "@/components/app/auto-scan";
import { isDemo } from "@/lib/demo";
import pkg from "../../package.json";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Openkido — Sécurité applicative",
  description: "SCA, CVE scanning, SBOM pour vos repos GitHub.",
};

// Liste GitHub + session : toujours recalculées (pas de shell statique périmé).
export const dynamic = "force-dynamic";

// Couleur de la barre d'état du navigateur / de l'app installée : celle de la barre mobile.
export const viewport: Viewport = {
  themeColor: "#0d0c22",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const pathname = (await headers()).get("x-pathname") ?? "";
  const recovering = pathname.startsWith("/auth/recover");

  let repoCount: number | undefined;
  let domainCount: number | undefined;
  let selectedOrg: string | null = null;
  let staleRepos: { owner: string; name: string; branch: string }[] = [];
  let githubUnauthorized = false;
  // Pendant la récupération on n'appelle plus GitHub : sinon redirect → /auth/recover en boucle.
  if (session?.accessToken && !recovering) {
    try {
      const login = session.githubLogin;
      const [repos, domains, org] = await Promise.all([
        listRepos(session.accessToken),
        login ? countDomains(login) : Promise.resolve(0),
        getSelectedOrg(),
      ]);
      selectedOrg = org;
      const visible = login ? filterReposByOrg(repos, org, login) : repos;
      repoCount = visible.length;
      domainCount = domains;
      staleRepos = await getStaleRepos(
        visible.map((r) => ({ owner: r.owner, name: r.name, branch: r.default_branch }))
      );
    } catch (error) {
      console.error("[layout] GitHub/DB:", error);
      githubUnauthorized = isGithubUnauthorized(error);
    }
  }
  if (githubUnauthorized && !recovering) redirect("/auth/recover");

  return (
    <html lang="fr" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="min-h-screen bg-background text-foreground">
        <AuthSessionProvider>
          <TooltipProvider>
            <div className="flex flex-col md:flex-row min-h-screen">
              {session?.user && !recovering && (
                <Sidebar
                  user={session.user}
                  githubLogin={session.githubLogin}
                  accounts={session.accounts}
                  selectedOrg={selectedOrg}
                  repoCount={repoCount}
                  domainCount={domainCount}
                  version={pkg.version}
                />
              )}
              <div className="flex-1 min-w-0 flex flex-col">
                {isDemo() && (
                  <div className="bg-amber-100 text-amber-900 text-[11px] text-center py-1 print:hidden">
                    Mode démo : toutes les données affichées sont fictives.
                  </div>
                )}
                {children}
              </div>
              {session?.user && staleRepos.length > 0 && <AutoScan staleRepos={staleRepos} />}
            </div>
          </TooltipProvider>
        </AuthSessionProvider>
      </body>
    </html>
  );
}
