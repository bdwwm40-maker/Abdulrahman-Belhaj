import { Eye, Save, Send, Trash2 } from "lucide-react";
import type { Category, Department, Resource } from "@/lib/data";
import { ACCESS_LEVELS, RESOURCE_KINDS } from "@/lib/data";
import { fmt, pick, type Dictionary, type Locale } from "@/lib/i18n";
import type { SessionUser } from "@/lib/auth";
import { storagePublicUrl } from "@/lib/utils";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Alert, Badge, statusTone } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { DocumentUploadField, ImageUploadField } from "@/components/dashboard/upload-fields";
import { ConfirmSubmit } from "@/components/dashboard/confirm-submit";
import { Panel } from "@/components/dashboard/header";
import { deleteResource, saveResource } from "@/app/(app)/dashboard/library/actions";

type Doc = { id: string; file_name: string; index_status: string } | null;

export function ResourceForm({
  resource,
  document,
  categories,
  departments,
  user,
  t,
  locale,
  maxMb,
}: {
  resource?: Resource | null;
  document?: Doc;
  categories: Category[];
  departments: Department[];
  user: SessionUser;
  t: Dictionary;
  locale: Locale;
  maxMb: number;
}) {
  const r = resource;
  const locked = Boolean(r && !user.isEditor && (r.status === "approved" || r.status === "archived"));
  const statuses = ["draft", "pending", "approved", "rejected", "archived"] as const;
  return (
    <div className="space-y-4">
      {r ? (
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={statusTone[r.status]}>{t.enums.status[r.status]}</Badge>
          {r.is_featured ? <Badge tone="amber">{t.common.featured}</Badge> : null}
          <LinkButton href={`/library/${r.id}`} variant="ghost" size="sm" target="_blank">
            <Eye className="h-4 w-4" aria-hidden />
            {t.common.preview}
          </LinkButton>
        </div>
      ) : null}
      {r?.review_note && (r.status === "rejected" || user.isEditor) ? (
        <Alert tone={r.status === "rejected" ? "red" : "amber"} title={t.dashboard.reviewNoteFromEditor}>
          <p className="whitespace-pre-line">{r.review_note}</p>
        </Alert>
      ) : null}
      {!user.isEditor && !locked ? <Alert tone="teal">{r?.status === "pending" ? t.library.pendingReview : t.dashboard.resourceReviewNote}</Alert> : null}
      {locked ? <Alert tone="amber">{t.dashboard.resourceLocked}</Alert> : null}

      <form action={saveResource}>
        {r ? <input type="hidden" name="id" value={r.id} /> : null}
        <fieldset disabled={locked} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-6">
            <Panel title={t.common.details}>
              <div className="grid gap-5 p-6 sm:grid-cols-2">
                <Field label={t.library.kind}>
                  <Select name="kind" defaultValue={r?.kind ?? "book"}>
                    {RESOURCE_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {t.enums.resourceKinds[k]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t.common.language}>
                  <Select name="language" defaultValue={r?.language ?? "ar"}>
                    {(["ar", "en", "fr", "multi", "other"] as const).map((l) => (
                      <option key={l} value={l}>
                        {t.enums.languages[l]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t.common.title} className="sm:col-span-2">
                  <Input name="title" required maxLength={400} defaultValue={r?.title ?? ""} dir="auto" />
                </Field>
                <Field label={`${t.common.title} (English)`} optional optionalText={t.common.optional}>
                  <Input name="title_en" maxLength={400} defaultValue={r?.title_en ?? ""} dir="ltr" />
                </Field>
                <Field label={locale === "ar" ? "العنوان الفرعي" : "Subtitle"} optional optionalText={t.common.optional}>
                  <Input name="subtitle" maxLength={400} defaultValue={r?.subtitle ?? ""} dir="auto" />
                </Field>
                <Field label={t.common.authors} hint={t.manage.authorsHelp} className="sm:col-span-2">
                  <Textarea name="authors" rows={3} defaultValue={r?.authors?.join("\n") ?? ""} dir="auto" />
                </Field>
                <Field label={t.common.category} optional optionalText={t.common.optional}>
                  <Select name="category_id" defaultValue={r?.category_id ?? ""}>
                    <option value="">{t.common.notSpecified}</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {pick(locale, c.name_ar, c.name_en)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t.common.department} optional optionalText={t.common.optional}>
                  <Select name="department_id" defaultValue={r?.department_id ?? ""}>
                    <option value="">{t.curricula.allDepartments}</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {pick(locale, d.name_ar, d.name_en)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t.common.year} optional optionalText={t.common.optional}>
                  <Input name="publication_year" type="number" min={1500} max={2100} defaultValue={r?.publication_year ?? ""} dir="ltr" />
                </Field>
                <Field label={t.common.publisher} optional optionalText={t.common.optional}>
                  <Input name="publisher" maxLength={200} defaultValue={r?.publisher ?? ""} dir="auto" />
                </Field>
                <Field label={t.common.edition} optional optionalText={t.common.optional}>
                  <Input name="edition" maxLength={60} defaultValue={r?.edition ?? ""} dir="auto" />
                </Field>
                <Field label={t.common.pagesCount} optional optionalText={t.common.optional}>
                  <Input name="page_count" type="number" min={1} defaultValue={r?.page_count ?? ""} dir="ltr" />
                </Field>
                <Field label={t.common.isbn} optional optionalText={t.common.optional}>
                  <Input name="isbn" maxLength={40} defaultValue={r?.isbn ?? ""} dir="ltr" />
                </Field>
                <Field label={t.common.doi} optional optionalText={t.common.optional}>
                  <Input name="doi" maxLength={200} defaultValue={r?.doi ?? ""} dir="ltr" />
                </Field>
                <Field label={t.common.description} optional optionalText={t.common.optional} className="sm:col-span-2">
                  <Textarea name="description" rows={5} maxLength={6000} defaultValue={r?.description ?? ""} dir="auto" />
                </Field>
                <Field label={t.common.keywords} hint={t.manage.keywordsHelp} optional optionalText={t.common.optional} className="sm:col-span-2">
                  <Input name="keywords" defaultValue={r?.keywords?.join("، ") ?? ""} dir="auto" />
                </Field>
              </div>
            </Panel>

            <Panel title={t.manage.attachFile}>
              <div className="grid gap-5 p-6">
                <DocumentUploadField
                  name="document_id"
                  purpose="library"
                  current={document ? { id: document.id, file_name: document.file_name, status: document.index_status } : null}
                  hint={fmt(t.manage.fileHelp, { mb: maxMb })}
                />
                <Field label={t.common.externalLink} optional optionalText={t.common.optional}>
                  <Input name="external_url" type="url" dir="ltr" placeholder="https://" defaultValue={r?.external_url ?? ""} />
                </Field>
              </div>
            </Panel>

            <Panel title={t.manage.copyrightSection}>
              <div className="grid gap-5 p-6 sm:grid-cols-2">
                <Field label={t.library.access} hint={t.manage.accessHelp} className="sm:col-span-2">
                  <Select name="access_level" defaultValue={r?.access_level ?? "read_online"}>
                    {ACCESS_LEVELS.map((a) => (
                      <option key={a} value={a}>
                        {t.enums.accessLevels[a]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t.common.license} optional optionalText={t.common.optional}>
                  <Input name="license" maxLength={200} defaultValue={r?.license ?? ""} placeholder="CC BY 4.0 / © All rights reserved" dir="auto" />
                </Field>
                <Field label={t.common.copyright} optional optionalText={t.common.optional}>
                  <Input name="copyright_holder" maxLength={200} defaultValue={r?.copyright_holder ?? ""} dir="auto" />
                </Field>
                <Field label={locale === "ar" ? "ملاحظات حقوق النشر" : "Copyright notes"} optional optionalText={t.common.optional} className="sm:col-span-2">
                  <Textarea name="copyright_notes" rows={2} maxLength={2000} defaultValue={r?.copyright_notes ?? ""} dir="auto" />
                </Field>
              </div>
            </Panel>
          </div>

          <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
            <Panel title={t.manage.coverImage}>
              <div className="p-5">
                <ImageUploadField name="cover_path" purpose="cover" currentPath={r?.cover_path} currentUrl={storagePublicUrl("covers", r?.cover_path)} />
              </div>
            </Panel>
            <Panel title={t.common.status}>
              <div className="space-y-4 p-5">
                {user.isEditor ? (
                  <>
                    <Select name="status" defaultValue={r?.status ?? "approved"} aria-label={t.common.status}>
                      {statuses.map((s) => (
                        <option key={s} value={s}>
                          {t.enums.status[s]}
                        </option>
                      ))}
                    </Select>
                    <Checkbox name="is_featured" label={t.manage.featuredLabel} defaultChecked={r?.is_featured ?? false} />
                    {r && r.submitted_by !== user.id ? (
                      <Field label={t.manage.reviewNote} optional optionalText={t.common.optional}>
                        <Textarea name="review_note" rows={3} maxLength={1000} defaultValue={r.review_note ?? ""} placeholder={t.manage.reviewNotePlaceholder} />
                      </Field>
                    ) : null}
                  </>
                ) : (
                  <Checkbox name="draft" label={t.manage.saveDraft} defaultChecked={r?.status === "draft"} />
                )}
                <SubmitButton className="w-full" pendingText={t.common.saving}>
                  {user.isEditor ? <Save className="h-4 w-4" aria-hidden /> : <Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden />}
                  {user.isEditor ? t.common.save : t.manage.submitForReview}
                </SubmitButton>
              </div>
            </Panel>
          </div>
        </fieldset>
      </form>

      {r && (user.isEditor || ["draft", "pending", "rejected"].includes(r.status)) ? (
        <form action={deleteResource} className="flex justify-end">
          <input type="hidden" name="id" value={r.id} />
          <ConfirmSubmit message={t.common.confirmDelete} variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700">
            <Trash2 className="h-4 w-4" aria-hidden />
            {t.common.delete}
          </ConfirmSubmit>
        </form>
      ) : null}
    </div>
  );
}
