import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { Archive, ExternalLink, Eye, FileText, Link2, Pencil, Trash2, Upload } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MATERIAL_TYPES, type Material } from "@/lib/data";
import { getI18n } from "@/lib/i18n/server";
import { pick, type Dictionary } from "@/lib/i18n";
import { formatDate } from "@/lib/utils";
import { DashHeader, Panel } from "@/components/dashboard/header";
import { DocumentUploadField } from "@/components/dashboard/upload-fields";
import { ConfirmSubmit } from "@/components/dashboard/confirm-submit";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Alert, Badge, statusTone } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { archiveMaterial, deleteMaterial, linkReference, saveMaterial, unlinkReference, updateCourseInfo } from "../actions";

export const metadata: Metadata = { title: "Course materials" };

type DocInfo = { id: string; file_name: string; index_status: string };

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url.slice(0, 40);
  }
}

function MaterialFields({ t, m, doc, courseId }: { t: Dictionary; m?: Material; doc?: DocInfo | null; courseId: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="course_id" value={courseId} />
      {m ? <input type="hidden" name="id" value={m.id} /> : null}
      <Field label={t.common.title} className="sm:col-span-2">
        <Input name="title" required maxLength={300} defaultValue={m?.title ?? ""} />
      </Field>
      <Field label={t.common.type}>
        <Select name="material_type" defaultValue={m?.material_type ?? "lecture"}>
          {MATERIAL_TYPES.map((x) => (
            <option key={x} value={x}>
              {t.enums.materialTypes[x]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t.manage.weekNumber} optional optionalText={t.common.optional}>
        <Input name="week_number" type="number" min={1} max={30} defaultValue={m?.week_number ?? ""} />
      </Field>
      <Field label={t.common.file} className="sm:col-span-2">
        <DocumentUploadField name="document_id" purpose="materials" current={doc ? { id: doc.id, file_name: doc.file_name, status: doc.index_status } : null} />
      </Field>
      <Field label={t.common.externalLink} optional optionalText={t.common.optional} className="sm:col-span-2">
        <Input name="external_url" type="url" dir="ltr" placeholder="https://" defaultValue={m?.external_url ?? ""} />
      </Field>
      <Field label={t.common.description} optional optionalText={t.common.optional} className="sm:col-span-2">
        <Textarea name="description" rows={2} maxLength={2000} defaultValue={m?.description ?? ""} />
      </Field>
      <Field label={t.manage.visibility}>
        <Select name="visibility" defaultValue={m?.visibility ?? "students"}>
          <option value="students">{t.enums.visibility.students}</option>
          <option value="staff">{t.enums.visibility.staff}</option>
        </Select>
      </Field>
      <div className="flex flex-col justify-end gap-2 pb-1">
        <Checkbox name="allow_download" label={t.manage.allowDownload} defaultChecked={m?.allow_download ?? true} />
        <Checkbox name="draft" label={t.manage.saveDraft} defaultChecked={m?.status === "draft"} />
      </div>
    </div>
  );
}

export default async function TeachingCoursePage({ params }: PageProps<"/dashboard/teaching/[courseId]">) {
  const { courseId } = await params;
  if (!z.uuid().safeParse(courseId).success) notFound();
  const user = await requireRole(STAFF_ROLES, `/dashboard/teaching/${courseId}`);
  const { t, locale } = await getI18n();
  const supabase = await createClient();

  const { data: course } = await supabase.from("courses").select("*").eq("id", courseId).maybeSingle();
  if (!course) notFound();
  const isInstructor = course.instructor_id === user.id;
  if (!isInstructor && !user.isEditor) notFound();

  const [materialsRes, refsRes, resourcesRes, settingRes] = await Promise.all([
    supabase.from("materials").select("*").eq("course_id", courseId).order("week_number", { nullsFirst: true }).order("sort_order").order("created_at"),
    supabase.from("course_references").select("is_required, resources(id, title, title_en, authors)").eq("course_id", courseId),
    supabase.from("resources").select("id, title, title_en, publication_year").eq("status", "approved").order("title").limit(500),
    supabase.from("app_settings").select("value").eq("key", "require_professor_approval").maybeSingle(),
  ]);
  const materials = materialsRes.data ?? [];
  const docIds = materials.map((m) => m.document_id).filter((x): x is string => Boolean(x));
  const docs = docIds.length ? ((await supabase.from("documents").select("id, file_name, index_status").in("id", docIds)).data ?? []) : [];
  const docMap = new Map(docs.map((d) => [d.id, d]));
  const approvalRequired = !user.isEditor && (!isInstructor || settingRes.data?.value !== false);
  const linked = new Set((refsRes.data ?? []).map((r) => (r.resources as { id: string } | null)?.id));

  return (
    <div className="space-y-6">
      <DashHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="rounded-lg bg-navy-900 px-2.5 py-1 font-mono text-sm text-white ltr-nums">{course.code}</span>
            {pick(locale, course.name_ar, course.name_en)}
          </span>
        }
        description={`${t.enums.years[course.academic_year]} · ${t.enums.semesters[course.semester]}`}
        actions={
          <LinkButton href={`/courses/${course.id}`} variant="outline" size="sm">
            <Eye className="h-4 w-4" aria-hidden />
            {t.common.preview}
          </LinkButton>
        }
      />

      {approvalRequired ? <Alert tone="amber">{t.manage.materialPendingNote}</Alert> : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <Panel title={`${t.curricula.materials} (${materials.length})`}>
            {materials.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-navy-500">{t.curricula.noMaterials}</p>
            ) : (
              <ul className="divide-y divide-navy-100">
                {materials.map((m) => {
                  const doc = m.document_id ? docMap.get(m.document_id) : null;
                  return (
                    <li key={m.id} className="px-5 py-4">
                      <div className="flex flex-wrap items-start gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                          <FileText className="h-5 w-5" aria-hidden />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-navy-900">{m.title}</p>
                            <Badge tone="gray">{t.enums.materialTypes[m.material_type]}</Badge>
                            {m.week_number ? <Badge tone="brand">{t.common.week} {m.week_number}</Badge> : null}
                            <Badge tone={statusTone[m.status]}>{t.enums.status[m.status]}</Badge>
                            {m.visibility === "staff" ? <Badge tone="amber">{t.curricula.staffOnlyBadge}</Badge> : null}
                          </div>
                          <p className="mt-1 text-xs text-navy-500">
                            {doc ? (
                              <>
                                {doc.file_name} · <span className="font-semibold">{t.enums.indexStatus[doc.index_status as keyof typeof t.enums.indexStatus]}</span>
                              </>
                            ) : m.external_url ? (
                              <a href={m.external_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-700 hover:underline" dir="ltr">
                                <ExternalLink className="h-3 w-3" aria-hidden />
                                {hostOf(m.external_url)}
                              </a>
                            ) : null}
                            {" · "}
                            {formatDate(m.updated_at, locale)}
                          </p>
                          {m.status === "rejected" && m.review_note ? <p className="mt-1 text-xs font-semibold text-red-600">{m.review_note}</p> : null}
                        </div>
                        <div className="flex items-center gap-1">
                          {m.document_id ? (
                            <LinkButton href={`/read/${m.document_id}`} variant="ghost" size="icon" aria-label={t.common.preview} title={t.common.preview}>
                              <Eye className="h-4 w-4" aria-hidden />
                            </LinkButton>
                          ) : null}
                          {m.status === "approved" ? (
                            <form action={archiveMaterial}>
                              <input type="hidden" name="course_id" value={course.id} />
                              <input type="hidden" name="id" value={m.id} />
                              <ConfirmSubmit message={`${t.common.archive}${locale === "ar" ? "؟" : "?"}`} size="icon" aria-label={t.common.archive} title={t.common.archive}>
                                <Archive className="h-4 w-4" aria-hidden />
                              </ConfirmSubmit>
                            </form>
                          ) : null}
                          <form action={deleteMaterial}>
                            <input type="hidden" name="course_id" value={course.id} />
                            <input type="hidden" name="id" value={m.id} />
                            <ConfirmSubmit message={t.common.confirmDelete} size="icon" className="text-red-600 hover:bg-red-50" aria-label={t.common.delete} title={t.common.delete}>
                              <Trash2 className="h-4 w-4" aria-hidden />
                            </ConfirmSubmit>
                          </form>
                        </div>
                      </div>
                      <details className="group mt-3 ms-13">
                        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-xs font-bold text-brand-700 hover:underline">
                          <Pencil className="h-3.5 w-3.5" aria-hidden />
                          {t.common.edit}
                        </summary>
                        <form action={saveMaterial} className="mt-3 rounded-2xl border border-navy-100 bg-navy-50/40 p-4">
                          <MaterialFields t={t} m={m} doc={doc} courseId={course.id} />
                          <SubmitButton className="mt-4" size="sm" pendingText={t.common.saving}>
                            {t.common.save}
                          </SubmitButton>
                        </form>
                      </details>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel title={t.manage.uploadMaterial}>
            <form action={saveMaterial} className="p-5">
              <MaterialFields t={t} courseId={course.id} />
              <SubmitButton className="mt-5" pendingText={t.common.saving}>
                <Upload className="h-4 w-4" aria-hidden />
                {t.manage.uploadMaterial}
              </SubmitButton>
            </form>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title={t.manage.editCourseInfo}>
            <form action={updateCourseInfo} className="space-y-4 p-5">
              <input type="hidden" name="course_id" value={course.id} />
              <Field label={t.manage.structure.descriptionAr}>
                <Textarea name="description_ar" rows={5} maxLength={4000} defaultValue={course.description_ar ?? ""} dir="rtl" />
              </Field>
              <Field label={t.manage.structure.descriptionEn}>
                <Textarea name="description_en" rows={5} maxLength={4000} defaultValue={course.description_en ?? ""} dir="ltr" />
              </Field>
              <SubmitButton size="sm" pendingText={t.common.saving}>
                {t.common.save}
              </SubmitButton>
            </form>
          </Panel>

          <Panel title={t.curricula.textbooks}>
            <ul className="divide-y divide-navy-100">
              {(refsRes.data ?? []).map((r) => {
                const res = r.resources as { id: string; title: string; title_en: string | null; authors: string[] } | null;
                if (!res) return null;
                return (
                  <li key={res.id} className="flex items-start gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <Link href={`/library/${res.id}`} className="line-clamp-2 text-sm font-bold text-navy-900 hover:text-brand-700">
                        {locale === "en" && res.title_en ? res.title_en : res.title}
                      </Link>
                      <Badge tone={r.is_required ? "teal" : "gray"} className="mt-1">
                        {r.is_required ? t.curricula.requiredText : t.curricula.supplementaryText}
                      </Badge>
                    </div>
                    <form action={unlinkReference}>
                      <input type="hidden" name="course_id" value={course.id} />
                      <input type="hidden" name="resource_id" value={res.id} />
                      <ConfirmSubmit message={t.common.confirmDelete} size="icon" aria-label={t.common.delete} title={t.common.delete}>
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </ConfirmSubmit>
                    </form>
                  </li>
                );
              })}
            </ul>
            <form action={linkReference} className="space-y-3 border-t border-navy-100 p-5">
              <input type="hidden" name="course_id" value={course.id} />
              <Field label={t.manage.linkReference}>
                <Select name="resource_id" required defaultValue="">
                  <option value="" disabled>
                    —
                  </option>
                  {(resourcesRes.data ?? [])
                    .filter((r) => !linked.has(r.id))
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {(locale === "en" && r.title_en ? r.title_en : r.title).slice(0, 90)}
                        {r.publication_year ? ` (${r.publication_year})` : ""}
                      </option>
                    ))}
                </Select>
              </Field>
              <Checkbox name="is_required" label={t.curricula.requiredText} />
              <SubmitButton size="sm" variant="secondary" pendingText={t.common.saving}>
                <Link2 className="h-4 w-4" aria-hidden />
                {t.manage.linkReference}
              </SubmitButton>
            </form>
          </Panel>
        </div>
      </div>
    </div>
  );
}
