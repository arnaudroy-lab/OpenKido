"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  IconBrandGithub,
  IconFileCertificate,
  IconSettings,
  IconWorld,
  IconSword,
  IconBug,
  IconShieldLock,
  IconCode,
  IconSearch,
  IconBell,
  IconLogout,
  IconListCheck,
  IconFileText,
  IconMenu2,
  IconX,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { OrgSelector } from "./org-selector";
import { SignOutButton } from "./sign-out-button";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ size?: number; stroke?: number; className?: string }>;
  count?: number;
}

interface NavSection {
  label?: string;
  items: NavItem[];
}

const navSections: NavSection[] = [
  {
    items: [
      { href: "/issues", label: "Issues", icon: IconListCheck },
      { href: "/report", label: "Rapport", icon: IconFileText },
    ],
  },
  {
    label: "Assets",
    items: [
      { href: "/repos",   label: "Repositories", icon: IconBrandGithub },
      { href: "/domains", label: "Domaines",       icon: IconWorld },
    ],
  },
  {
    label: "Attack",
    items: [
      { href: "/code-audit", label: "Code Audit", icon: IconBug },
      { href: "/posture", label: "Posture", icon: IconShieldLock },
    ],
  },
  {
    label: "Quality & Compliance",
    items: [
      { href: "/code-quality", label: "Code Qualité", icon: IconCode },
      { href: "/compliance",   label: "Conformité",   icon: IconFileCertificate },
    ],
  },
];

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      className="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors"
      style={{
        background: active ? "var(--sidebar-active)" : undefined,
        color: active ? "var(--sidebar-active-text)" : "var(--sidebar-text)",
      }}
      onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = "var(--sidebar-hover)"; }}
      onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = ""; }}
    >
      <Icon size={15} stroke={1.75} />
      <span className="flex-1">{item.label}</span>
      {item.count !== undefined && (
        <span
          className="text-[11px] px-1.5 py-0.5 rounded-full tabular-nums min-w-[20px] text-center"
          style={{ background: "var(--sidebar-badge)", color: "var(--sidebar-text)" }}
        >
          {item.count}
        </span>
      )}
    </Link>
  );
}

