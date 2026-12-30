import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, CalendarDays, Download, ExternalLink, Eye, GraduationCap, Lock, UserRound } from "lucide-react";
import type { Dictionary, Locale } from "@/lib/i18n";
import { fmt, pick } from "@/lib/i18n";
import { cn, formatDate, storagePublicUrl } from "@/lib/utils";
import { Badge } from "@/components/ui/misc";
import { DynamicIcon } from "@/components/ui/dynamic-icon";
import { BookCover } from "./book-cover";
import type { Category, Department, Enums } from "@/lib/data";

type ResourceLike = {
  id: string;
  kind: Enums<"resource_kind">;
  title: string;
  title_en?: string | null;
  authors?: string[] | null;
  publication_year?: number | null;
  cover_path?: string | null;
  category_id?: string | null;
  access_level: Enums<"access_level">;
  has_file?: boolean | null;
  is_featured?: boolean | null;
};

export function AccessBadge({ level, t }: { level: Enums<"access_level">; t: Dictionary }) {
  const map = {
    public_download: { tone: "green" as const, icon: Download },
    read_online: { tone: "brand" as const, icon: Eye },
    staff_only: { tone: "amber" as const, icon: Lock },
    external: { tone: "teal" as const, icon: ExternalLink },
    catalog_only: { tone: "gray" as const, icon: GraduationCap },
  }[level];
  const Icon = map.icon;
  return (
    <Badge tone={map.tone}>
      <Icon className="h-3 w-3" aria-hidden />
      {t.enums.accessLevels[level]}
    </Badge>
  );
}

export function ResourceCard({
  resource,
  category,
  t,
  locale,
  priority,
}: {
  resource: ResourceLike;
  category?: Category | null;
  t: Dictionary;
  locale: Locale;
  priority?: boolean;
}) {
  const title = locale === "en" && resource.title_en ? resource.title_en : resource.title;
  const authors = (resource.authors ?? []).filter(Boolean);
  return (
    <Link
      href={`/library/${resource.id}`}
      className="group flex flex-col rounded-2xl p-2 transition duration-300 hover:bg-white hover:shadow-lift"
      prefetch={priority ? true : undefined}
    >
      <div className="relative transition duration-500 group-hover:-translate-y-1">
        <BookCover
          title={title}
          subtitle={authors[0]}
          coverPath={resource.cover_path}
          color={category?.color}
          kindLabel={t.enums.resourceKinds[resource.kind]}
        />
        {resource.is_featured ? (
          <span className="absolute -top-1.5 end-2 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-amber-950 shadow">
            {t.common.featured}
          </span>
        ) : null}
      </div>
      <div className="mt-3 flex flex-1 flex-col px-1">
        <h3 className="line-clamp-2 text-[15px] leading-6 font-bold text-navy-900 group-hover:text-brand-700">{title}</h3>
        {authors.length ? <p className="mt-1 line-clamp-1 text-xs font-semibold text-navy-500">{authors.join("، ")}</p> : null}
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
          <AccessBadge level={resource.access_level} t={t} />
          {resource.publication_year ? <span className="text-xs font-bold text-navy-400 tabular-nums">{resource.publication_year}</span> : null}
        </div>
      </div>
    </Link>
  );
}

export function ResourceRow({
  resource,
  category,
  t,
  locale,
  snippet,
}: {
  resource: ResourceLike & { description?: string | null };
  category?: Category | null;
  t: Dictionary;
  locale: Locale;
  snippet?: React.ReactNode;
}) {
  const title = locale === "en" && resource.title_en ? resource.title_en : resource.title;
  return (
    <Link href={`/library/${resource.id}`} className="card card-hover group flex gap-4 p-4">
      <BookCover
        className="w-20 shrink-0 sm:w-24"
        size="sm"
        title={title}
        coverPath={resource.cover_path}
        color={category?.color}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="navy">{t.enums.resourceKinds[resource.kind]}</Badge>
          {category ? <Badge tone="gray">{pick(locale, category.name_ar, category.name_en)}</Badge> : null}
          <AccessBadge level={resource.access_level} t={t} />
        </div>
        <h3 className="mt-2 line-clamp-2 text-base font-bold text-navy-900 group-hover:text-brand-700">{title}</h3>
        {resource.authors?.length ? (
          <p className="mt-1 line-clamp-1 text-sm text-navy-500">
            {resource.authors.join("، ")}
            {resource.publication_year ? <span className="tabular-nums"> · {resource.publication_year}</span> : null}
          </p>
        ) : null}
        {snippet ?? (resource.description ? <p className="mt-2 line-clamp-2 text-sm leading-6 text-navy-600">{resource.description}</p> : null)}
      </div>
    </Link>
  );
}

