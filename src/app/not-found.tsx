import { Compass } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { LinkButton } from "@/components/ui/button";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <>
      <SiteHeader />
      <main className="container-page flex flex-1 flex-col items-center justify-center py-24 text-center">
        <div className="grid h-20 w-20 place-items-center rounded-3xl bg-gradient-to-br from-brand-50 to-teal-50 text-brand-600 ring-1 ring-brand-100">
          <Compass className="h-10 w-10" aria-hidden />
        </div>
        <p className="mt-6 font-mono text-sm font-bold text-teal-600">404</p>
        <h1 className="mt-2 text-3xl font-extrabold">{t.common.notFoundTitle}</h1>
        <p className="mt-3 max-w-md text-navy-500">{t.common.notFoundText}</p>
        <LinkButton href="/" className="mt-8">{t.common.backHome}</LinkButton>
      </main>
      <SiteFooter />
    </>
  );
}
