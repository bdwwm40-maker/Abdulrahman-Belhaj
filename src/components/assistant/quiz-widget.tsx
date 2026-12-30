"use client";

import { useState } from "react";
import { CheckCircle2, ClipboardCheck, RotateCcw, XCircle } from "lucide-react";
import type { Quiz } from "@/lib/ai/quiz";
import { useI18n } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function QuizWidget({ quiz, onCite }: { quiz: Quiz; onCite?: (n: number) => void }) {
  const { t } = useI18n();
  const [answers, setAnswers] = useState<(number | null)[]>(() => quiz.questions.map(() => null));
  const [checked, setChecked] = useState(false);
  const score = answers.reduce<number>((acc, a, i) => acc + (a === quiz.questions[i].answer ? 1 : 0), 0);
  const complete = answers.every((a) => a !== null);

  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-brand-100 bg-gradient-to-b from-brand-50/70 to-white">
      <div className="flex items-center justify-between gap-3 border-b border-brand-100 px-4 py-3">
        <p className="flex items-center gap-2 text-sm font-extrabold text-navy-900">
          <ClipboardCheck className="h-4 w-4 text-brand-600" aria-hidden />
          {quiz.title || t.assistant.quizTitle}
        </p>
        {checked ? (
          <span className="rounded-full bg-navy-900 px-3 py-1 text-xs font-bold text-white">
            {fmt(t.assistant.quizScore, { score, total: quiz.questions.length })}
          </span>
        ) : null}
      </div>
      <ol className="divide-y divide-brand-100/70">
        {quiz.questions.map((q, qi) => (
          <li key={qi} className="px-4 py-4">
            <fieldset>
              <legend className="mb-3 text-[15px] leading-7 font-bold text-navy-900" dir="auto">
                <span className="me-2 text-brand-600 tabular-nums">{qi + 1}.</span>
                {q.q}
              </legend>
              <div className="grid gap-2">
                {q.options.map((opt, oi) => {
                  const selected = answers[qi] === oi;
                  const correct = q.answer === oi;
                  return (
                    <label
                      key={oi}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-xl border bg-white px-3 py-2.5 text-sm leading-6 transition",
                        !checked && (selected ? "border-brand-400 ring-2 ring-brand-100" : "border-navy-100 hover:border-brand-200"),
                        checked && correct && "border-emerald-300 bg-emerald-50",
                        checked && selected && !correct && "border-red-300 bg-red-50",
                        checked && !selected && !correct && "border-navy-100 opacity-70",
                      )}
                    >
                      <input
                        type="radio"
                        name={`q-${qi}`}
                        className="mt-1 accent-brand-600"
                        checked={selected}
                        disabled={checked}
                        onChange={() => setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))}
                      />
                      <span className="flex-1" dir="auto">{opt}</span>
                      {checked && correct ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden /> : null}
                      {checked && selected && !correct ? <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" aria-hidden /> : null}
                    </label>
                  );
                })}
              </div>
              {checked && (q.explanation || q.source) ? (
                <p className="mt-3 rounded-xl bg-navy-50/80 px-3 py-2 text-sm leading-7 text-navy-700" dir="auto">
                  <span className="font-bold text-navy-900">{t.assistant.explanation}: </span>
                  {q.explanation}
                  {q.source ? (
                    <button type="button" onClick={() => onCite?.(q.source!)} className="cite-chip ms-1">
                      {q.source}
                    </button>
                  ) : null}
                </p>
              ) : null}
            </fieldset>
          </li>
        ))}
      </ol>
      <div className="flex justify-end gap-2 border-t border-brand-100 px-4 py-3">
        {checked ? (
          <button
            type="button"
            onClick={() => {
              setChecked(false);
              setAnswers(quiz.questions.map(() => null));
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-navy-200 bg-white px-4 py-2 text-sm font-bold text-navy-700 hover:bg-navy-50"
          >
            <RotateCcw className="h-4 w-4" aria-hidden />
            {t.assistant.quizRetry}
          </button>
        ) : (
          <button
            type="button"
            disabled={!complete}
            onClick={() => setChecked(true)}
            className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-bold text-white shadow-soft hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t.assistant.quizCheck}
          </button>
        )}
      </div>
    </div>
  );
}
