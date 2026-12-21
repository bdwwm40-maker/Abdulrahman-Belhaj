/**
 * Minimal OpenAI-compatible chat server for end-to-end tests. It never calls a
 * real model: it streams a deterministic answer that cites the first library
 * excerpt it was given (and one bogus citation the app must strip), or a quiz
 * block when the request is in quiz mode.
 *
 *   node e2e/mock-llm.mjs            # listens on 127.0.0.1:4010
 */
import http from "node:http";

const PORT = Number(process.env.MOCK_LLM_PORT ?? 4010);

function answerFor(prompt) {
  const hasSources = /\[1\] /.test(prompt);
  if (/<task mode="quiz">/.test(prompt)) {
    const quiz = {
      title: "اختبار قصير: الحركية الدوائية",
      questions: [
        { q: "ما المقصود بعمر النصف للدواء؟", options: ["زمن انخفاض التركيز إلى النصف", "زمن امتصاص الدواء كاملاً", "مدة تأثير الدواء", "زمن وصول الدواء للكبد"], answer: 0, explanation: "عمر النصف هو الزمن اللازم لانخفاض تركيز الدواء في البلازما إلى النصف.", source: hasSources ? 1 : null },
        { q: "بعد كم عمر نصف تقريباً تصل الحالة المستقرة؟", options: ["عمر نصف واحد", "اثنان", "أربعة إلى خمسة", "عشرة"], answer: 2, explanation: "تصل الحالة المستقرة بعد أربعة إلى خمسة أعمار نصف.", source: hasSources ? 1 : null },
      ],
    };
    return `إليك اختباراً قصيراً للمراجعة:\n\n\`\`\`quiz\n${JSON.stringify(quiz)}\n\`\`\``;
  }
  if (!hasSources) {
    return "لم أجد هذا في مصادر مكتبة الكلية المتاحة، وهذه إجابة من المعرفة العامة:\n\n- هذا رد تجريبي من خادم الاختبار.";
  }
  return [
    "## عمر النصف (Half-life)",
    "",
    "عمر النصف هو الزمن اللازم لانخفاض تركيز الدواء في البلازما إلى النصف [1].",
    "",
    "- تصل الحالة المستقرة بعد أربعة إلى خمسة أعمار نصف [1].",
    "- مرجع غير موجود يجب حذفه [7].",
  ].join("\n");
}

const server = http.createServer((req, res) => {
  if (req.method !== "POST" || !req.url?.endsWith("/chat/completions")) {
    res.writeHead(404).end();
    return;
  }
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", async () => {
    const json = JSON.parse(body || "{}");
    const last = [...(json.messages ?? [])].reverse().find((m) => m.role === "user")?.content ?? "";
    const text = answerFor(String(last));
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    const pieces = text.match(/[\s\S]{1,24}/g) ?? [];
    for (const p of pieces) {
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: p }, finish_reason: null }] })}\n\n`);
      await new Promise((r) => setTimeout(r, 15));
    }
    res.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }], usage: { prompt_tokens: Math.ceil(body.length / 4), completion_tokens: Math.ceil(text.length / 4) } })}\n\n`);
    res.end("data: [DONE]\n\n");
  });
});

server.listen(PORT, "127.0.0.1", () => console.log(`mock LLM listening on http://127.0.0.1:${PORT}/v1`));
