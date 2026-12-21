import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type BadgeTone = "navy" | "brand" | "teal" | "amber" | "red" | "green" | "gray";

const tones: Record<BadgeTone, string> = {
  navy: "bg-navy-900 text-white",
  brand: "bg-brand-50 text-brand-700 ring-1 ring-brand-100",
  teal: "bg-teal-50 text-teal-700 ring-1 ring-teal-100",
  amber: "bg-amber-50 text-amber-700 ring-1 ring-amber-100",
  red: "bg-red-50 text-red-700 ring-1 ring-red-100",
  green: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100",
  gray: "bg-navy-50 text-navy-600 ring-1 ring-navy-100",
};

export function Badge({ tone = "gray", className, children }: { tone?: BadgeTone; className?: string; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap", tones[tone], className)}>
      {children}
    </span>
  );
}

export const statusTone: Record<string, BadgeTone> = {
  draft: "gray",
  pending: "amber",
  approved: "green",
  rejected: "red",
  archived: "gray",
  ready: "green",
  processing: "brand",
  failed: "red",
  unsupported: "amber",
};

export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
  className,
}: {
  icon: LucideIcon;
  title: ReactNode;
  text?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("card flex flex-col items-center px-6 py-14 text-center", className)}>
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-500">
        <Icon className="h-7 w-7" aria-hidden />
      </div>
      <h3 className="text-lg font-bold">{title}</h3>
      {text ? <p className="mt-1.5 max-w-md text-sm leading-6 text-navy-500">{text}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function SectionHeader({
  kicker,
  title,
  subtitle,
  action,
  className,
}: {
  kicker?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-8 flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="max-w-2xl">
        {kicker ? <div className="kicker mb-2">{kicker}</div> : null}
        <h2 className="section-title">{title}</h2>
        {subtitle ? <p className="mt-2 text-[15px] leading-7 text-navy-500">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Alert({
  tone = "brand",
  icon: Icon,
  title,
  children,
  className,
}: {
  tone?: "brand" | "amber" | "red" | "teal" | "green";
  icon?: LucideIcon;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const styles = {
    brand: "border-brand-200 bg-brand-50 text-brand-900",
    amber: "border-amber-200 bg-amber-50 text-amber-900",
    red: "border-red-200 bg-red-50 text-red-900",
    teal: "border-teal-200 bg-teal-50 text-teal-900",
    green: "border-emerald-200 bg-emerald-50 text-emerald-900",
  }[tone];
  return (
    <div role="status" className={cn("flex gap-3 rounded-2xl border px-4 py-3.5 text-sm leading-6", styles, className)}>
      {Icon ? <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden /> : null}
      <div className="min-w-0">
        {title ? <p className="font-bold">{title}</p> : null}
        {children ? <div className={title ? "mt-0.5 opacity-90" : ""}>{children}</div> : null}
      </div>
    </div>
  );
}

export function StatCard({
  icon: Icon,
  label,
  value,
  tone = "brand",
  hint,
}: {
  icon: LucideIcon;
  label: ReactNode;
  value: ReactNode;
  tone?: "brand" | "teal" | "navy" | "amber";
  hint?: ReactNode;
}) {
  const iconTone = {
    brand: "bg-brand-50 text-brand-600",
    teal: "bg-teal-50 text-teal-600",
    navy: "bg-navy-50 text-navy-700",
    amber: "bg-amber-50 text-amber-600",
  }[tone];
  return (
    <div className="card flex items-center gap-4 p-5">
      <div className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-xl", iconTone)}>
        <Icon className="h-6 w-6" aria-hidden />
      </div>
      <div className="min-w-0">
        <div className="text-2xl font-extrabold text-navy-900 tabular-nums">{value}</div>
        <div className="text-sm leading-5 font-semibold text-navy-500">{label}</div>
        {hint ? <div className="mt-0.5 text-xs text-navy-400">{hint}</div> : null}
      </div>
    </div>
  );
}

export function PageHero({
  kicker,
  title,
  subtitle,
  icon: Icon,
  children,
}: {
  kicker?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: LucideIcon;
  children?: ReactNode;
}) {
  return (
    <section className="hero-mesh relative overflow-hidden text-white">
      <div className="grid-lines pointer-events-none absolute inset-0" aria-hidden />
      <div className="container-page relative py-12 sm:py-16">
        <div className="flex items-start gap-4 animate-fade-up">
          {Icon ? (
            <div className="hidden h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15 backdrop-blur sm:grid">
              <Icon className="h-7 w-7 text-teal-300" aria-hidden />
            </div>
          ) : null}
          <div className="max-w-3xl">
            {kicker ? <div className="mb-2 text-sm font-bold text-teal-300">{kicker}</div> : null}
            <h1 className="text-3xl font-extrabold text-white sm:text-4xl">{title}</h1>
            {subtitle ? <p className="mt-3 text-base leading-8 text-navy-100/85">{subtitle}</p> : null}
          </div>
        </div>
        {children ? <div className="relative mt-8 animate-fade-up [animation-delay:120ms]">{children}</div> : null}
      </div>
    </section>
  );
}
