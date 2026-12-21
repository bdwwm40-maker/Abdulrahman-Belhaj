"use client";

import { useEffect } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="container-page flex flex-1 flex-col items-center justify-center py-24 text-center">
      <div className="grid h-16 w-16 place-items-center rounded-2xl bg-red-50 text-red-500">
        <TriangleAlert className="h-8 w-8" aria-hidden />
      </div>
      <h1 className="mt-5 text-2xl font-extrabold">{t.common.error}</h1>
      {error.digest ? <p className="mt-2 font-mono text-xs text-navy-400">{error.digest}</p> : null}
      <Button onClick={reset} className="mt-6">
        <RefreshCw className="h-4 w-4" aria-hidden />
        {t.common.back}
      </Button>
    </main>
  );
}
