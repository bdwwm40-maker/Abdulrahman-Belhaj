"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { setLocaleAction } from "@/app/actions/locale";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export function LocaleSwitch({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const next = locale === "ar" ? "en" : "ar";

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await setLocaleAction(next);
          router.refresh();
        })
      }
      lang={next}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition disabled:opacity-60",
        tone === "dark" ? "text-navy-100 hover:bg-white/10 hover:text-white" : "text-navy-600 hover:bg-navy-50 hover:text-navy-900",
        className,
      )}
    >
      <Languages className="h-4 w-4" aria-hidden />
      {t.nav.language}
    </button>
  );
}
