import { z } from "zod";

/**
 * The assistant emits practice quizzes as a fenced ```quiz JSON block so the
 * UI can render an interactive widget. Parsing is strict; anything invalid is
 * left as plain text. Pure and shared by server and client.
 */
const questionSchema = z.object({
  q: z.string().min(1).max(1000),
  options: z.array(z.string().min(1).max(400)).min(2).max(6),
  answer: z.number().int().min(0),
  explanation: z.string().max(2000).optional().default(""),
  source: z.number().int().positive().nullable().optional(),
});

const quizSchema = z.object({
  title: z.string().max(200).optional().default(""),
  questions: z.array(questionSchema).min(1).max(20),
});

export type QuizQuestion = z.infer<typeof questionSchema>;
export type Quiz = z.infer<typeof quizSchema>;

const QUIZ_BLOCK = /```quiz\s*\n([\s\S]*?)```/;

export function parseQuiz(text: string): { quiz: Quiz | null; text: string } {
  const m = QUIZ_BLOCK.exec(text);
  if (!m) return { quiz: null, text };
  try {
    const parsed = quizSchema.parse(JSON.parse(m[1]));
    const questions = parsed.questions.filter((q) => q.answer < q.options.length);
    if (!questions.length) return { quiz: null, text };
    return { quiz: { ...parsed, questions }, text: (text.slice(0, m.index) + text.slice(m.index + m[0].length)).trim() };
  } catch {
    return { quiz: null, text };
  }
}

/** True while a streamed answer has opened a quiz block that is not closed yet. */
export function hasOpenQuizBlock(text: string): boolean {
  const start = text.indexOf("```quiz");
  return start !== -1 && text.indexOf("```", start + 7) === -1;
}

/** Citation numbers [n] used in an answer (ignores markdown links like [1](...)). */
export function citedNumbers(text: string): number[] {
  const out = new Set<number>();
  for (const m of text.matchAll(/\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\](?!\()/g)) {
    for (const n of m[1].split(",")) out.add(Number(n.trim()));
  }
  return [...out].sort((a, b) => a - b);
}

/** Removes citation markers that point at sources that were never provided. */
export function stripUnknownCitations(text: string, sourceCount: number): string {
  return text.replace(/([ \t]*)\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\](?!\()/g, (_whole, space: string, inner: string) => {
    const valid = inner
      .split(",")
      .map((n) => Number(n.trim()))
      .filter((n) => n >= 1 && n <= sourceCount);
    return valid.length ? `${space}[${valid.join(", ")}]` : "";
  });
}
