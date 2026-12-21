import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  BookOpen,
  Bot,
  CheckCircle2,
  FileText,
  GraduationCap,
  Library,
  Newspaper,
  Quote,
  Sparkles,
  Users,
} from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { byId, getCategories, getDepartments, getPlatformStats } from "@/lib/data";
import { formatNumber } from "@/lib/utils";
import { SearchBar } from "@/components/library/search-bar";
import { ArticleCard, CourseCard, DepartmentCard, ResourceCard } from "@/components/library/cards";
import { AnnouncementList } from "@/components/library/announcements";
import { BookCover } from "@/components/library/book-cover";
import { SectionHeader } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";

export default async function HomePage() {
  const { t, locale } = await getI18n();
  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  const [departments, categories, stats, featuredRes, latestRes, coursesRes, articlesRes, announcementsRes, courseCountsRes] =
    await Promise.all([
      getDepartments(),
      getCategories(),
      getPlatformStats(),
      supabase.from("resources").select("*").eq("status", "approved").eq("is_featured", true).order("updated_at", { ascending: false }).limit(6),
      supabase.from("resources").select("*").eq("status", "approved").order("created_at", { ascending: false }).limit(6),
      supabase.from("courses").select("*").eq("is_active", true).order("created_at", { ascending: false }).limit(6),
      supabase.from("articles").select("id, slug, title, excerpt, category, cover_path, published_at, author_display, tags").eq("status", "approved").order("published_at", { ascending: false }).limit(3),
      supabase
        .from("announcements")
        .select("*")
        .lte("published_at", nowIso)
        .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
        .is("course_id", null)
        .order("is_pinned", { ascending: false })
        .order("published_at", { ascending: false })
        .limit(4),
      supabase.from("courses").select("department_id").eq("is_active", true),
    ]);

  const categoryMap = byId(categories);
  const departmentMap = byId(departments);
  const featuredIds = new Set((featuredRes.data ?? []).map((r) => r.id));
  const featured = [...(featuredRes.data ?? []), ...(latestRes.data ?? []).filter((r) => !featuredIds.has(r.id))].slice(0, 6);
  const courseCounts = new Map<string, number>();
  for (const c of courseCountsRes.data ?? []) courseCounts.set(c.department_id, (courseCounts.get(c.department_id) ?? 0) + 1);

  const statItems = [
    { icon: BookOpen, value: stats.resources, label: t.home.statBooks },
    { icon: GraduationCap, value: stats.courses, label: t.home.statCourses },
    { icon: FileText, value: stats.documents + stats.materials, label: t.home.statDocuments },
    { icon: Users, value: stats.users, label: t.home.statUsers },
  ];

  const heroCovers = featured.slice(0, 3);

  return (
    <>
      {/* ---------------------------------------------------------------- Hero */}
      <section className="hero-mesh relative overflow-hidden text-white">
        <div className="grid-lines pointer-events-none absolute inset-0" aria-hidden />
        <svg className="pointer-events-none absolute inset-x-0 bottom-24 h-24 w-full text-teal-300/25" viewBox="0 0 1200 100" preserveAspectRatio="none" aria-hidden>
          <path
            d="M0 50 H360 L380 50 L395 15 L412 88 L428 30 L440 50 H760 L775 50 L786 28 L798 72 L808 50 H1200"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="1000"
            className="animate-ecg"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <div className="container-page relative grid items-center gap-12 pt-14 pb-36 lg:grid-cols-12 lg:pt-20 lg:pb-44">
          <div className="lg:col-span-7">
            <p className="inline-flex animate-fade-up items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold text-teal-200 ring-1 ring-white/15 backdrop-blur">
              <span className="h-1.5 w-1.5 animate-pulse-ring rounded-full bg-teal-300" aria-hidden />
              {t.home.heroKicker}
            </p>
            <h1 className="mt-6 animate-fade-up text-4xl leading-[1.25] font-black text-white [animation-delay:80ms] sm:text-5xl lg:text-[3.6rem]">
              <span className="text-gradient">{t.home.heroTitle}</span>
            </h1>
            <p className="mt-5 max-w-2xl animate-fade-up text-base leading-8 text-navy-100/85 [animation-delay:160ms] sm:text-lg sm:leading-9">
              {t.home.heroSubtitle}
            </p>
            <div className="mt-8 max-w-2xl animate-fade-up [animation-delay:240ms]">
              <SearchBar size="hero" />
              <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold text-navy-200">{t.home.popular}</span>
                {t.home.popularTerms.map((term) => (
                  <Link
                    key={term}
                    href={`/search?q=${encodeURIComponent(term)}`}
                    className="rounded-full bg-white/8 px-3 py-1 font-semibold text-navy-50 ring-1 ring-white/15 transition hover:bg-white/15 hover:text-white"
                  >
                    {term}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Visual: institutional identity + library + AI */}
          <div className="relative hidden lg:col-span-5 lg:block" aria-hidden>
            <div className="relative mx-auto max-w-md animate-fade-in [animation-delay:300ms]">
              <div className="absolute -inset-6 rounded-[2.5rem] bg-gradient-to-br from-brand-500/25 to-teal-400/10 blur-2xl" />
              <div className="relative rounded-[2rem] border border-white/15 bg-white/[0.07] p-6 shadow-2xl backdrop-blur-xl">
                <div className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-lg">
                  <Image src="/brand/university-emblem.png" alt="" width={224} height={221} className="h-14 w-auto" />
                  <span className="h-10 w-px bg-navy-100" />
                  <Image src="/brand/faculty-emblem.png" alt="" width={253} height={216} className="h-14 w-auto" />
                  <div className="ms-1 min-w-0 leading-tight">
                    <p className="truncate text-sm font-extrabold text-navy-900">{t.meta.universityName}</p>
                    <p className="truncate text-xs font-semibold text-navy-500">{t.meta.facultyName}</p>
                  </div>
                </div>

                <div className="mt-6 flex items-end justify-center gap-3 px-2">
                  {heroCovers.map((r, i) => (
                    <div
                      key={r.id}
                      className="w-[30%] animate-float"
                      style={{ animationDelay: `${i * 0.8}s`, transform: `translateY(${i === 1 ? -14 : 0}px)` }}
                    >
                      <BookCover
                        size="sm"
                        title={locale === "en" && r.title_en ? r.title_en : r.title}
                        coverPath={r.cover_path}
                        color={categoryMap.get(r.category_id ?? "")?.color}
                        kindLabel={t.enums.resourceKinds[r.kind]}
                      />
                    </div>
                  ))}
                </div>

                <div className="mt-6 rounded-2xl bg-navy-950/60 p-4 ring-1 ring-white/10">
                  <div className="flex items-center gap-2 text-xs font-bold text-teal-200">
                    <span className="grid h-6 w-6 place-items-center rounded-lg bg-teal-400/20">
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                    {t.home.aiKicker}
                  </div>
                  <p className="mt-2.5 text-sm leading-7 text-navy-50">{t.home.aiPoints[0]}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="rounded-md bg-brand-500/25 px-2 py-0.5 text-[11px] font-bold text-brand-100">[1] {t.assistant.groundedBadge}</span>
                    <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-bold text-navy-100">{t.assistant.sourcesTitle}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- Stats */}
      <section className="container-page relative z-10 -mt-24 lg:-mt-28">
        <div className="grid grid-cols-2 gap-3 rounded-3xl bg-white p-3 shadow-lift ring-1 ring-navy-100 sm:gap-4 sm:p-4 lg:grid-cols-4">
          {statItems.map((s, i) => (
            <div key={s.label} className="flex animate-fade-up items-center gap-4 rounded-2xl p-4 sm:p-5" style={{ animationDelay: `${200 + i * 80}ms` }}>
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-50 to-teal-50 text-brand-600 ring-1 ring-brand-100">
                <s.icon className="h-6 w-6" aria-hidden />
              </div>
              <div>
                <div className="text-2xl font-black text-navy-900 tabular-nums sm:text-3xl">{formatNumber(s.value, locale)}</div>
                <div className="text-sm font-semibold text-navy-500">{s.label}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { href: "/library", label: t.home.quickLinks.library, icon: Library },
            { href: "/curricula", label: t.home.quickLinks.curricula, icon: GraduationCap },
            { href: "/assistant", label: t.home.quickLinks.assistant, icon: Bot },
            { href: "/articles", label: t.home.quickLinks.articles, icon: Newspaper },
          ].map((q) => (
            <Link key={q.href} href={q.href} className="card card-hover group flex items-center gap-3 px-4 py-3.5">
              <q.icon className="h-5 w-5 text-teal-500" aria-hidden />
              <span className="flex-1 text-sm font-bold text-navy-800 group-hover:text-brand-700">{q.label}</span>
              <ArrowLeft className="h-4 w-4 text-navy-300 transition group-hover:text-brand-500 ltr:rotate-180" aria-hidden />
            </Link>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------- Departments */}
      <section className="container-page py-20">
        <SectionHeader
          kicker={t.nav.departments}
          title={t.home.departmentsTitle}
          subtitle={t.home.departmentsSubtitle}
          action={<LinkButton href="/departments" variant="outline" size="sm">{t.common.viewAll}</LinkButton>}
        />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((d) => (
            <DepartmentCard key={d.id} department={d} courseCount={courseCounts.get(d.id) ?? 0} t={t} locale={locale} />
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------ Featured books */}
      <section className="border-y border-navy-100 bg-white py-20">
        <div className="container-page">
          <SectionHeader
            kicker={t.nav.books}
            title={t.home.featuredTitle}
            subtitle={t.home.featuredSubtitle}
            action={<LinkButton href="/books" variant="outline" size="sm">{t.common.viewAll}</LinkButton>}
          />
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-6">
            {featured.map((r, i) => (
              <ResourceCard key={r.id} resource={r} category={categoryMap.get(r.category_id ?? "")} t={t} locale={locale} priority={i < 3} />
            ))}
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------- AI assistant */}
      <section className="container-page py-20">
        <div className="hero-mesh relative overflow-hidden rounded-[2rem] px-6 py-12 text-white sm:px-12 lg:py-16">
          <div className="grid-lines pointer-events-none absolute inset-0" aria-hidden />
          <div className="relative grid items-center gap-10 lg:grid-cols-2">
            <div>
              <p className="kicker text-teal-300">
                <Sparkles className="h-4 w-4" aria-hidden />
                {t.home.aiKicker}
              </p>
              <h2 className="mt-3 text-3xl leading-[1.35] font-black text-white sm:text-4xl">{t.home.aiTitle}</h2>
              <p className="mt-4 text-base leading-8 text-navy-100/85">{t.home.aiText}</p>
              <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
                {t.home.aiPoints.map((p) => (
                  <li key={p} className="flex items-start gap-2 text-sm font-semibold text-navy-50">
                    <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-teal-300" aria-hidden />
                    {p}
                  </li>
                ))}
              </ul>
              <LinkButton href="/assistant" variant="teal" size="lg" className="mt-8">
                <Bot className="h-5 w-5" aria-hidden />
                {t.home.aiCta}
              </LinkButton>
            </div>
            <div className="relative" aria-hidden>
              <div className="rounded-3xl bg-white p-5 text-navy-900 shadow-2xl">
                <div className="ms-auto max-w-[85%] rounded-2xl rounded-se-sm bg-navy-900 px-4 py-3 text-sm leading-7 text-white">
                  {t.home.aiPlaceholder.replace(/^(مثال: |e\.g\. )/, "")}
                </div>
                <div className="mt-4 flex gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-teal-500 text-white">
                    <Bot className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1 rounded-2xl rounded-ss-sm bg-navy-50 p-4 text-sm leading-7 text-navy-700">
                    <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-100">
                      <CheckCircle2 className="h-3 w-3" /> {t.assistant.groundedBadge}
                    </span>
                    <div className="space-y-2">
                      <div className="h-2.5 w-11/12 rounded-full bg-navy-200/70" />
                      <div className="h-2.5 w-full rounded-full bg-navy-200/70" />
                      <div className="h-2.5 w-3/4 rounded-full bg-navy-200/70" />
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {featured.slice(0, 2).map((r, i) => (
                        <span key={r.id} className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-brand-700 ring-1 ring-brand-100">
                          <Quote className="h-3 w-3 shrink-0" />
                          <span className="truncate">[{i + 1}] {locale === "en" && r.title_en ? r.title_en : r.title}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------- Courses + announcements */}
      <section className="container-page pb-20">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <SectionHeader
              kicker={t.nav.curricula}
              title={t.home.coursesTitle}
              subtitle={t.home.coursesSubtitle}
              action={<LinkButton href="/curricula" variant="outline" size="sm">{t.common.viewAll}</LinkButton>}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              {(coursesRes.data ?? []).map((c) => (
                <CourseCard key={c.id} course={c} department={departmentMap.get(c.department_id)} t={t} locale={locale} />
              ))}
            </div>
          </div>
          <aside className="lg:col-span-4">
            <SectionHeader kicker={t.dashboard.announcements} title={t.home.announcementsTitle} />
            <AnnouncementList items={announcementsRes.data ?? []} t={t} locale={locale} />
          </aside>
        </div>
      </section>

      {/* ------------------------------------------------------------ Articles */}
      <section className="border-t border-navy-100 bg-white py-20">
        <div className="container-page">
          <SectionHeader
            kicker={t.articles.hubTitle}
            title={t.home.articlesTitle}
            subtitle={t.home.articlesSubtitle}
            action={<LinkButton href="/articles" variant="outline" size="sm">{t.common.viewAll}</LinkButton>}
          />
          <div className="grid gap-5 md:grid-cols-3">
            {(articlesRes.data ?? []).map((a) => (
              <ArticleCard key={a.id} article={a} t={t} locale={locale} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
