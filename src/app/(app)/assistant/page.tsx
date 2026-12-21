import type { Metadata } from "next";
import Image from "next/image";
import { BookOpen, FileSearch, Languages, LogIn, ShieldCheck, Sparkles } from "lucide-react";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { llmConfig } from "@/lib/env";
import { param } from "@/lib/utils";
import { pick } from "@/lib/i18n";
import { isMode } from "@/lib/ai/prompts";
import { dailyQuestionLimit, questionsToday } from "@/lib/ai/usage";
import { AssistantApp } from "@/components/assistant/assistant-app";
import { LinkButton } from "@/components/ui/button";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.assistant.title, description: t.assistant.subtitle };
}

const uuid = z.string().uuid();

export default async function AssistantPage({ searchParams }: PageProps<"/assistant">) {
  const sp = await searchParams;
  const { t, locale } = await getI18n();
  const user = await getSessionUser();

  if (!user) {
    const next = `/assistant${Object.keys(sp).length ? `?${new URLSearchParams(sp as Record<string, string>).toString()}` : ""}`;
    const features = [
      { icon: BookOpen, text: t.assistant.modeHints.explain },
      { icon: FileSearch, text: t.assistant.modeHints.summarize },
      { icon: Languages, text: t.assistant.modeHints.terminology },
    ];
    return (
      <div className="hero-mesh relative min-h-[calc(100dvh-72px)] overflow-hidden">
        <div className="container-page grid items-center gap-10 py-16 lg:grid-cols-2 lg:py-24">
          <div className="animate-fade-up">
            <span className="kicker">
              <Sparkles className="h-4 w-4" aria-hidden />
              {t.assistant.subtitle}
            </span>
            <h1 className="mt-4 text-4xl leading-tight font-extrabold text-navy-950 sm:text-5xl">
              <span className="text-gradient">{t.assistant.title}</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-navy-600">{t.assistant.signInText}</p>
            <ul className="mt-6 space-y-3">
              {features.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3 text-navy-700">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-brand-600 shadow-soft ring-1 ring-navy-100">
                    <Icon className="h-4.5 w-4.5" aria-hidden />
                  </span>
                  <span className="font-semibold">{text}</span>
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton href={`/login?next=${encodeURIComponent(next)}`} size="lg">
                <LogIn className="h-5 w-5" aria-hidden />
                {t.assistant.signInTitle}
              </LinkButton>
            </div>
            <p className="mt-6 flex max-w-xl items-start gap-2 text-sm leading-7 text-navy-500">
              <ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-teal-600" aria-hidden />
              {t.assistant.disclaimer}
            </p>
          </div>
          <div className="relative hidden lg:block" aria-hidden>
            <div className="card relative mx-auto max-w-md p-6 shadow-lift">
              <div className="flex items-center gap-3">
                <Image src="/brand/faculty-emblem.png" alt="" width={44} height={38} />
                <p className="font-extrabold text-navy-900">{t.assistant.title}</p>
              </div>
              <div className="mt-5 ms-auto w-fit max-w-[85%] rounded-2xl rounded-se-md bg-navy-900 px-4 py-3 text-sm leading-7 text-white">{t.assistant.suggestions[1]}</div>
              <div className="mt-4 rounded-2xl bg-navy-50 px-4 py-3 text-sm leading-7 text-navy-700">
                <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {t.assistant.groundedBadge}
                </span>
                <div className="space-y-2">
                  <div className="h-2.5 w-11/12 rounded-full bg-navy-200/70" />
                  <div className="h-2.5 w-9/12 rounded-full bg-navy-200/70" />
                  <div className="h-2.5 w-10/12 rounded-full bg-navy-200/70" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const c = param(sp, "c");
  const courseParam = param(sp, "course");
  const resourceParam = param(sp, "resource");
  const modeParam = param(sp, "mode");

  const [{ data: conversations }, initialConversation, course, resource] = await Promise.all([
    supabase.from("ai_conversations").select("id, title, mode, course_id, updated_at").order("updated_at", { ascending: false }).limit(100),
    (async () => {
      if (!c || !uuid.safeParse(c).success) return null;
      const { data: conv } = await supabase.from("ai_conversations").select("id").eq("id", c).maybeSingle();
      if (!conv) return null;
      const [{ data: messages }, { data: attachments }] = await Promise.all([
        supabase.from("ai_messages").select("id, role, content, sources, grounded, error").eq("conversation_id", c).order("created_at").limit(200),
        supabase.from("documents").select("id, file_name, index_status").eq("conversation_id", c).order("created_at"),
      ]);
      return { id: conv.id, messages: messages ?? [], attachments: attachments ?? [] };
    })(),
    courseParam && uuid.safeParse(courseParam).success
      ? supabase.from("courses").select("id, code, name_ar, name_en").eq("id", courseParam).maybeSingle().then((r) => r.data)
      : Promise.resolve(null),
    resourceParam && uuid.safeParse(resourceParam).success
      ? supabase.from("resources").select("id, title, title_en").eq("id", resourceParam).maybeSingle().then((r) => r.data)
      : Promise.resolve(null),
  ]);

  const configured = llmConfig().configured;
  let remaining: number | null = null;
  if (configured && !user.isAdmin) {
    const limit = await dailyQuestionLimit();
    if (limit > 0) remaining = Math.max(0, limit - (await questionsToday(user.id)));
  }

  return (
    <AssistantApp
      key={initialConversation?.id ?? "new"}
      configured={configured}
      isAdmin={user.isAdmin}
      initialConversations={conversations ?? []}
      initialConversation={initialConversation}
      initialScope={{
        courseId: course?.id ?? null,
        courseName: course ? `${course.code} – ${pick(locale, course.name_ar, course.name_en)}` : null,
        resourceId: resource?.id ?? null,
        resourceTitle: resource ? pick(locale, resource.title, resource.title_en ?? resource.title) : null,
      }}
      initialMode={isMode(modeParam) ? modeParam : "explain"}
      remaining={remaining}
    />
  );
}
