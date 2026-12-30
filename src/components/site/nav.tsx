"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BookMarked,
  BookOpen,
  Bot,
  Building2,
  ChevronDown,
  GraduationCap,
  Heart,
  History,
  House,
  Info,
  LayoutDashboard,
  Library,
  LogIn,
  LogOut,
  Menu,
  Newspaper,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { LocaleSwitch } from "./locale-switch";

export type NavUser = { name: string; email: string; roleLabel: string } | null;

function useNavItems() {
  const { t } = useI18n();
  return [
    { href: "/", label: t.nav.home, icon: House },
    { href: "/library", label: t.nav.library, icon: Library },
    { href: "/curricula", label: t.nav.curricula, icon: GraduationCap },
    { href: "/departments", label: t.nav.departments, icon: Building2 },
    { href: "/books", label: t.nav.books, icon: BookOpen },
    { href: "/articles", label: t.nav.articles, icon: Newspaper },
    { href: "/assistant", label: t.nav.assistant, icon: Bot },
    { href: "/about", label: t.nav.about, icon: Info },
  ];
}

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DesktopNav({ user }: { user: NavUser }) {
  const pathname = usePathname();
  const items = useNavItems();
  const { t } = useI18n();
  return (
    <nav aria-label="main" className="flex items-center gap-0.5">
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative rounded-lg px-2.5 py-2 text-[14px] font-bold whitespace-nowrap transition xl:px-3",
              active ? "text-brand-700" : "text-navy-600 hover:bg-navy-50 hover:text-navy-900",
            )}
          >
            {item.label}
            {active ? <span className="absolute inset-x-3 -bottom-[17px] h-[3px] rounded-full bg-gradient-to-l from-teal-400 to-brand-500" aria-hidden /> : null}
          </Link>
        );
      })}
      {user ? (
        <UserMenu user={user} />
      ) : (
        <Link
          href={`/login?next=${encodeURIComponent(pathname)}`}
          className="ms-2 inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-[14px] font-bold whitespace-nowrap text-white shadow-sm transition hover:bg-brand-700"
        >
          <LogIn className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
          {t.nav.login}
        </Link>
      )}
    </nav>
  );
}

function UserMenu({ user }: { user: NonNullable<NavUser> }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const [shownOn, setShownOn] = useState(pathname);
  if (shownOn !== pathname) {
    // Navigated: close the menu (state adjusted during render, no effect needed).
    setShownOn(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const initial = (user.name || user.email).trim().charAt(0).toUpperCase();
  const links = [
    { href: "/dashboard", label: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/dashboard/favorites", label: t.dashboard.favorites, icon: Heart },
    { href: "/dashboard/history", label: t.dashboard.history, icon: History },
    { href: "/dashboard/profile", label: t.dashboard.profile, icon: UserRound },
  ];

  return (
    <div ref={ref} className="relative ms-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-xl border border-navy-100 bg-white py-1 ps-1 pe-2.5 text-sm font-bold text-navy-800 transition hover:border-brand-200"
      >
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-500 to-teal-500 text-sm font-extrabold text-white">
          {initial}
        </span>
        <span className="hidden max-w-28 truncate 2xl:inline">{user.name}</span>
        <ChevronDown className={cn("h-4 w-4 text-navy-400 transition", open && "rotate-180")} aria-hidden />
      </button>
      {open ? (
        <div role="menu" className="absolute end-0 top-full z-50 mt-2 w-64 origin-top animate-fade-in overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-lift">
          <div className="border-b border-navy-50 bg-navy-50/50 px-4 py-3">
            <p className="truncate font-bold text-navy-900">{user.name}</p>
            <p className="truncate text-xs text-navy-500">{user.email}</p>
            <span className="mt-1.5 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700">{user.roleLabel}</span>
          </div>
          <div className="p-1.5">
            {links.map((l) => (
              <Link key={l.href} href={l.href} role="menuitem" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-navy-50">
                <l.icon className="h-4 w-4 text-navy-400" aria-hidden />
                {l.label}
              </Link>
            ))}
            <form action={signOutAction}>
              <button type="submit" role="menuitem" className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50">
                <LogOut className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
                {t.nav.logout}
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function MobileNav({ user }: { user: NavUser }) {
  const { t } = useI18n();
  const items = useNavItems();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [shownOn, setShownOn] = useState(pathname);
  if (shownOn !== pathname) {
    setShownOn(pathname);
    setOpen(false);
  }

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <div className="flex items-center gap-1">
        <Link href="/search" className="grid h-10 w-10 place-items-center rounded-xl text-navy-700 hover:bg-navy-50" aria-label={t.nav.search}>
          <Search className="h-5 w-5" aria-hidden />
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="grid h-10 w-10 place-items-center rounded-xl text-navy-700 hover:bg-navy-50"
          aria-label={t.nav.menu}
          aria-expanded={open}
        >
          <Menu className="h-6 w-6" aria-hidden />
        </button>
      </div>
      {open ? (
        <div className="fixed inset-0 z-[60] xl:hidden" role="dialog" aria-modal="true" aria-label={t.nav.menu}>
          <button type="button" className="absolute inset-0 animate-fade-in bg-navy-950/50 backdrop-blur-sm" onClick={() => setOpen(false)} aria-label={t.common.close} />
          <div className="absolute inset-y-0 start-0 flex w-[86%] max-w-sm animate-fade-in flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-navy-100 px-4 py-3">
              <span className="font-extrabold text-navy-900">{t.meta.siteShort}</span>
              <button type="button" onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-xl hover:bg-navy-50" aria-label={t.common.close}>
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <nav className="scrollbar-thin flex-1 overflow-y-auto p-3" aria-label="mobile">
              {items.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-bold transition",
                      active ? "bg-brand-50 text-brand-700" : "text-navy-700 hover:bg-navy-50",
                    )}
                  >
                    <item.icon className={cn("h-5 w-5", active ? "text-brand-500" : "text-navy-400")} aria-hidden />
                    {item.label}
                  </Link>
                );
              })}
              <div className="my-3 border-t border-navy-100" />
              {user ? (
                <>
                  <Link href="/dashboard" className="flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-bold text-navy-700 hover:bg-navy-50">
                    <LayoutDashboard className="h-5 w-5 text-navy-400" aria-hidden />
                    {t.nav.dashboard}
                  </Link>
                  <Link href="/dashboard/favorites" className="flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-bold text-navy-700 hover:bg-navy-50">
                    <BookMarked className="h-5 w-5 text-navy-400" aria-hidden />
                    {t.dashboard.favorites}
                  </Link>
                  <form action={signOutAction}>
                    <button type="submit" className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-bold text-red-600 hover:bg-red-50">
                      <LogOut className="h-5 w-5 rtl:-scale-x-100" aria-hidden />
                      {t.nav.logout}
                    </button>
                  </form>
                </>
              ) : (
                <Link href="/login" className="flex items-center justify-center gap-2 rounded-xl bg-navy-900 px-3 py-3 text-[15px] font-bold text-white">
                  <LogIn className="h-5 w-5 rtl:-scale-x-100" aria-hidden />
                  {t.nav.login}
                </Link>
              )}
            </nav>
            <div className="border-t border-navy-100 p-3">
              <LocaleSwitch />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
