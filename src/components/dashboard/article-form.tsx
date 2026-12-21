import { Eye, Send, ShieldCheck, Trash2, X } from "lucide-react";
import type { Article } from "@/lib/data";
import { ARTICLE_CATEGORIES } from "@/lib/data";
import type { Dictionary } from "@/lib/i18n";
import type { SessionUser } from "@/lib/auth";
import { storagePublicUrl } from "@/lib/utils";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Alert, Badge, statusTone } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { ImageUploadField } from "@/components/dashboard/upload-fields";
import { ConfirmSubmit } from "@/components/dashboard/confirm-submit";
import { Panel } from "@/components/dashboard/header";
import { deleteArticle, saveArticle } from "@/app/(app)/dashboard/articles/actions";

export function ArticleForm({ article, user, t }: { article?: Article | null; user: SessionUser; t: Dictionary }) {
  const locked = Boolean(article && !user.isEditor && (article.status === "approved" || article.status === "archived"));
  const canDelete = Boolean(article && (user.isEditor || article.status === "draft" || article.status === "rejected"));
  return (
    <div className="space-y-4">
      {article ? (
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={statusTone[article.status]}>{t.enums.status[article.status]}</Badge>
          {article.status === "approved" || user.isEditor || article.author_id === user.id ? (
            <LinkButton href={`/articles/${article.slug}`} variant="ghost" size="sm" target="_blank">
              <Eye className="h-4 w-4" aria-hidden />
              {t.common.preview}
            </LinkButton>
          ) : null}
        </div>
      ) : null}
      {article?.review_note && (article.status === "rejected" || user.isEditor) ? (
        <Alert tone={article.status === "rejected" ? "red" : "amber"} title={t.dashboard.reviewNoteFromEditor}>
          <p className="whitespace-pre-line">{article.review_note}</p>
        </Alert>
      ) : null}
      {!user.isEditor ? <Alert tone="teal" icon={ShieldCheck}>{t.dashboard.articleWorkflow}</Alert> : null}
      {locked ? <Alert tone="amber">{t.dashboard.articleLocked}</Alert> : null}

      <Panel>
        <form action={saveArticle} className="grid gap-5 p-6 md:grid-cols-[1fr_220px]">
          {article ? <input type="hidden" name="id" value={article.id} /> : null}
          <fieldset disabled={locked} className="contents">
            <div className="space-y-5">
              <Field label={t.common.title} htmlFor="title">
                <Input id="title" name="title" required maxLength={300} defaultValue={article?.title ?? ""} />
              </Field>
              <Field label={t.manage.excerpt} htmlFor="excerpt" optional optionalText={t.common.optional}>
                <Textarea id="excerpt" name="excerpt" rows={2} maxLength={500} defaultValue={article?.excerpt ?? ""} />
              </Field>
              <Field label={t.manage.body} htmlFor="body" hint={t.manage.bodyHelp}>
                <Textarea id="body" name="body" rows={18} maxLength={100000} defaultValue={article?.body ?? ""} className="font-[inherit] leading-8" />
              </Field>
              <Field label={t.common.references} htmlFor="references_text" hint={t.manage.referencesHelp} optional optionalText={t.common.optional}>
                <Textarea id="references_text" name="references_text" rows={5} defaultValue={article?.references_text ?? ""} dir="auto" />
              </Field>
            </div>
            <div className="space-y-5">
              <Field label={t.manage.coverImage} optional optionalText={t.common.optional}>
                <ImageUploadField name="cover_path" purpose="article" currentPath={article?.cover_path} currentUrl={storagePublicUrl("article-media", article?.cover_path)} />
              </Field>
              <Field label={t.common.category} htmlFor="category">
                <Select id="category" name="category" defaultValue={article?.category ?? "awareness"}>
                  {ARTICLE_CATEGORIES.filter((c) => user.isStaff || c !== "announcement").map((c) => (
                    <option key={c} value={c}>
                      {t.enums.articleCategories[c]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t.common.language} htmlFor="language">
                <Select id="language" name="language" defaultValue={article?.language ?? "ar"}>
                  <option value="ar">{t.enums.languages.ar}</option>
                  <option value="en">{t.enums.languages.en}</option>
                </Select>
              </Field>
              <Field label={t.common.tags} htmlFor="tags" hint={t.manage.keywordsHelp} optional optionalText={t.common.optional}>
                <Input id="tags" name="tags" defaultValue={article?.tags?.join("، ") ?? ""} />
              </Field>
              <Field label={t.manage.structure.slug} htmlFor="slug" optional optionalText={t.common.optional}>
                <Input id="slug" name="slug" dir="ltr" pattern="[a-z0-9\-]*" maxLength={80} defaultValue={article?.slug ?? ""} placeholder="e.g. hand-hygiene" />
              </Field>
              {user.isEditor && article && article.author_id !== user.id ? (
                <Field label={t.manage.reviewNote} htmlFor="review_note" optional optionalText={t.common.optional}>
                  <Textarea id="review_note" name="review_note" rows={3} defaultValue={article.review_note ?? ""} placeholder={t.manage.reviewNotePlaceholder} />
                </Field>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2 border-t border-navy-100 pt-5 md:col-span-2">
              <SubmitButton name="intent" value="draft" variant="outline" pendingText={t.common.saving}>
                {t.manage.saveDraft}
              </SubmitButton>
              {user.isEditor ? (
                <>
                  <SubmitButton name="intent" value="publish" pendingText={t.common.saving}>
                    <Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
                    {t.common.approve}
                  </SubmitButton>
                  {article && article.status === "pending" ? (
                    <SubmitButton name="intent" value="reject" variant="danger" pendingText={t.common.saving}>
                      <X className="h-4 w-4" aria-hidden />
                      {t.common.reject}
                    </SubmitButton>
                  ) : null}
                </>
              ) : (
                <SubmitButton name="intent" value="submit" pendingText={t.common.saving}>
                  <Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
                  {t.manage.submitForReview}
                </SubmitButton>
              )}
            </div>
          </fieldset>
        </form>
      </Panel>
      {canDelete && article ? (
        <form action={deleteArticle} className="flex justify-end">
          <input type="hidden" name="id" value={article.id} />
          <ConfirmSubmit message={t.common.confirmDelete} variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700">
            <Trash2 className="h-4 w-4" aria-hidden />
            {t.common.delete}
          </ConfirmSubmit>
        </form>
      ) : null}
    </div>
  );
}
