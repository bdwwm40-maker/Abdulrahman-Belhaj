import Image from "next/image";
import { BookOpen, Bot, FileSearch, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import type { Dictionary } from "@/lib/i18n";

export function AuthShell({ t, title, subtitle, children }: { t: Dictionary; title: string; subtitle?: string; children: ReactNode }) {
  const points = [
    { icon: BookOpen, text: t.about.features[0].title },
    { icon: FileSearch, text: t.about.features[2].title },
    { icon: Bot, text: t.about.features[3].title },
    { icon: ShieldCheck, text: t.about.features[5].title },
  ];
  return (
    <div className="container-page py-10 lg:py-16">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[2rem] bg-white shadow-lift ring-1 ring-navy-100 lg:grid-cols-2">
        <div className="p-6 sm:p-10">
          <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
          {subtitle ? <p className="mt-2 text-sm leading-6 text-navy-500">{subtitle}</p> : null}
          <div className="mt-8">{children}</div>
        </div>
        <div className="hero-mesh relative hidden overflow-hidden p-10 text-white lg:block">
          <div className="grid-lines pointer-events-none absolute inset-0" aria-hidden />
          <div className="relative flex h-full flex-col">
            <div className="flex items-center gap-3 self-start rounded-2xl bg-white p-3 shadow-lg">
              <Image src="/brand/university-emblem.png" alt="" width={224} height={221} className="h-12 w-auto" />
              <span className="h-9 w-px bg-navy-100" aria-hidden />
              <Image src="/brand/faculty-emblem.png" alt="" width={253} height={216} className="h-12 w-auto" />
            </div>
            <p className="mt-8 text-sm font-bold text-teal-300">{t.meta.facultyName}</p>
            <p className="mt-2 text-2xl leading-[1.5] font-extrabold">{t.meta.siteName}</p>
            <p className="mt-3 text-sm leading-7 text-navy-200">{t.meta.tagline}</p>
            <ul className="mt-auto space-y-3 pt-10">
              {points.map((p) => (
                <li key={p.text} className="flex items-center gap-3 text-sm font-semibold text-navy-50">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 ring-1 ring-white/15">
                    <p.icon className="h-4.5 w-4.5 text-teal-300" aria-hidden />
                  </span>
                  {p.text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
