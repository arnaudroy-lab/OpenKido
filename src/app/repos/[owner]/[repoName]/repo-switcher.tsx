"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { IconBrandGithub, IconCheck, IconChevronDown, IconSearch } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

export interface RepoOption {
  owner: string;
  name: string;
  full_name: string;
}

/** Conserve l’onglet courant ; une page composant n’a pas d’équivalent sur l’autre dépôt. */
function pathForRepo(owner: string, name: string, pathname: string, fromOwner: string, fromName: string): string {
  const base = `/repos/${fromOwner}/${fromName}`;
  const rest = pathname.startsWith(base) ? pathname.slice(base.length) : "";
  if (rest.startsWith("/issues")) return `/repos/${owner}/${name}/issues`;
  if (rest.startsWith("/inventory")) return `/repos/${owner}/${name}/inventory`;
  return `/repos/${owner}/${name}`;
}

export function RepoSwitcher({
  owner,
  repoName,
  repos,
}: {
  owner: string;
  repoName: string;
  repos: RepoOption[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const currentKey = `${owner}/${repoName}`;

  // Garantit que le dépôt ouvert reste sélectionnable même s’il sort du filtre org.
  const options = useMemo(() => {
    if (repos.some((r) => r.owner === owner && r.name === repoName)) return repos;
    return [{ owner, name: repoName, full_name: currentKey }, ...repos];
  }, [repos, owner, repoName, currentKey]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (r) => r.full_name.toLowerCase().includes(q) || r.name.toLowerCase().includes(q)
    );
  }, [options, query]);

  useEffect(() => {
    function onPointer(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery("");
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [open]);

  function select(next: RepoOption) {
    if (next.owner === owner && next.name === repoName) {
      setOpen(false);
      return;
    }
    setOpen(false);
    router.push(pathForRepo(next.owner, next.name, pathname, owner, repoName));
  }

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="flex max-w-full items-center gap-2 rounded-md border border-border bg-white px-2.5 py-1.5 text-left hover:bg-muted/60 transition-colors"
      >
        <IconBrandGithub size={16} className="text-muted-foreground shrink-0" />
        <span className="min-w-0 truncate text-[14px] leading-tight">
          <span className="text-muted-foreground">{owner} / </span>
          <span className="font-semibold text-foreground">{repoName}</span>
        </span>
        <IconChevronDown
          size={14}
          className={cn("text-muted-foreground shrink-0 transition-transform", open && "rotate-180")}
        />
      </button>

      {open && (
        <div
          className="absolute left-0 top-full z-50 mt-1 w-[min(100vw-2rem,22rem)] rounded-lg border border-border bg-white shadow-lg overflow-hidden"
          role="listbox"
          aria-label="Changer de dépôt"
        >
          <div className="flex items-center gap-2 border-b border-border px-3 py-2">
            <IconSearch size={14} className="text-muted-foreground shrink-0" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un dépôt…"
              className="w-full bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
            />
          </div>
          <ul className="max-h-72 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-3 text-[13px] text-muted-foreground">Aucun dépôt</li>
            ) : (
              filtered.map((repo) => {
                const key = repo.full_name;
                const active = key === currentKey;
                return (
                  <li key={key}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => select(repo)}
                      className={cn(
                        "flex w-full items-center gap-2 px-3 py-2 text-[13px] text-left hover:bg-muted/70 transition-colors",
                        active && "bg-violet-50 text-violet-700"
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate">
                        <span className="font-medium">{repo.name}</span>
                        <span className="text-muted-foreground"> · {repo.owner}</span>
                      </span>
                      {active && <IconCheck size={14} className="text-violet-600 shrink-0" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
