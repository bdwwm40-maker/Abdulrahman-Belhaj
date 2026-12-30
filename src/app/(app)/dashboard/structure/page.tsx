import type { Metadata } from "next";
import Link from "next/link";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { requireRole, EDITOR_ROLES } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getCategories, getDepartments, getPrograms } from "@/lib/data";
import { getI18n } from "@/lib/i18n/server";
import { pick, type Dictionary } from "@/lib/i18n";
import { cn, param } from "@/lib/utils";
import { DashHeader, Panel, Table } from "@/components/dashboard/header";
import { ConfirmSubmit } from "@/components/dashboard/confirm-submit";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { DynamicIcon, ICON_NAMES } from "@/components/ui/dynamic-icon";
import {
  deleteCategory,
  deleteCourse,
  deleteDepartment,
  deleteProgram,
  saveCategory,
  saveCourse,
  saveDepartment,
  saveProgram,
} from "./actions";

export const metadata: Metadata = { title: "Academic structure" };

const TABS = ["departments", "programs", "courses", "categories"] as const;
type Tab = (typeof TABS)[number];

function RowActions({ tab, id, t, del }: { tab: Tab; id: string; t: Dictionary; del: (fd: FormData) => Promise<void> }) {
  return (
    <div className="flex items-center justify-end gap-1">
      <LinkButton href={`/dashboard/structure?tab=${tab}&edit=${id}`} variant="ghost" size="icon" aria-label={t.common.edit} title={t.common.edit}>
        <Pencil className="h-4 w-4" aria-hidden />
      </LinkButton>
      <form action={del}>
        <input type="hidden" name="id" value={id} />
        <ConfirmSubmit
          message={tab === "departments" ? `${t.manage.structure.deleteWarning}\n${t.common.confirmDelete}` : t.common.confirmDelete}
          size="icon"
          className="text-red-600 hover:bg-red-50"
          aria-label={t.common.delete}
          title={t.common.delete}
        >
          <Trash2 className="h-4 w-4" aria-hidden />
        </ConfirmSubmit>
      </form>
    </div>
  );
}

function NameFields({ t, ar, en }: { t: Dictionary; ar?: string; en?: string }) {
  return (
    <>
      <Field label={t.manage.structure.nameAr}>
        <Input name="name_ar" required maxLength={200} defaultValue={ar ?? ""} dir="rtl" />
      </Field>
      <Field label={t.manage.structure.nameEn}>
        <Input name="name_en" required maxLength={200} defaultValue={en ?? ""} dir="ltr" />
      </Field>
    </>
  );
}

function IconColor({ t, icon, color }: { t: Dictionary; icon: string; color: string }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field label={t.manage.structure.icon}>
        <Select name="icon" defaultValue={icon} dir="ltr">
          {ICON_NAMES.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t.manage.structure.color}>
        <Input name="color" type="color" defaultValue={color} className="h-11 p-1" />
      </Field>
    </div>
  );
}