export function Sidebar({
  user,
  githubLogin,
  accounts,
  selectedOrg,
  repoCount,
  domainCount,
  version,
}: {
  user?: { name?: string | null; image?: string | null; email?: string | null };
  githubLogin?: string | null;
  accounts?: { login: string; name: string | null; image: string | null }[];
  selectedOrg?: string | null;
  repoCount?: number;
  domainCount?: number;
  version?: string;
}) {
  const pathname = usePathname();

  const sections = navSections.map((section) => ({
    ...section,
    items: section.items.map((item) => {
      if (item.href === "/repos" && repoCount !== undefined) return { ...item, count: repoCount };
      if (item.href === "/domains" && domainCount !== undefined) return { ...item, count: domainCount };
      return item;
    }),
  }));

  // Le menu mobile se ferme tout seul à chaque changement de page (il n'est ouvert que pour le chemin courant).
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const menuOpen = openedOn === pathname;
  const setMenuOpen = (v: boolean) => setOpenedOn(v ? pathname : null);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const content = (
    <>
      {/* Logo */}
      <div className="flex items-center gap-2 px-4 py-4 md:py-6 md:mt-6" style={{ borderBottom: "1px solid var(--sidebar-border)" }}>
        {/* Icône de marque : <img> simple, car c'est un petit PNG statique déjà dimensionné (pas besoin de next/image). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/icon.png" alt="" width={40} height={40} className="h-10 w-10 shrink-0" />
        <div className="flex flex-col">
          <span className="text-[22px] font-light text-white leading-none">Open<span className="text-violet-600 uppercase font-black">kido</span></span>
          {version && (
            <span className="text-[10px] tabular-nums mt-0" style={{ color: "var(--sidebar-section)" }}>
              v{version}
            </span>
          )}
        </div>
      </div>

      {/* Org selector */}
      <OrgSelector user={user} githubLogin={githubLogin} accounts={accounts} selectedOrg={selectedOrg} />

      {/* Nav */}
      <nav className="md:flex-1 md:overflow-y-auto px-2 py-3 md:py-6 space-y-4 md:space-y-5">
        {sections.map((section, si) => (
          <div key={si}>
            {section.label && (
              <p
                className="px-2.5 mb-1 text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: "var(--sidebar-section)" }}
              >
                {section.label}
              </p>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <NavLink key={item.href} item={item} active={pathname.startsWith(item.href)} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Settings + user footer */}
      <div style={{ borderTop: "1px solid var(--sidebar-border)" }}>
        <div className="px-2 pt-2">
          <NavLink item={{ href: "/settings", label: "Paramètres", icon: IconSettings }} active={pathname.startsWith("/settings")} />
        </div>

        {user && (
          <div className="px-2 pb-3 pt-1">
            <div className="flex items-center gap-2 rounded-md px-2.5 py-2">
              {user.image ? (
                <Image src={user.image} alt="" width={24} height={24} className="rounded-full shrink-0" />
              ) : (
                <div className="h-6 w-6 rounded-full bg-violet-700 flex items-center justify-center text-[11px] text-white font-medium shrink-0">
                  {user.name?.[0]?.toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-medium" style={{ color: "var(--sidebar-text-strong)" }}>{user.name}</p>
                <p className="truncate text-[11px]" style={{ color: "var(--sidebar-text)" }}>
                  {githubLogin ? `@${githubLogin}` : user.email}
                  {accounts && accounts.length > 1 && (
                    <>
                      {" · "}
                      <Link href="/settings" className="underline">
                        {accounts.length} comptes
                      </Link>
                    </>
                  )}
                </p>
              </div>
              <SignOutButton
                title={accounts && accounts.length > 1 ? "Se déconnecter de tous les comptes" : "Se déconnecter"}
                className="hover:text-white transition-colors disabled:opacity-50"
                style={{ color: "var(--sidebar-text)" }}
              >
                <IconLogout size={13} />
              </SignOutButton>
            </div>
          </div>
        )}

      </div>
    </>
  );

  return (
    <>
      {/* Mobile : barre du haut + menu coulissant */}
      <header
        className="md:hidden print:!hidden sticky top-0 z-30 flex items-center justify-between px-4 py-2.5"
        style={{ background: "var(--sidebar-bg)", borderBottom: "1px solid var(--sidebar-border)" }}
      >
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/icon.png" alt="" width={28} height={28} className="h-7 w-7 shrink-0" />
          <span className="text-[18px] font-light text-white leading-none">Open<span className="text-violet-600 uppercase font-black">kido</span></span>
        </div>
        <button
          onClick={() => setMenuOpen(true)}
          aria-label="Ouvrir le menu"
          aria-expanded={menuOpen}
          className="rounded-md p-1.5 text-white hover:bg-white/10"
        >
          <IconMenu2 size={22} />
        </button>
      </header>
      {menuOpen && (
        <div className="md:hidden print:!hidden fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Menu principal">
          <aside
            className="relative flex w-72 max-w-[85vw] flex-col h-full overflow-y-auto"
            style={{ background: "var(--sidebar-bg)" }}
          >
            <button
              onClick={() => setMenuOpen(false)}
              aria-label="Fermer le menu"
              className="absolute right-3 top-3 rounded-md p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <IconX size={20} />
            </button>
            {content}
          </aside>
          <button className="flex-1 bg-black/50" onClick={() => setMenuOpen(false)} aria-label="Fermer le menu" tabIndex={-1} />
        </div>
      )}

      {/* Desktop */}
      <aside
        className="hidden md:flex print:!hidden w-56 shrink-0 flex-col sticky top-0 h-screen"
        style={{ background: "var(--sidebar-bg)", borderRight: "1px solid var(--sidebar-border)" }}
      >
        {content}
      </aside>
    </>
  );
}

export function TopBar({
  breadcrumb,
  children,
}: {
  breadcrumb?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between border-b border-border bg-white px-4 md:px-6 py-2.5 sticky top-0 z-10 print:hidden">
      {/* <span className="text-[13px] text-muted-foreground">{breadcrumb}</span> */}
      <div className="flex items-center gap-1">
        {/* <button className="rounded-md p-1.5 hover:bg-muted transition-colors text-muted-foreground hover:text-foreground">
          <IconSearch size={16} />
        </button>
        <button className="rounded-md p-1.5 hover:bg-muted transition-colors text-muted-foreground hover:text-foreground">
          <IconBell size={16} />
        </button>
        <button className="rounded-md p-1.5 hover:bg-muted transition-colors text-muted-foreground hover:text-foreground">
          <IconSettings size={16} />
        </button> */}
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 px-4 md:px-6 py-4 md:py-5 border-b border-border bg-white">
      <div>
        {title && <h1 className="text-xl md:text-2xl font-bold text-foreground uppercase">{title}</h1>}
        {subtitle && <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{children}</div>}
    </div>
  );
}
