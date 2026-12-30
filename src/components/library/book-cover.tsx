import Image from "next/image";
import { cn, storagePublicUrl } from "@/lib/utils";

const HEX_PATTERN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='18' height='31' viewBox='0 0 18 31'%3E%3Cpath d='M9 0l9 5.2v10.4L9 20.8 0 15.6V5.2z M9 20.8V31' fill='none' stroke='white' stroke-width='0.8'/%3E%3C/svg%3E\")";

/**
 * Real cover when uploaded; otherwise a generated, typographic cover tinted
 * with the category colour so the catalogue still looks curated.
 */
export function BookCover({
  title,
  subtitle,
  coverPath,
  color,
  kindLabel,
  className,
  size = "md",
}: {
  title: string;
  subtitle?: string | null;
  coverPath?: string | null;
  color?: string | null;
  kindLabel?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const src = storagePublicUrl("covers", coverPath);
  const tint = color && /^#[0-9a-f]{6}$/i.test(color) ? color : "#1e62cc";

  if (src) {
    return (
      <div className={cn("relative aspect-[3/4] overflow-hidden rounded-xl bg-navy-100 shadow-md ring-1 ring-black/5", className)}>
        <Image src={src} alt={title} fill unoptimized className="object-cover" sizes="(max-width: 768px) 50vw, 240px" />
        <div className="pointer-events-none absolute inset-y-0 start-0 w-2 bg-gradient-to-r from-black/25 to-transparent rtl:bg-gradient-to-l" aria-hidden />
      </div>
    );
  }

  const titleSize = size === "lg" ? "text-xl leading-8" : size === "sm" ? "text-[12px] leading-5" : "text-[15px] leading-6";

  return (
    <div
      className={cn("relative aspect-[3/4] overflow-hidden rounded-xl text-white shadow-md ring-1 ring-black/5", className)}
      style={{ background: `linear-gradient(155deg, ${tint} 0%, #0b1a36 92%)` }}
      aria-hidden
    >
      <div className="absolute inset-0 opacity-[0.14]" style={{ backgroundImage: HEX_PATTERN, backgroundSize: "18px 31px" }} />
      <div className="absolute inset-y-0 start-0 w-2.5 bg-black/20" />
      <div className="absolute inset-y-0 start-2.5 w-px bg-white/20" />
      <div className={cn("relative flex h-full flex-col justify-between", size === "sm" ? "p-2.5 ps-4" : "p-4 ps-6")}>
        {kindLabel ? (
          <span className={cn("self-start rounded-full bg-white/15 font-bold backdrop-blur", size === "sm" ? "px-1.5 text-[9px]" : "px-2 py-0.5 text-[10px]")}>
            {kindLabel}
          </span>
        ) : (
          <span />
        )}
        <div>
          <div className={cn("mb-2 h-0.5 rounded-full bg-teal-300/80", size === "sm" ? "w-5" : "w-8")} />
          <p className={cn("line-clamp-4 font-extrabold", titleSize)}>{title}</p>
          {subtitle && size !== "sm" ? <p className="mt-1.5 line-clamp-2 text-[11px] font-semibold text-white/70">{subtitle}</p> : null}
        </div>
      </div>
    </div>
  );
}
