import { describe, expect, it } from "vitest";
import { citedNumbers, hasOpenQuizBlock, parseQuiz, stripUnknownCitations } from "@/lib/ai/quiz";
import { ASSISTANT_MODES, buildUserTurn, formatSources, isMode, SYSTEM_PROMPT, type RetrievedSource } from "@/lib/ai/prompts";

const quizJson = (questions: unknown[]) => JSON.stringify({ title: "Cardiology", questions });
const q = (answer: number) => ({ q: "Which chamber pumps blood to the aorta?", options: ["Left ventricle", "Right atrium", "Right ventricle"], answer, source: 1 });

describe("quiz blocks", () => {
  it("parses a valid quiz block and removes it from the text", () => {
    const text = `Here is a quiz:\n\n\`\`\`quiz\n${quizJson([q(0)])}\n\`\`\`\n\nGood luck!`;
    const { quiz, text: rest } = parseQuiz(text);
    expect(quiz?.questions).toHaveLength(1);
    expect(quiz?.questions[0].explanation).toBe("");
    expect(rest).toBe("Here is a quiz:\n\n\n\nGood luck!");
  });

  it("drops questions whose answer index is out of range", () => {
    const { quiz } = parseQuiz(`\`\`\`quiz\n${quizJson([q(0), q(7)])}\n\`\`\``);
    expect(quiz?.questions).toHaveLength(1);
    expect(parseQuiz(`\`\`\`quiz\n${quizJson([q(9)])}\n\`\`\``).quiz).toBeNull();
  });

  it("leaves malformed blocks as plain text", () => {
    const text = "```quiz\n{not json}\n```";
    expect(parseQuiz(text)).toEqual({ quiz: null, text });
    expect(parseQuiz(`\`\`\`quiz\n${JSON.stringify({ questions: [{ q: "x", options: ["only one"], answer: 0 }] })}\n\`\`\``).quiz).toBeNull();
  });

  it("detects a quiz block that is still streaming", () => {
    expect(hasOpenQuizBlock('text ```quiz\n{"questions": [')).toBe(true);
    expect(hasOpenQuizBlock("```quiz\n{}\n```")).toBe(false);
    expect(hasOpenQuizBlock("no quiz")).toBe(false);
  });
});

describe("citations", () => {
  it("collects cited source numbers and ignores markdown links", () => {
    expect(citedNumbers("See [1] and [2, 3], also [3]; not [4](https://x.org).")).toEqual([1, 2, 3]);
  });

  it("removes citations to sources that were never provided", () => {
    expect(stripUnknownCitations("A [1] B [5] C [2, 7].", 2)).toBe("A [1] B C [2].");
    expect(stripUnknownCitations("No sources [1].", 0)).toBe("No sources.");
  });
});

describe("prompts", () => {
  const source: RetrievedSource = {
    n: 1,
    documentId: "d1",
    page: 12,
    title: "Fundamentals of Nursing",
    sourceType: "resource",
    sourceId: "r1",
    courseId: null,
    excerpt: "Vital signs include temperature, pulse, respiration and blood pressure.",
  };

  it("validates assistant modes", () => {
    for (const m of ASSISTANT_MODES) expect(isMode(m)).toBe(true);
    expect(isMode("diagnose")).toBe(false);
    expect(isMode(undefined)).toBe(false);
  });

  it("labels each excerpt with its number, title and page", () => {
    expect(formatSources([source])).toContain("[1] Fundamentals of Nursing (Library resource, page 12)");
    expect(formatSources([])).toContain("no relevant excerpts were found");
  });

  it("puts sources first and the question last in the user turn", () => {
    const turn = buildUserTurn({ question: "What are vital signs?", mode: "explain", sources: [source], scopeNote: "Course: BMS101" });
    expect(turn.indexOf("<library_sources>")).toBe(0);
    expect(turn).toContain('<task mode="explain">');
    expect(turn).toContain("<scope>Course: BMS101</scope>");
    expect(turn.trimEnd().endsWith("What are vital signs?\n</question>")).toBe(true);
  });

  it("keeps the medical safety rules in the system prompt", () => {
    expect(SYSTEM_PROMPT).toContain("substitute for professional medical diagnosis or treatment");
    expect(SYSTEM_PROMPT).toContain("Never invent references");
    expect(SYSTEM_PROMPT).toMatch(/do not prescribe medications/);
  });
});
