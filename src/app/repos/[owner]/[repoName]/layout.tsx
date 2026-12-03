import { auth } from "@/lib/auth";
import { listRepos } from "@/lib/github";
import { filterReposByOrg, getSelectedOrg } from "@/lib/selected-org";
import { TopBar } from "@/components/app/sidebar";
import { RepoNav } from "./repo-nav";
import { RepoSwitcher } from "./repo-switcher";

export default async function RepoLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ owner: string; repoName: string }>;
}) {
  const { owner, repoName } = await params;

  let repos: { owner: string; name: string; full_name: string }[] = [];
  const session = await auth();
  if (session?.accessToken) {
    try {
      const login = session.githubLogin;
      const all = await listRepos(session.accessToken);
      const visible = login ? filterReposByOrg(all, await getSelectedOrg(), login) : all;
      repos = visible.map((r) => ({ owner: r.owner, name: r.name, full_name: r.full_name }));
    } catch {
      // Sélecteur minimal : au moins le dépôt courant
      repos = [];
    }
  }

  return (
    <div className="flex flex-col flex-1 bg-background">
      <TopBar breadcrumb={`Repositories / ${owner} / ${repoName}`} />
      <div className="px-4 md:px-6 py-5 border-b border-border bg-white">
        <RepoSwitcher owner={owner} repoName={repoName} repos={repos} />
      </div>
      <RepoNav owner={owner} repoName={repoName} />
      <div className="flex-1 bg-white">{children}</div>
    </div>
  );
}
