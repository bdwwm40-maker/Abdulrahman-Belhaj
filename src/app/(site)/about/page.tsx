import type { Metadata } from "next";
import Image from "next/image";
import { BookOpen, Bot, FileSearch, GraduationCap, Info, Mail, Newspaper, Scale, ShieldCheck } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { getPlatformStats } from "@/lib/data";
import { formatNumber } from "@/lib/utils";
import { PageHero } from "@/components/ui/misc";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.about.title, description: t.about.lead };
}

const featureIcons = [BookOpen, GraduationCap, FileSearch, Bot, Newspaper, ShieldCheck];

export default async function AboutPage() {
  const { t, locale } = await getI18n();
  const stats = await getPlatformStats();
  return (
    <>
      <PageHero icon={Info} kicker={t.meta.facultyName} title={t.about.title} subtitle={t.about.lead} />
      <div className="container-page space-y-16 py-14">
        <section className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="kicker">{t.about.missionTitle}</p>
            <h2 className="mt-2 text-3xl leading-[1.4] font-extrabold">{t.meta.siteName}</h2>
            <p className="mt-4 text-base leading-8 text-navy-600">{t.about.mission}</p>
            <dl className="mt-8 grid grid-cols-3 gap-4">
              {[
                [stats.resources, t.home.statBooks],
                [stats.courses, t.home.statCourses],
                [stats.departments, t.departments.title],
              ].map(([v, l]) => (
                <div key={String(l)} className="card p-4 text-center">
                  <dt className="text-2xl font-black text-navy-900 tabular-nums">{formatNumber(Number(v), locale)}</dt>
                  <dd className="mt-1 text-xs font-bold text-navy-500">{l}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="card relative overflow-hidden p-8">
            <div className="pointer-events-none absolute -end-16 -top-16 h-56 w-56 rounded-full bg-brand-100/60 blur-2xl" aria-hidden />
            <div className="relative flex flex-wrap items-center justify-center gap-8">
              <figure className="text-center">
                <Image src="/brand/university-full.png" alt={t.meta.universityName} width={347} height={374} className="mx-auto h-40 w-auto" />
                <figcaption className="mt-3 text-sm font-extrabold text-navy-800">{t.meta.universityName}</figcaption>
              </figure>
              <span className="hidden h-32 w-px bg-navy-100 sm:block" aria-hidden />
              <figure className="text-center">
                <Image src="/brand/faculty-full.png" alt={t.meta.facultyName} width={253} height={237} className="mx-auto h-40 w-auto" />
                <figcaption className="mt-3 text-sm font-extrabold text-navy-800">{t.meta.facultyName}</figcaption>
              </figure>
            </div>
          </div>
        </section>

        <section>
          <h2 className="section-title mb-8">{t.about.featuresTitle}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {t.about.features.map((f, i) => {
              const Icon = featureIcons[i] ?? BookOpen;
              return (
                <div key={f.title} className="card card-hover p-6">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-50 to-teal-50 text-brand-600 ring-1 ring-brand-100">
                    <Icon className="h-6 w-6" aria-hidden />
                  </div>
                  <h3 className="mt-4 text-lg font-extrabold">{f.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-navy-600">{f.text}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section id="policy" className="grid gap-6 lg:grid-cols-2">
          <div className="card p-7">
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <Scale className="h-5 w-5 text-brand-500" aria-hidden />
              {t.about.policyTitle}
            </h2>
            <ul className="mt-4 space-y-3">
              {t.about.policy.map((p) => (
                <li key={p} className="flex gap-3 text-sm leading-7 text-navy-700">
                  <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-400" aria-hidden />
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="card p-7">
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <Bot className="h-5 w-5 text-teal-500" aria-hidden />
              {t.about.aiPolicyTitle}
            </h2>
            <p className="mt-4 text-sm leading-7 text-navy-700">{t.about.aiPolicy}</p>
            <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm leading-7 font-semibold text-amber-900 ring-1 ring-amber-100">{t.assistant.disclaimer}</p>
          </div>
        </section>

        <section className="card flex flex-wrap items-center gap-4 p-7">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-navy-900 text-white">
            <Mail className="h-6 w-6" aria-hidden />
          </div>
          <div>
            <h2 className="text-lg font-extrabold">{t.about.contactTitle}</h2>
            <p className="text-sm text-navy-600">{t.about.contact}</p>
          </div>
        </section>
      </div>
    </>
  );
}
