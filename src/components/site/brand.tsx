import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logos({ size = 44, framed = false, className }: { size?: number; framed?: boolean; className?: string }) {
  const frame = framed ? "rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-white/30" : "";
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className={cn("shrink-0", frame)}>
        <Image
          src="/brand/university-emblem.png"
          alt="University of Zawia"
          width={224}
          height={221}
          style={{ height: size, width: "auto" }}
          priority
        />
      </span>
      <span className="h-8 w-px bg-navy-200/70" aria-hidden />
      <span className={cn("shrink-0", frame)}>
        <Image
          src="/brand/faculty-emblem.png"
          alt="Faculty of Health Sciences – Al-Ajeilat"
          width={253}
          height={216}
          style={{ height: size, width: "auto" }}
          priority
        />
      </span>
    </div>
  );
}

export function BrandLockup({ title, subtitle, compact = false, textClassName }: { title: string; subtitle: string; compact?: boolean; textClassName?: string }) {
  return (
    <Link href="/" className="group flex min-w-0 items-center gap-3.5" aria-label={title}>
      <Logos size={compact ? 36 : 44} />
      <span className={cn("min-w-0 leading-tight", textClassName)}>
        <span className="block truncate text-[15px] font-extrabold text-navy-900 sm:text-lg">{title}</span>
        <span className="block truncate text-xs font-semibold text-navy-500 sm:text-[13px]">{subtitle}</span>
      </span>
    </Link>
  );
}
