import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  BookOpen,
  BookPlus,
  ClipboardCheck,
  Database,
  Download,
  Eye,
  Heart,
  Library,
  Megaphone,
  PenLine,
  Search,
  Sparkles,
  Upload,
  UserPlus,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n";
import { formatNumber } from "@/lib/utils";
import { DashHeader, Panel } from "@/components/dashboard/header";
import { Alert, StatCard } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { CourseCard } from "@/components/library/cards";
import { AnnouncementList } from "@/components/library/announcements";
import { RecentViews } from "@/components/dashboard/recent-views";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const sp = await searchParams;
  const user = await requireUser("/dashboard");
  const { t, locale } = await getI18n();
  const supabase = await createClient();
  const name = user.profile.full_name || user.email || "";

  const quick = [
    { href: "/library", label: t.dashboard.browseLibrary, icon: Library },
    { href: "/assistant", label: t.dashboard.askAssistant, icon: Sparkles },
    { href: "/search", label: t.nav.search, icon: Search },
    { href: "/dashboard/articles/new", label: t.dashboard.writeArticle, icon: PenLine },
  ];
  if (user.isStaff) {
    quick.splice(2, 0, { href: "/dashboard/teaching", label: t.manage.uploadMaterial, icon: Upload });
    quick.push({ href: "/dashboard/announcements", label: t.manage.newAnnouncement, icon: Megaphone });
  }
  if (user.isEditor) quick.splice(1, 0, { href: "/dashboard/library/new", label: t.manage.newResource, icon: BookPlus });

  const [announcementsRes, favoritesCount, myCourses, stats] = await Promise.all([
    supabase.from("announcements").select("*").order("is_pinned", { ascending: false }).order("published_at", { ascending: false }).limit(4),
    supabase.from("favorites").select("item_id", { count: "exact", head: true }),
    user.isStaff
      ? supabase.from("courses").select("*, materials(count)").eq("instructor_id", user.id).order("code")
      : user.profile.academic_year
        ? (() => {
            let q = supabase.from("courses").select("*, materials(count)").eq("academic_year", user.profile.academic_year!).eq("is_active", true);
            if (user.profile.department_id) q = q.eq("department_id", user.profile.department_id);
            return q.order("semester").order("code").limit(12);
          })()
        : Promise.resolve({ data: null }),
    user.isEditor ? supabase.rpc("admin_stats").then((r) => (r.data ?? {}) as Record<string, unknown>) : Promise.resolve(null),
  ]);

  const docsReady = stats ? Number((stats.documents_by_status as Record<string, number> | undefined)?.ready ?? 0) : 0;
  const pending = stats ? Number(stats.pending_resources ?? 0) + Number(stats.pending_materials ?? 0) + Number(stats.pending_articles ?? 0) : 0;

  return (
    <div className="space-y-6">
      {sp.denied ? <Alert tone="amber" title={t.flash.denied} /> : null}
      <DashHeader title={fmt(t.dashboard.welcome, { name })} description={`${t.enums.roles[user.role]} · ${t.meta.facultyName}`} />

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {quick.slice(0, 6).map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="card card-hover flex flex-col items-start gap-3 p-4">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <span className="text-sm leading-6 font-bold text-navy-800">{label}</span>
          </Link>
        ))}
      </div>

      {stats ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Link href="/dashboard/approvals" className="block rounded-2xl focus-visible:outline-none">
            <StatCard icon={ClipboardCheck} tone="amber" label={t.dashboard.pendingReview} value={formatNumber(pending, locale)} />
          </Link>
          <StatCard icon={Database} tone="brand" label={t.dashboard.statDocuments} value={formatNumber(docsReady, locale)} hint={`${formatNumber(Number(stats.chunks ?? 0), locale)} ${t.manage.system.chunks}`} />
          <StatCard icon={Activity} tone="teal" label={t.dashboard.statAiWeek} value={formatNumber(Number(stats.ai_messages_7d ?? 0), locale)} />
          <StatCard icon={UserPlus} tone="navy" label={t.dashboard.statNewUsers} value={formatNumber(Number(stats.new_users_30d ?? 0), locale)} />
          <StatCard icon={Eye} tone="brand" label={t.dashboard.statViews} value={formatNumber(Number(stats.views_total ?? 0), locale)} />
          <StatCard icon={Download} tone="teal" label={t.dashboard.statDownloads} value={formatNumber(Number(stats.downloads_total ?? 0), locale)} />
          <StatCard icon={Heart} tone="amber" label={t.dashboard.favorites} value={formatNumber(favoritesCount.count ?? 0, locale)} />
          <StatCard
            icon={BookOpen}
            tone="navy"
            label={t.manage.ai.activeUsers}
            value={formatNumber(Object.values((stats.users_by_role as Record<string, number>) ?? {}).reduce((a, b) => a + b, 0), locale)}
          />
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Panel
            title={user.isStaff ? t.dashboard.myCourses : t.dashboard.yourCourses}
            actions={<LinkButton href={user.isStaff ? "/dashboard/teaching" : "/curricula"} variant="ghost" size="sm">{t.common.viewAll}</LinkButton>}
          >
            <div className="p-5">
              {myCourses.data?.length ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {myCourses.data.slice(0, 6).map((c) => (
                    <CourseCard key={c.id} course={c} locale={locale} t={t} href={user.isStaff ? `/dashboard/teaching/${c.id}` : undefined} />
                  ))}
                </div>
              ) : (
                <p className="text-sm leading-7 text-navy-500">
                  {user.isStaff ? t.manage.noTeachingCourses : user.profile.academic_year ? t.curricula.noCourses : t.dashboard.setYear}{" "}
                  {!user.isStaff && !user.profile.academic_year ? (
                    <Link href="/dashboard/profile" className="font-bold text-brand-700 hover:underline">{t.dashboard.profile}</Link>
                  ) : null}
                </p>
              )}
            </div>
          </Panel>
          <Panel title={t.dashboard.history} actions={<LinkButton href="/dashboard/history" variant="ghost" size="sm">{t.common.viewAll}</LinkButton>}>
            <RecentViews limit={6} />
          </Panel>
        </div>
        <Panel title={t.dashboard.recentAnnouncements}>
          <div className="p-5">
            {announcementsRes.data?.length ? (
              <AnnouncementList items={announcementsRes.data} locale={locale} t={t} />
            ) : (
              <p className="text-sm text-navy-500">{t.dashboard.noAnnouncements}</p>
            )}
            {user.isStaff ? (
              <LinkButton href="/dashboard/announcements" variant="outline" size="sm" className="mt-4">
                <Megaphone className="h-4 w-4" aria-hidden />
                {t.manage.newAnnouncement}
              </LinkButton>
            ) : null}
          </div>
        </Panel>
      </div>
    </div>
  );
}
