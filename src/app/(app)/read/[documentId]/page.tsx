import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, FileText } from "lucide-react";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { intParam, param } from "@/lib/utils";
import PdfReader from "@/components/reader/reader-loader";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { robots: { index: false } };

export default async function ReadPage({ params, searchParams }: PageProps<"/read/[documentId]">) {
  const { documentId } = await params;
  const sp = await searchParams;
  if (!z.string().uuid().safeParse(documentId).success) notFound();
  await requireUser(`/read/${documentId}`);
  const { t } = await getI18n();

  const supabase = await createClient();
  const { data } = await supabase.rpc("document_access", { p_document_id: documentId });
  const access = data?.[0];
  if (!access?.can_read) notFound();

  let backHref = "/library";
  if (access.source_type === "resource") backHref = `/library/${access.source_id}`;
  else if (access.source_type === "chat") backHref = `/assistant?c=${access.source_id}`;
  else if (access.source_type === "material") {
    const { data: mat } = await supabase.from("materials").select("course_id").eq("id", access.source_id).maybeSingle();
    backHref = mat ? `/courses/${mat.course_id}` : "/curricula";
  }

  const isPdf = access.mime_type === "application/pdf";
  if (!isPdf) {
    return (
      <div className="container-page py-16">
        <div className="card mx-auto max-w-xl p-8 text-center">
          <FileText className="mx-auto h-12 w-12 text-brand-500" aria-hidden />
          <h1 className="mt-4 text-xl font-extrabold text-navy-900">{access.title}</h1>
          <p className="mt-1 text-sm text-navy-500" dir="ltr">{access.file_name}</p>
          <p className="mt-4 text-sm leading-7 text-navy-600">{t.reader.notPdf}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {access.can_download ? (
              <a href={`/api/documents/${documentId}/file?download=1`} className={buttonClass("primary")}>
                <Download className="h-4 w-4" aria-hidden />
                {t.common.download}
              </a>
            ) : (
              <p className="text-sm font-bold text-teal-700">{t.reader.protectedNotice}</p>
            )}
            <Link href={backHref} className={buttonClass("outline")}>{t.reader.backToDetails}</Link>
          </div>
        </div>
      </div>
    );
  }

  const q = (param(sp, "q") ?? "").slice(0, 200);
  return (
    <PdfReader
      documentId={documentId}
      title={access.title}
      backHref={backHref}
      canDownload={access.can_download}
      indexReady={access.index_status === "ready"}
      initialPage={Math.max(1, intParam(sp, "page") ?? 1)}
      initialQuery={q}
    />
  );
}