export function CourseCard({
  course,
  department,
  t,
  locale,
  href,
}: {
  course: {
    id: string;
    code: string;
    name_ar: string;
    name_en?: string | null;
    academic_year: number;
    semester: number;
    credit_hours?: number | null;
    instructor_name?: string | null;
    description_ar?: string | null;
    description_en?: string | null;
  };
  department?: Department | null;
  t: Dictionary;
  locale: Locale;
  href?: string;
}) {
  const color = department?.color ?? "#1e62cc";
  const description = pick(locale, course.description_ar, course.description_en);
  return (
    <Link href={href ?? `/courses/${course.id}`} className="card card-hover group relative flex flex-col overflow-hidden p-5">
      <span className="absolute inset-x-0 top-0 h-1" style={{ background: `linear-gradient(90deg, ${color}, #13ad98)` }} aria-hidden />
      <div className="flex items-start justify-between gap-3">
        <span className="rounded-lg bg-navy-900 px-2.5 py-1 font-mono text-xs font-bold tracking-wide text-white ltr-nums">{course.code}</span>
        <ArrowUpRight className="h-5 w-5 text-navy-300 transition group-hover:text-brand-500 rtl:-scale-x-100" aria-hidden />
      </div>
      <h3 className="mt-4 text-lg leading-7 font-extrabold text-navy-900 group-hover:text-brand-700">
        {pick(locale, course.name_ar, course.name_en)}
      </h3>
      {locale === "ar" && course.name_en ? <p className="mt-0.5 text-sm font-semibold text-navy-400" lang="en" dir="ltr">{course.name_en}</p> : null}
      {description ? <p className="mt-3 line-clamp-2 text-sm leading-6 text-navy-600">{description}</p> : null}
      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
        <Badge tone="brand">{t.enums.years[course.academic_year] ?? course.academic_year}</Badge>
        <Badge tone="teal">{t.enums.semesters[course.semester] ?? course.semester}</Badge>
        {department ? (
          <Badge tone="gray">
            <DynamicIcon name={department.icon} className="h-3 w-3" />
            {pick(locale, department.name_ar, department.name_en)}
          </Badge>
        ) : null}
      </div>
      {course.instructor_name ? (
        <p className="mt-3 flex items-center gap-1.5 border-t border-navy-50 pt-3 text-xs font-semibold text-navy-500">
          <UserRound className="h-3.5 w-3.5" aria-hidden />
          {course.instructor_name}
        </p>
      ) : null}
    </Link>
  );
}

export function ArticleCard({
  article,
  t,
  locale,
  featured = false,
}: {
  article: {
    slug: string;
    title: string;
    excerpt?: string | null;
    category: Enums<"article_category">;
    cover_path?: string | null;
    published_at?: string | null;
    author_display?: string | null;
    tags?: string[] | null;
  };
  t: Dictionary;
  locale: Locale;
  featured?: boolean;
}) {
  const cover = storagePublicUrl("article-media", article.cover_path);
  return (
    <Link href={`/articles/${article.slug}`} className={cn("card card-hover group flex flex-col overflow-hidden", featured && "md:flex-row")}>
      <div className={cn("relative overflow-hidden bg-navy-900", featured ? "aspect-[16/10] md:aspect-auto md:w-1/2" : "aspect-[16/9]")}>
        {cover ? (
          <Image src={cover} alt="" fill unoptimized className="object-cover transition duration-700 group-hover:scale-105" />
        ) : (
          <div className="hero-mesh absolute inset-0">
            <div className="grid-lines absolute inset-0" />
            <svg viewBox="0 0 400 120" className="absolute inset-x-0 top-1/2 w-full -translate-y-1/2 text-teal-300/70" aria-hidden>
              <path d="M0 60 H120 L135 60 L145 25 L158 95 L170 45 L180 60 H260 L272 60 L280 40 L290 78 L298 60 H400" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
            </svg>
          </div>
        )}
        <span className="absolute start-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-extrabold text-navy-800 shadow-sm">
          {t.enums.articleCategories[article.category]}
        </span>
      </div>
      <div className={cn("flex flex-1 flex-col p-5", featured && "md:p-7")}>
        <h3 className={cn("font-extrabold text-navy-900 group-hover:text-brand-700", featured ? "text-xl leading-8 md:text-2xl md:leading-10" : "line-clamp-2 text-[17px] leading-7")}>
          {article.title}
        </h3>
        {article.excerpt ? <p className={cn("mt-2 text-sm leading-7 text-navy-600", featured ? "line-clamp-4" : "line-clamp-2")}>{article.excerpt}</p> : null}
        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-4 text-xs font-semibold text-navy-400">
          {article.author_display ? (
            <span className="flex items-center gap-1">
              <UserRound className="h-3.5 w-3.5" aria-hidden />
              {article.author_display}
            </span>
          ) : null}
          {article.published_at ? (
            <span className="flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden />
              {formatDate(article.published_at, locale)}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}

export function DepartmentCard({
  department,
  courseCount,
  t,
  locale,
}: {
  department: Department;
  courseCount?: number;
  t: Dictionary;
  locale: Locale;
}) {
  const color = department.color ?? "#1e62cc";
  const description = pick(locale, department.description_ar, department.description_en);
  return (
    <Link href={`/departments/${department.slug}`} className="card card-hover group relative flex flex-col overflow-hidden p-6">
      <div
        className="pointer-events-none absolute -end-10 -top-10 h-32 w-32 rounded-full opacity-[0.08] transition duration-500 group-hover:scale-125 group-hover:opacity-[0.14]"
        style={{ background: color }}
        aria-hidden
      />
      <div className="grid h-13 w-13 place-items-center rounded-2xl text-white shadow-sm" style={{ background: `linear-gradient(140deg, ${color}, #0b1a36)` }}>
        <DynamicIcon name={department.icon} className="h-6 w-6" />
      </div>
      <h3 className="mt-5 text-lg font-extrabold text-navy-900 group-hover:text-brand-700">{pick(locale, department.name_ar, department.name_en)}</h3>
      {locale === "ar" && department.name_en ? <p className="text-xs font-semibold text-navy-400" lang="en" dir="ltr">{department.name_en}</p> : null}
      {description ? <p className="mt-3 line-clamp-3 text-sm leading-6 text-navy-600">{description}</p> : null}
      {typeof courseCount === "number" ? (
        <p className="mt-auto flex items-center gap-1.5 pt-4 text-xs font-bold text-brand-600">
          {fmt(t.curricula.coursesCount, { count: courseCount })}
          <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />
        </p>
      ) : null}
    </Link>
  );
}
