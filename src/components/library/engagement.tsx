"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Heart } from "lucide-react";
import { toast } from "sonner";
import { toggleFavoriteAction, trackViewAction } from "@/app/actions/engagement";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export function FavoriteButton({
  itemType,
  itemId,
  initial,
  signedIn,
  className,
  compact,
}: {
  itemType: "resource" | "material" | "course" | "article";
  itemId: string;
  initial: boolean;
  signedIn: boolean;
  className?: string;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [fav, setFav] = useState(initial);
  const [pending, start] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      aria-pressed={fav}
      title={fav ? t.common.removeFavorite : t.common.addFavorite}
      onClick={() => {
        if (!signedIn) {
          router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        const prev = fav;
        setFav(!prev);
        start(async () => {
          const res = await toggleFavoriteAction({ itemType, itemId });
          if (!res.ok) {
            setFav(prev);
            toast.error(t.common.error);
          } else {
            setFav(Boolean(res.favorited));
            toast.success(res.favorited ? t.common.addFavorite : t.common.removeFavorite);
          }
        });
      }}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl border font-bold transition disabled:opacity-60",
        compact ? "h-9 w-9" : "h-11 px-4 text-[15px]",
        fav ? "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100" : "border-navy-200 bg-white text-navy-700 hover:border-rose-200 hover:text-rose-600",
        className,
      )}
    >
      <Heart className={cn("h-4.5 w-4.5", fav && "fill-current")} aria-hidden />
      {compact ? <span className="sr-only">{fav ? t.common.removeFavorite : t.common.addFavorite}</span> : fav ? t.common.removeFavorite : t.common.addFavorite}
    </button>
  );
}

/** Records a view once per mount (counter + the user's "recently viewed"). */
export function TrackView({ itemType, itemId }: { itemType: "resource" | "material" | "course" | "article"; itemId: string }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    void trackViewAction({ itemType, itemId });
  }, [itemType, itemId]);
  return null;
}

export function CopyButton({ text, label, doneLabel, className }: { text: string; label: string; doneLabel: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        } catch {
          /* clipboard unavailable */
        }
      }}
      className={cn("inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-50", className)}
    >
      {done ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      {done ? doneLabel : label}
    </button>
  );
}
