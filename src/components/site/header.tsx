import Link from "next/link";
import { Search } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { getSessionUser } from "@/lib/auth";
import { BrandLockup } from "./brand";
import { DesktopNav, MobileNav, type NavUser } from "./nav";
import { LocaleSwitch } from "./locale-switch";

export async function SiteHeader() {
  const { t } = await getI18n();
  const user = await getSessionUser();
  const navUser: NavUser = user
    ? { name: user.profile.full_name || user.email, email: user.email, roleLabel: t.enums.roles[user.role] }
    : null;

  return (
    <>
      {/* Utility bar */}
      <div className="hidden bg-navy-950 text-navy-200 lg:block">
        <div className="container-page flex h-9 items-center justify-between text-xs">
          <p className="font-semibold">
            {t.meta.universityName} <span className="mx-1.5 text-navy-500">·</span> {t.meta.facultyName}
            <span className="mx-1.5 text-navy-500">·</span> {t.meta.country}
          </p>
          <div className="flex items-center gap-1">
            <Link href="/search" className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-bold text-navy-100 hover:bg-white/10 hover:text-white">
              <Search className="h-3.5 w-3.5" aria-hidden />
              {t.search.title}
            </Link>
            <span className="h-3.5 w-px bg-white/15" aria-hidden />
            <LocaleSwitch tone="dark" />
          </div>
        </div>
      </div>

      {/* Brand + navigation */}
      <header className="sticky top-0 z-40 border-b border-navy-100/80 bg-white/92 backdrop-blur-md supports-[backdrop-filter]:bg-white/80">
        <div className="container-page flex h-[72px] items-center justify-between gap-4">
          <BrandLockup title={t.meta.siteShort} subtitle={t.meta.facultyName} textClassName="xl:hidden 2xl:block" />
          <div className="hidden xl:block">
            <DesktopNav user={navUser} />
          </div>
          <div className="xl:hidden">
            <MobileNav user={navUser} />
          </div>
        </div>
      </header>
    </>
  );
}
