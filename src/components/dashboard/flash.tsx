"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/client";

/** Shows ?ok= / ?err= flash messages set by server actions, then cleans the URL. */
export function Flash() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useI18n();
  const ok = params.get("ok");
  const err = params.get("err");

  useEffect(() => {
    if (!ok && !err) return;
    const messages = t.flash as Record<string, string>;
    if (ok) toast.success(messages[ok] ?? t.common.success);
    if (err) toast.error(messages[err] ?? t.common.error);
    const next = new URLSearchParams(params.toString());
    next.delete("ok");
    next.delete("err");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [ok, err, params, pathname, router, t]);

  return null;
}