export default async function StructurePage({ searchParams }: PageProps<"/dashboard/structure">) {
  const sp = await searchParams;
  const user = await requireRole(EDITOR_ROLES, "/dashboard/structure");
  const { t, locale } = await getI18n();
  const supabase = await createClient();
  const tabs: Tab[] = user.isAdmin ? [...TABS] : ["categories"];
  const tab: Tab = tabs.find((x) => x === param(sp, "tab")) ?? tabs[0];
  const editId = param(sp, "edit");
  const s = t.manage.structure;

  const [departments, programs, categories] = await Promise.all([getDepartments(), getPrograms(), getCategories()]);
  const depMap = new Map(departments.map((d) => [d.id, d]));
  const courseFilter = param(sp, "department");
  const [coursesRes, professorsRes] =
    tab === "courses"
      ? await Promise.all([
          (() => {
            let q = supabase.from("courses").select("*").order("academic_year").order("semester").order("code");
            if (courseFilter) q = q.eq("department_id", courseFilter);
            return q;
          })(),
          supabase.from("profiles").select("id, full_name, academic_title, role").in("role", ["professor", "librarian", "admin"]).eq("is_active", true).order("full_name"),
        ])
      : [{ data: [] }, { data: [] }];
  const courses = coursesRes.data ?? [];

  const tabLabel: Record<Tab, string> = { departments: s.departments, programs: s.programs, courses: s.courses, categories: s.categories };
  const editing = <T extends { id: string }>(rows: T[]) => (editId ? rows.find((r) => r.id === editId) : undefined);

  let list: React.ReactNode = null;
  let form: React.ReactNode = null;

  if (tab === "departments") {
    const d = editing(departments);
    list = (
      <Table>
        <thead>
          <tr>
            <th>{t.common.name}</th>
            <th>{s.slug}</th>
            <th>{s.sortOrder}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {departments.map((x) => (
            <tr key={x.id} className={cn(x.id === editId && "bg-brand-50/60")}>
              <td>
                <span className="flex items-center gap-2 font-bold text-navy-900">
                  <span className="grid h-8 w-8 place-items-center rounded-lg text-white" style={{ background: x.color }}>
                    <DynamicIcon name={x.icon} className="h-4 w-4" />
                  </span>
                  {pick(locale, x.name_ar, x.name_en)}
                </span>
              </td>
              <td className="font-mono text-xs text-navy-500" dir="ltr">
                {x.slug}
              </td>
              <td className="tabular-nums">{x.sort_order}</td>
              <td>
                <RowActions tab={tab} id={x.id} t={t} del={deleteDepartment} />
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    );
    form = (
      <form action={saveDepartment} className="space-y-4 p-5" key={d?.id ?? "new"}>
        {d ? <input type="hidden" name="id" value={d.id} /> : null}
        <NameFields t={t} ar={d?.name_ar} en={d?.name_en} />
        <Field label={s.slug}>
          <Input name="slug" required pattern="[a-z0-9\-]{2,80}" defaultValue={d?.slug ?? ""} dir="ltr" placeholder="nursing" />
        </Field>
        <IconColor t={t} icon={d?.icon ?? "stethoscope"} color={d?.color ?? "#1E6FD9"} />
        <Field label={locale === "ar" ? "رئيس القسم" : "Head of department"} optional optionalText={t.common.optional}>
          <Input name="head_name" maxLength={160} defaultValue={d?.head_name ?? ""} />
        </Field>
        <Field label={s.descriptionAr} optional optionalText={t.common.optional}>
          <Textarea name="description_ar" rows={3} defaultValue={d?.description_ar ?? ""} dir="rtl" />
        </Field>
        <Field label={s.descriptionEn} optional optionalText={t.common.optional}>
          <Textarea name="description_en" rows={3} defaultValue={d?.description_en ?? ""} dir="ltr" />
        </Field>
        <Field label={s.sortOrder}>
          <Input name="sort_order" type="number" defaultValue={d?.sort_order ?? 0} dir="ltr" />
        </Field>
        <SubmitButton pendingText={t.common.saving}>{t.common.save}</SubmitButton>
      </form>
    );
  } else if (tab === "programs") {
    const p = editing(programs);
    list = (
      <Table>
        <thead>
          <tr>
            <th>{t.common.name}</th>
            <th>{t.common.department}</th>
            <th>{s.degree}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {programs.map((x) => {
            const d = depMap.get(x.department_id);
            return (
              <tr key={x.id} className={cn(x.id === editId && "bg-brand-50/60")}>
                <td className="font-bold text-navy-900">{pick(locale, x.name_ar, x.name_en)}</td>
                <td className="text-navy-600">{d ? pick(locale, d.name_ar, d.name_en) : "—"}</td>
                <td>
                  <Badge tone="brand">{t.enums.degrees[x.degree]}</Badge> <span className="text-xs text-navy-500">{x.duration_years}</span>
                </td>
                <td>
                  <RowActions tab={tab} id={x.id} t={t} del={deleteProgram} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    );
    form = (
      <form action={saveProgram} className="space-y-4 p-5" key={p?.id ?? "new"}>
        {p ? <input type="hidden" name="id" value={p.id} /> : null}
        <Field label={t.common.department}>
          <Select name="department_id" required defaultValue={p?.department_id ?? ""}>
            <option value="" disabled>
              —
            </option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {pick(locale, d.name_ar, d.name_en)}
              </option>
            ))}
          </Select>
        </Field>
        <NameFields t={t} ar={p?.name_ar} en={p?.name_en} />
        <Field label={s.slug}>
          <Input name="slug" required pattern="[a-z0-9\-]{2,80}" defaultValue={p?.slug ?? ""} dir="ltr" placeholder="bsc-nursing" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={s.degree}>
            <Select name="degree" defaultValue={p?.degree ?? "bachelor"}>
              {(["diploma", "bachelor", "master", "doctorate"] as const).map((g) => (
                <option key={g} value={g}>
                  {t.enums.degrees[g]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={s.duration}>
            <Input name="duration_years" type="number" min={1} max={7} defaultValue={p?.duration_years ?? 4} dir="ltr" />
          </Field>
        </div>
        <Field label={s.descriptionAr} optional optionalText={t.common.optional}>
          <Textarea name="description_ar" rows={3} defaultValue={p?.description_ar ?? ""} dir="rtl" />
        </Field>
        <Field label={s.descriptionEn} optional optionalText={t.common.optional}>
          <Textarea name="description_en" rows={3} defaultValue={p?.description_en ?? ""} dir="ltr" />
        </Field>
        <Field label={s.sortOrder}>
          <Input name="sort_order" type="number" defaultValue={p?.sort_order ?? 0} dir="ltr" />
        </Field>
        <SubmitButton pendingText={t.common.saving}>{t.common.save}</SubmitButton>
      </form>
    );
  } else if (tab === "courses") {
    const c = editing(courses);
    list = (
      <>
        <form className="flex flex-wrap items-center gap-2 border-b border-navy-100 p-4">
          <input type="hidden" name="tab" value="courses" />
          <Select name="department" defaultValue={courseFilter ?? ""} className="max-w-xs">
            <option value="">{t.curricula.allDepartments}</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {pick(locale, d.name_ar, d.name_en)}
              </option>
            ))}
          </Select>
          <SubmitButton variant="secondary" size="sm">
            {t.common.filters}
          </SubmitButton>
        </form>
        <Table>
          <thead>
            <tr>
              <th>{t.common.code}</th>
              <th>{t.common.name}</th>
              <th>{t.common.academicYear}</th>
              <th>{t.common.instructor}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {courses.map((x) => (
              <tr key={x.id} className={cn(x.id === editId && "bg-brand-50/60", !x.is_active && "opacity-60")}>
                <td>
                  <span className="rounded-md bg-navy-900 px-2 py-0.5 font-mono text-xs font-bold text-white ltr-nums">{x.code}</span>
                </td>
                <td className="font-bold text-navy-900">{pick(locale, x.name_ar, x.name_en)}</td>
                <td className="text-xs text-navy-600">
                  {t.enums.years[x.academic_year]}
                  <span className="block text-navy-400">{t.enums.semesters[x.semester]}</span>
                </td>
                <td className="text-xs text-navy-600">
                  {x.instructor_name ?? "—"}
                  {x.instructor_id ? null : x.instructor_name ? <span className="block text-amber-600">({s.instructorName})</span> : null}
                </td>
                <td>
                  <RowActions tab={tab} id={x.id} t={t} del={deleteCourse} />
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </>
    );
    form = (
      <form action={saveCourse} className="space-y-4 p-5" key={c?.id ?? "new"}>
        {c ? <input type="hidden" name="id" value={c.id} /> : null}
        <Field label={t.common.department}>
          <Select name="department_id" required defaultValue={c?.department_id ?? courseFilter ?? ""}>
            <option value="" disabled>
              —
            </option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {pick(locale, d.name_ar, d.name_en)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t.common.program} optional optionalText={t.common.optional}>
          <Select name="program_id" defaultValue={c?.program_id ?? ""}>
            <option value="">—</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {pick(locale, p.name_ar, p.name_en)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t.common.code}>
          <Input name="code" required maxLength={20} defaultValue={c?.code ?? ""} dir="ltr" placeholder="NUR 101" />
        </Field>
        <NameFields t={t} ar={c?.name_ar} en={c?.name_en} />
        <div className="grid grid-cols-3 gap-3">
          <Field label={t.common.year}>
            <Select name="academic_year" defaultValue={String(c?.academic_year ?? 1)}>
              {[1, 2, 3, 4, 5, 6].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t.common.semester}>
            <Select name="semester" defaultValue={String(c?.semester ?? 1)}>
              {[1, 2, 3].map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t.common.creditHours}>
            <Input name="credit_hours" type="number" min={0} max={12} defaultValue={c?.credit_hours ?? ""} dir="ltr" />
          </Field>
        </div>
        <Field label={s.instructorAccount} optional optionalText={t.common.optional}>
          <Select name="instructor_id" defaultValue={c?.instructor_id ?? ""}>
            <option value="">—</option>
            {(professorsRes.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {[p.academic_title, p.full_name].filter(Boolean).join(" ") || p.id.slice(0, 8)} ({t.enums.roles[p.role]})
              </option>
            ))}
          </Select>
        </Field>
        <Field label={s.instructorName} optional optionalText={t.common.optional}>
          <Input name="instructor_name" maxLength={160} defaultValue={c?.instructor_name ?? ""} />
        </Field>
        <Field label={s.descriptionAr} optional optionalText={t.common.optional}>
          <Textarea name="description_ar" rows={3} defaultValue={c?.description_ar ?? ""} dir="rtl" />
        </Field>
        <Field label={s.descriptionEn} optional optionalText={t.common.optional}>
          <Textarea name="description_en" rows={3} defaultValue={c?.description_en ?? ""} dir="ltr" />
        </Field>
        <Checkbox name="is_active" label={s.active} defaultChecked={c?.is_active ?? true} />
        <div>
          <SubmitButton pendingText={t.common.saving}>{t.common.save}</SubmitButton>
        </div>
      </form>
    );
  } else {
    const c = editing(categories);
    list = (
      <Table>
        <thead>
          <tr>
            <th>{t.common.name}</th>
            <th>{s.slug}</th>
            <th>{s.sortOrder}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {categories.map((x) => (
            <tr key={x.id} className={cn(x.id === editId && "bg-brand-50/60")}>
              <td>
                <span className="flex items-center gap-2 font-bold text-navy-900">
                  <span className="grid h-8 w-8 place-items-center rounded-lg text-white" style={{ background: x.color }}>
                    <DynamicIcon name={x.icon} className="h-4 w-4" />
                  </span>
                  {pick(locale, x.name_ar, x.name_en)}
                </span>
              </td>
              <td className="font-mono text-xs text-navy-500" dir="ltr">
                {x.slug}
              </td>
              <td className="tabular-nums">{x.sort_order}</td>
              <td>
                <RowActions tab={tab} id={x.id} t={t} del={deleteCategory} />
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    );
    form = (
      <form action={saveCategory} className="space-y-4 p-5" key={c?.id ?? "new"}>
        {c ? <input type="hidden" name="id" value={c.id} /> : null}
        <NameFields t={t} ar={c?.name_ar} en={c?.name_en} />
        <Field label={s.slug}>
          <Input name="slug" required pattern="[a-z0-9\-]{2,80}" defaultValue={c?.slug ?? ""} dir="ltr" placeholder="pharmacology" />
        </Field>
        <IconColor t={t} icon={c?.icon ?? "book-open"} color={c?.color ?? "#0B4F8A"} />
        <Field label={s.descriptionAr} optional optionalText={t.common.optional}>
          <Textarea name="description_ar" rows={3} defaultValue={c?.description_ar ?? ""} dir="rtl" />
        </Field>
        <Field label={s.sortOrder}>
          <Input name="sort_order" type="number" defaultValue={c?.sort_order ?? 0} dir="ltr" />
        </Field>
        <SubmitButton pendingText={t.common.saving}>{t.common.save}</SubmitButton>
      </form>
    );
  }

  const newLabel: Record<Tab, string> = { departments: s.newDepartment, programs: s.newProgram, courses: s.newCourse, categories: s.newCategory };
  const isEditing = Boolean(editId);

  return (
    <div>
      <DashHeader title={user.isAdmin ? t.dashboard.structure : s.categories} />
      {tabs.length > 1 ? (
        <div className="mb-4 flex flex-wrap gap-2" role="tablist">
          {tabs.map((x) => (
            <Link
              key={x}
              href={`/dashboard/structure?tab=${x}`}
              role="tab"
              aria-selected={tab === x}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-bold transition",
                tab === x ? "bg-navy-900 text-white" : "bg-white text-navy-600 ring-1 ring-navy-100 hover:bg-navy-50",
              )}
            >
              {tabLabel[x]}
            </Link>
          ))}
        </div>
      ) : null}
      {tab === "departments" ? <Alert tone="amber" className="mb-4">{s.deleteWarning}</Alert> : null}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <Panel>{list}</Panel>
        <Panel
          title={isEditing ? t.common.edit : newLabel[tab]}
          actions={
            isEditing ? (
              <LinkButton href={`/dashboard/structure?tab=${tab}`} variant="ghost" size="sm">
                <Plus className="h-4 w-4" aria-hidden />
                {newLabel[tab]}
              </LinkButton>
            ) : null
          }
        >
          {form}
        </Panel>
      </div>
    </div>
  );
}
