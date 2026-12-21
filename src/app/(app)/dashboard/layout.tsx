import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { DashboardNav } from "@/components/dashboard/nav";
import { Flash } from "@/components/dashboard/flash";
import { Badge } from "@/components/ui/misc";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/dashboard");
  const { t } = await getI18n();
  let pending = 0;
  if (user.isEditor) {
    const supabase = await createClient();
    const { data } = await supabase.rpc("admin_stats");
    const s = (data ?? {}) as Record<string, number>;
    pending = (s.pending_resources ?? 0) + (s.pending_materials ?? 0) + (s.pending_articles ?? 0);
  }
  const name = user.profile.full_name || user.email || "";

  return (
    <div className="bg-surface">
      <div className="container-page grid gap-6 py-6 lg:grid-cols-[250px_minmax(0,1fr)] lg:py-8">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card mb-4 flex items-center gap-3 p-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-teal-500 text-lg font-extrabold text-white">
              {name.trim().charAt(0).toUpperCase() || "?"}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-navy-900">{name}</p>
              <Badge tone={user.isAdmin ? "navy" : user.isStaff ? "teal" : "brand"} className="mt-1">
                {t.enums.roles[user.role]}
              </Badge>
            </div>
          </div>
          <div className="card p-3 max-lg:overflow-x-auto">
            <DashboardNav role={user.role} pending={pending} />
          </div>
        </aside>
        <div className="min-w-0 animate-fade-in">{children}</div>
      </div>
      <Suspense>
        <Flash />
      </Suspense>
    </div>
  );
}
