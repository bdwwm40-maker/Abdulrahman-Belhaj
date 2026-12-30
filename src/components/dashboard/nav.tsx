"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bot,
  BookPlus,
  ClipboardCheck,
  FolderTree,
  GraduationCap,
  Heart,
  History,
  LayoutDashboard,
  Library,
  Megaphone,
  PenLine,
  ScrollText,
  Settings2,
  Sparkles,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: LucideIcon; badge?: number; exact?: boolean };

export function DashboardNav({ role, pending }: { role: string; pending: number }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const staff = role === "professor" || role === "librarian" || role === "admin";
  const editor = role === "librarian" || role === "admin";
  const admin = role === "admin";

  const groups: { title: string; items: Item[] }[] = [
    {
      title: t.dashboard.personal,
      items: [
        { href: "/dashboard", label: t.dashboard.overview, icon: LayoutDashboard, exact: true },
        { href: "/dashboard/favorites", label: t.dashboard.favorites, icon: Heart },
        { href: "/dashboard/history", label: t.dashboard.history, icon: History },
        { href: "/dashboard/articles", label: t.dashboard.myArticles, icon: PenLine },
        { href: "/assistant", label: t.nav.assistant, icon: Sparkles },
        { href: "/dashboard/profile", label: t.dashboard.profile, icon: UserRound },
      ],
    },
  ];
  if (staff) {
    groups.push({
      title: t.dashboard.teachingGroup,
      items: [
        { href: "/dashboard/teaching", label: t.dashboard.teaching, icon: GraduationCap },
        ...(!editor ? [{ href: "/dashboard/library", label: t.dashboard.mySubmissions, icon: BookPlus }] : []),
        { href: "/dashboard/announcements", label: t.dashboard.announcements, icon: Megaphone },
      ],
    });
  }
  if (editor) {
    groups.push({
      title: t.dashboard.managementGroup,
      items: [
        { href: "/dashboard/approvals", label: t.dashboard.approvals, icon: ClipboardCheck, badge: pending },
        { href: "/dashboard/library", label: t.dashboard.libraryManage, icon: Library },
        { href: "/dashboard/structure", label: admin ? t.dashboard.structure : t.manage.structure.categories, icon: FolderTree },
        ...(admin
          ? [
              { href: "/dashboard/users", label: t.dashboard.users, icon: Users },
              { href: "/dashboard/ai", label: t.dashboard.aiUsage, icon: Bot },
              { href: "/dashboard/audit", label: t.dashboard.audit, icon: ScrollText },
              { href: "/dashboard/system", label: t.dashboard.system, icon: Settings2 },
            ]
          : []),
      ],
    });
  }

  return (
    <nav aria-label={t.dashboard.title} className="space-y-6">
      {groups.map((g) => (
        <div key={g.title}>
          <p className="px-3 pb-2 text-[11px] font-extrabold tracking-wider text-navy-400 uppercase">{g.title}</p>
          <ul className="space-y-0.5">
            {g.items.map((it) => {
              const active = it.exact ? pathname === it.href : pathname === it.href || pathname.startsWith(`${it.href}/`);
              const Icon = it.icon;
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                      active ? "bg-navy-900 text-white shadow-soft" : "text-navy-700 hover:bg-navy-50",
                    )}
                  >
                    <Icon className={cn("h-4.5 w-4.5 shrink-0", active ? "text-teal-300" : "text-navy-400")} aria-hidden />
                    <span className="flex-1 truncate">{it.label}</span>
                    {it.badge ? <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-navy-950 tabular-nums">{it.badge}</span> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
