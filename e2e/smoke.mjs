#!/usr/bin/env node
/**
 * End-to-end smoke test of the running platform, driven through a real
 * browser. It exercises the main features as each role would: public pages,
 * access control, the publish → approve workflows, full-text search inside an
 * uploaded PDF, the reader, the AI assistant, favorites/history, admin tools.
 * Everything it creates is deleted again at the end.
 *
 * Prerequisites (see README, "Testing"):
 *   - the app running (default http://localhost:3000; E2E_BASE_URL to change)
 *   - Supabase with the migrations and seed applied, and the demo accounts
 *     created with `npm run seed:users` (password: DEMO_PASSWORD or the local default)
 *   - optional: an LLM configured. For a deterministic run without a real
 *     model start `node e2e/mock-llm.mjs` and run the app with
 *     LLM_PROVIDER=openai-compatible OPENAI_COMPATIBLE_BASE_URL=http://127.0.0.1:4010/v1 LLM_MODEL=mock-model
 *   - Playwright with Chromium (`npm i -D playwright && npx playwright install chromium`)
 *
 *   npm run test:e2e
 *
 * Never point this at production: it signs in with the demo accounts and
 * changes data (temporarily).
 */
import { createRequire } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const BASE = (process.env.E2E_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const PASSWORD = process.env.DEMO_PASSWORD || "Demo-Pass-2026";
const HEADLESS = process.env.E2E_HEADED !== "1";
const stamp = Date.now().toString(36);

async function loadPlaywright() {
  try {
    return await import("playwright");
  } catch {
    try {
      return createRequire(import.meta.url)("playwright");
    } catch {
      console.error("Playwright is required: npm i -D playwright && npx playwright install chromium");
      process.exit(2);
    }
  }
}

/* ------------------------------------------------------------------------ */

let failed = 0;
let passed = 0;
function check(name, cond, extra = "") {
  console.log(`${cond ? "✓" : "✗"} ${name}${extra ? ` — ${extra}` : ""}`);
  if (cond) passed++;
  else failed++;
}
function section(title) {
  console.log(`\n— ${title}`);
}

async function newPage(browser, storageState) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: "ar", storageState });
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/status of 40[134]/.test(m.text())) page.errors.push(m.text());
  });
  page.on("dialog", (d) => d.accept());
  return page;
}

async function login(browser, role) {
  const page = await newPage(browser);
  await page.goto(`${BASE}/login?next=/dashboard`);
  await page.fill("input[name=email]", `${role}@demo.local`);
  await page.fill("input[name=password]", PASSWORD);
  await Promise.all([
    page.waitForURL((u) => new URL(u).pathname.startsWith("/dashboard"), { timeout: 20000 }),
    page.click("button[type=submit]"),
  ]);
  return page;
}

async function flash(page) {
  const toast = page.locator("[data-sonner-toast]").first();
  await toast.waitFor({ timeout: 15000 });
  return (await toast.textContent()).trim();
}

async function waitForHidden(page, form, name, timeout = 60000) {
  await page.waitForFunction(
    ([el, n]) => (el.querySelector(`input[name=${n}]`)?.value ?? "").length > 5,
    [await form.elementHandle(), name],
    { timeout },
  );
}

/** Reads the assistant's NDJSON stream into a list of events. */
async function ask(page, message, mode = "explain") {
  const res = await page.request.post(`${BASE}/api/ai/chat`, { data: { message, mode } });
  const events = res.ok()
    ? (await res.text())
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];
  return { status: res.status(), events };
}

/* ------------------------------------------------------------------------ */

async function makeFixtures(browser, dir) {
  const page = await browser.newPage();
  const sheet = (n, body) =>
    `<section style="page-break-after:always;padding:40px;font:16px/1.8 sans-serif">${body}<footer style="margin-top:40px;color:#888">Page ${n}</footer></section>`;
  await page.setContent(`<html><body>
    ${sheet(1, `<h1>Introduction to Pharmacology</h1><p>Pharmacokinetics describes absorption, distribution, metabolism and excretion. Bioavailability is the fraction of a dose that reaches the systemic circulation unchanged.</p>`)}
    ${sheet(2, `<h2>Half-life</h2><p>The elimination half-life is the time required for the plasma concentration to fall by half. Steady state is reached after about four to five half-lives. Smoketoken${stamp} marks this page.</p>`)}
  </body></html>`);
  const pdf = path.join(dir, "pharmacology.pdf");
  await page.pdf({ path: pdf, format: "A4" });
  await page.setViewportSize({ width: 300, height: 400 });
  await page.setContent('<body style="margin:0;background:linear-gradient(135deg,#0b2a5b,#13ad98)"><h1 style="color:#fff;font:700 40px sans-serif;padding:40px">Pharma</h1></body>');
  const png = path.join(dir, "cover.png");
  await page.screenshot({ path: png });
  await page.close();
  return { pdf, png };
}

/* ------------------------------------------------------------------------ */

async function main() {
  const { chromium } = await loadPlaywright();
  const browser = await chromium.launch({ headless: HEADLESS });
  const dir = mkdtempSync(path.join(tmpdir(), "zhl-e2e-"));
  const { pdf, png } = await makeFixtures(browser, dir);
  const created = {};

  try {
    section("Health");
    const health = await (await fetch(`${BASE}/api/health`)).json().catch(() => ({}));
    check("database reachable", health.database === true);
    const llmOn = health.llm === true;
    console.log(`  assistant: ${llmOn ? "LLM configured" : "retrieval-only (no LLM configured)"}`);

    section("Public pages");
    const anon = await newPage(browser);
    for (const p of ["/", "/library", "/books", "/curricula", "/departments", "/articles", "/assistant", "/about", "/search?q=القلب", "/login", "/register"]) {
      anon.errors.length = 0;
      const res = await anon.goto(BASE + p, { waitUntil: "networkidle" });
      const overlay = await anon.locator("[data-nextjs-dialog], [data-nextjs-error-overlay-nav]").count();
      check(`GET ${p}`, res.status() < 400 && !anon.errors.length && !overlay, `${res.status()}${anon.errors.length ? ` ${anon.errors[0]}` : ""}`);
    }
    check("RTL Arabic by default", (await anon.locator("html").getAttribute("dir")) === "rtl");
    check("footer names the faculty and university", (await anon.locator("footer").textContent()).includes("Zawia") || (await anon.locator("footer").textContent()).includes("الزاوية"));

    section("Access control (anonymous)");
    await anon.goto(`${BASE}/dashboard`);
    check("dashboard redirects to login", new URL(anon.url()).pathname === "/login");
    let r = await anon.request.post(`${BASE}/api/ai/chat`, { data: { message: "test", mode: "explain" } });
    check("assistant API requires sign-in", r.status() === 401, `${r.status()}`);
    r = await anon.request.post(`${BASE}/api/upload/sign`, { data: { purpose: "library", fileName: "a.pdf", size: 10 } });
    check("upload API requires sign-in", r.status() === 401, `${r.status()}`);
    r = await anon.request.get(`${BASE}/api/documents/00000000-0000-4000-8000-000000000000/file`);
    check("file API refuses anonymous downloads", r.status() === 401 || r.status() === 404, `${r.status()}`);

    section("Sign-in and role gating");
    const prof = await login(browser, "professor");
    const lib = await login(browser, "librarian");
    const stu = await login(browser, "student");
    const adm = await login(browser, "admin");
    check("all four roles signed in", true);
    for (const [page, p, denied] of [
      [stu, "/dashboard/users", true],
      [stu, "/dashboard/teaching", true],
      [prof, "/dashboard/approvals", true],
      [lib, "/dashboard/system", true],
      [adm, "/dashboard/system", false],
    ]) {
      await page.goto(BASE + p);
      const wasDenied = page.url().includes("denied=1");
      check(`${denied ? "denied" : "allowed"}: ${p}`, wasDenied === denied);
    }

    section("Library resource: professor submits → librarian approves");
    await prof.goto(`${BASE}/dashboard/library/new`);
    const title = `مرجع اختبار ${stamp}`;
    await prof.fill("input[name=title]", title);
    await prof.fill("textarea[name=authors]", "Rang H.P.\nDale M.M.");
    await prof.fill("input[name=publication_year]", "2020");
    await prof.fill("input[name=keywords]", "pharmacology, علم الأدوية");
    await prof.selectOption("select[name=access_level]", "read_online");
    await prof.fill("input[name=license]", "© Publisher — internal reading only");
    const resForm = prof.locator("form", { has: prof.locator("input[name=title]") });
    await prof.locator('input[type=file][accept*=".pdf"]').first().setInputFiles(pdf);
    await waitForHidden(prof, resForm, "document_id");
    await prof.locator('input[type=file][accept^="image/"]').setInputFiles(png);
    await waitForHidden(prof, resForm, "cover_path", 20000);
    await prof.click('button[type=submit]:has-text("إرسال للمراجعة")');
    await prof.waitForURL(/\/dashboard\/library\/[0-9a-f-]{36}/, { timeout: 20000 });
    created.resource = prof.url().match(/library\/([0-9a-f-]{36})/)[1];
    check("resource submitted", (await flash(prof)).length > 0);
    check("resource is pending review", await prof.locator("main").getByText("قيد المراجعة").first().isVisible());

    r = await stu.goto(`${BASE}/library/${created.resource}`);
    check("student cannot open a pending resource", r.status() === 404, `${r.status()}`);

    await lib.goto(`${BASE}/dashboard/approvals?tab=resources`);
    const card = lib.locator("section", { hasText: title });
    await card.locator("textarea[name=review_note]").fill("تمت المراجعة");
    await card.locator('button:has-text("اعتماد")').click();
    check("librarian approved", (await flash(lib)).length > 0);

    r = await stu.goto(`${BASE}/library/${created.resource}`);
    check("student sees the approved resource", r.status() === 200 && (await stu.locator("h1").first().textContent()).includes(stamp));
    check("cover image shown", (await stu.locator('img[src*="/covers/"]').count()) > 0);
    check("read-online resource has no download link", (await stu.locator('a[href*="download=1"]').count()) === 0);

    section("Reader and full-text search inside the PDF");
    const readHref = await stu.locator('a[href^="/read/"]').first().getAttribute("href");
    const documentId = readHref?.match(/read\/([0-9a-f-]{36})/)?.[1];
    check("resource links to the online reader", Boolean(documentId));
    if (documentId) {
      let hits = [];
      for (let i = 0; i < 30 && !hits.length; i++) {
        const res = await stu.request.get(`${BASE}/api/documents/${documentId}/search?q=Smoketoken${stamp}`);
        hits = res.ok() ? (await res.json()).results ?? [] : [];
        if (!hits.length) await stu.waitForTimeout(1000);
      }
      check("search inside the document finds the right page", hits.length > 0 && hits[0].page === 2, JSON.stringify(hits[0] ?? {}).slice(0, 80));
      await stu.goto(`${BASE}/search?q=${encodeURIComponent(`Smoketoken${stamp}`)}`, { waitUntil: "networkidle" });
      const fulltextTab = stu.locator("main").getByRole("link", { name: /داخل النصوص \(\d/ });
      check("empty search tab points to the full-text results", (await fulltextTab.count()) > 0);
      await stu.goto(`${BASE}/search?tab=fulltext&q=${encodeURIComponent(`Smoketoken${stamp}`)}`, { waitUntil: "networkidle" });
      check("site search finds text inside the PDF", (await stu.getByText(title).count()) > 0);
      stu.errors.length = 0;
      r = await stu.goto(`${BASE}${readHref}`, { waitUntil: "networkidle" });
      check("reader opens", r.status() === 200 && !stu.errors.length, stu.errors[0] ?? "");
      await stu.goto(`${BASE}${readHref}?page=1&q=${encodeURIComponent(`Smoketoken${stamp}`)}`);
      const hitButton = stu.getByText("صفحة 2").first();
      check("reader opened from a search hit lists the matching page", await hitButton.waitFor({ timeout: 15000 }).then(() => true, () => false));
      r = await anon.request.get(`${BASE}/api/documents/${documentId}/file?download=1`);
      check("anonymous users cannot fetch the file", r.status() === 401 || r.status() === 403 || r.status() === 404, `${r.status()}`);
    }

    section("Course material: professor uploads → approval");
    await prof.goto(`${BASE}/dashboard/teaching`);
    const courseLinks = prof.locator('a[href^="/dashboard/teaching/"]');
    const preferred = prof.locator('a[href^="/dashboard/teaching/"]', { hasText: "BMS101" });
    const courseHref = (await preferred.count()) ? await preferred.first().getAttribute("href") : await courseLinks.first().getAttribute("href");
    const course = courseHref?.split("/").pop();
    check("professor has a course to teach", Boolean(course));
    await prof.goto(`${BASE}/dashboard/teaching/${course}`);
    const upload = prof.locator("form", { has: prof.locator('button:has-text("رفع مادة تعليمية")') });
    const matTitle = `محاضرة اختبار ${stamp}`;
    await upload.locator("input[name=title]").fill(matTitle);
    await upload.locator("select[name=material_type]").selectOption("lecture");
    await upload.locator("input[name=week_number]").fill("3");
    await upload.locator("input[type=file]").setInputFiles(pdf);
    await upload.locator('button:has-text("رفع مادة تعليمية")').click();
    await prof.waitForTimeout(150);
    const held = await upload.getByText("انتظر حتى يكتمل رفع الملف").count();
    const attached = (await upload.locator("input[name=document_id]").inputValue()).length > 10;
    check("saving waits for the upload to finish", held > 0 || attached);
    await waitForHidden(prof, upload, "document_id");
    await upload.locator('button:has-text("رفع مادة تعليمية")').click();
    check("material submitted", (await flash(prof)).length > 0);
    await prof.waitForLoadState("networkidle");
    check("material is pending review", await prof.locator("li", { hasText: matTitle }).getByText("قيد المراجعة").isVisible());
    await stu.goto(`${BASE}/courses/${course}`);
    check("student does not see the pending material", (await stu.getByText(matTitle).count()) === 0);
    await lib.goto(`${BASE}/dashboard/approvals?tab=materials`);
    await lib.locator("section", { hasText: matTitle }).locator('button:has-text("اعتماد")').click();
    await flash(lib);
    await stu.goto(`${BASE}/courses/${course}`);
    check("student sees the approved material", (await stu.getByText(matTitle).count()) > 0);
    created.material = matTitle;

    await prof.goto(`${BASE}/dashboard/teaching/${course}`);
    const linkForm = prof.locator("form", { has: prof.locator("select[name=resource_id]") });
    await linkForm.locator("select[name=resource_id]").selectOption(created.resource);
    await linkForm.locator("input[name=is_required]").check();
    await linkForm.locator("button[type=submit]").click();
    check("reference linked to the course", (await flash(prof)).length > 0);
    await stu.goto(`${BASE}/courses/${course}`);
    check("course page lists the reference", (await stu.getByText(title).count()) > 0);

    section("Student profile, announcements, favorites, history");
    await stu.goto(`${BASE}/dashboard/profile`);
    await stu.selectOption("select[name=academic_year]", "1");
    await stu.click('button:has-text("حفظ")');
    check("profile saved", (await flash(stu)).length > 0);

    await prof.goto(`${BASE}/dashboard/announcements`);
    const annTitle = `موعد الاختبار النصفي ${stamp}`;
    await prof.fill("input[name=title]", annTitle);
    await prof.fill("textarea[name=body]", "الاختبار النصفي يوم الأحد القادم.");
    await prof.selectOption("select[name=course_id]", course);
    await prof.click('button:has-text("إرسال")');
    check("course announcement published", (await flash(prof)).length > 0);
    created.announcement = annTitle;
    await stu.goto(`${BASE}/dashboard`);
    check("student dashboard shows the announcement", (await stu.getByText(annTitle).count()) > 0);

    await stu.goto(`${BASE}/library/${created.resource}`);
    await stu.locator("button[aria-pressed]").first().click();
    await stu.waitForTimeout(800);
    await stu.goto(`${BASE}/dashboard/favorites`);
    check("favorite listed", (await stu.getByText(title).count()) > 0);
    await stu.goto(`${BASE}/dashboard/history`);
    check("recently viewed lists the resource", (await stu.getByText(title).count()) > 0);
    await stu.goto(`${BASE}/dashboard/favorites`);
    await stu.locator("li", { hasText: title }).locator("button[type=submit]").click();
    await flash(stu);
    check("favorite removed", (await stu.getByText(title).count()) === 0);

    section("Medical Knowledge Hub: student article → editorial approval");
    await stu.goto(`${BASE}/dashboard/articles/new`);
    const artTitle = `أهمية غسل اليدين ${stamp}`;
    await stu.fill("input[name=title]", artTitle);
    await stu.fill("textarea[name=excerpt]", "ملخص قصير عن نظافة اليدين.");
    await stu.fill("textarea[name=body]", "## المقدمة\n\nغسل اليدين من أهم وسائل منع انتقال العدوى في المرافق الصحية. ".repeat(3));
    await stu.fill("textarea[name=references_text]", "WHO Guidelines on Hand Hygiene in Health Care, 2009");
    await stu.click('button:has-text("إرسال للمراجعة")');
    await stu.waitForURL(/\/dashboard\/articles\/[0-9a-f-]{36}/, { timeout: 20000 });
    created.article = stu.url().match(/articles\/([0-9a-f-]{36})/)[1];
    check("article submitted", (await flash(stu)).length > 0);
    check("submitted article is locked for editing", await stu.locator("main").getByText("قيد المراجعة").first().isVisible());
    await anon.goto(`${BASE}/articles`);
    check("unapproved article is not public", (await anon.getByText(artTitle).count()) === 0);
    await lib.goto(`${BASE}/dashboard/approvals?tab=articles`);
    await lib.locator("section", { hasText: artTitle }).locator('button:has-text("اعتماد")').click();
    await flash(lib);
    await anon.goto(`${BASE}/articles`);
    check("approved article is public", (await anon.getByText(artTitle).count()) > 0);

    section("AI assistant");
    const { status, events } = await ask(stu, "ما هو عمر النصف للدواء؟ Half-life");
    check("assistant answers signed-in students", status === 200, `${status}`);
    const sources = events.find((e) => e.type === "sources")?.sources ?? [];
    const done = events.find((e) => e.type === "done");
    check("answer is grounded in library sources", sources.length > 0 && done?.grounded === true, `${sources.length} source(s)`);
    check("sources carry titles and page numbers", sources.every((s) => s.title && (s.page === null || Number.isInteger(s.page))));
    if (llmOn) {
      const text = events.filter((e) => e.type === "delta").map((e) => e.text).join("");
      check("assistant streamed an answer", text.length > 20);
      const conv = events.find((e) => e.type === "conversation")?.id;
      if (conv) {
        const res = await stu.request.get(`${BASE}/api/ai/conversations/${conv}`);
        const messages = res.ok() ? (await res.json()).messages ?? [] : [];
        const answer = messages.filter((m) => m.role === "assistant").at(-1);
        const cited = [...(answer?.content ?? "").matchAll(/\[(\d{1,2})\](?!\()/g)].map((m) => Number(m[1]));
        const max = answer?.sources?.length ?? 0;
        check("stored answer cites only sources it was given", Boolean(answer) && cited.length > 0 && cited.every((n) => n >= 1 && n <= max), `cites ${[...new Set(cited)].join(",")} of ${max}`);
      }
      const quiz = await ask(stu, "اختبرني في عمر النصف", "quiz");
      check("quiz mode responds", quiz.status === 200 && quiz.events.some((e) => e.type === "done"));
    } else {
      check("without an LLM the assistant returns excerpts only", done?.retrievalOnly === true);
    }
    await stu.goto(`${BASE}/assistant`, { waitUntil: "networkidle" });
    check("assistant shows the medical disclaimer", (await stu.locator("body").textContent()).includes("لا يغني عن التشخيص أو العلاج"));

    section("Administration");
    await adm.goto(`${BASE}/dashboard/users?q=student`);
    const row = () => adm.locator("tr", { hasText: "student@demo.local" });
    await row().locator("select[name=role]").selectOption("professor");
    await row().locator('button:has-text("حفظ")').click();
    check("admin changed a role", (await flash(adm)).length > 0);
    await adm.goto(`${BASE}/dashboard/users?q=student`);
    await row().locator("select[name=role]").selectOption("student");
    await row().locator('button:has-text("حفظ")').click();
    await flash(adm);
    await adm.goto(`${BASE}/dashboard/audit?entity=profiles`);
    check("audit log records the role change", (await adm.getByText("profiles.update").count()) > 0);

    await adm.goto(`${BASE}/dashboard/structure?tab=categories`);
    await adm.fill("input[name=name_ar]", `تصنيف ${stamp}`);
    await adm.fill("input[name=name_en]", `Category ${stamp}`);
    await adm.fill("input[name=slug]", `cat-${stamp}`);
    await adm.click('form button[type=submit]:has-text("حفظ")');
    check("category created", (await flash(adm)).length > 0);
    await adm.locator("tr", { hasText: `تصنيف ${stamp}` }).locator('button[title="حذف"]').click();
    await flash(adm);
    await adm.waitForLoadState("networkidle");
    await adm.waitForTimeout(500);
    check("category deleted", (await adm.getByText(`تصنيف ${stamp}`).count()) === 0);

    await adm.goto(`${BASE}/dashboard/system`);
    const before = await adm.inputValue("input[name=ai_daily_question_limit]");
    await adm.fill("input[name=ai_daily_question_limit]", "75");
    await adm.click('button:has-text("حفظ")');
    await flash(adm);
    await adm.goto(`${BASE}/dashboard/system`);
    check("settings persist", (await adm.inputValue("input[name=ai_daily_question_limit]")) === "75");
    await adm.fill("input[name=ai_daily_question_limit]", before || "60");
    await adm.click('button:has-text("حفظ")');
    await flash(adm);
    for (const p of ["/dashboard/ai", "/dashboard/audit", "/dashboard/users"]) {
      adm.errors.length = 0;
      r = await adm.goto(BASE + p, { waitUntil: "networkidle" });
      check(`admin page ${p}`, r.status() === 200 && !adm.errors.length, adm.errors[0] ?? "");
    }

    section("Clean-up");
    await adm.goto(`${BASE}/dashboard/articles/${created.article}`);
    await adm.locator('form button:has-text("حذف")').last().click();
    await adm.waitForURL(/\/dashboard\/articles(\?|$)/, { timeout: 20000 });
    await anon.goto(`${BASE}/articles`);
    check("article deleted", (await anon.getByText(artTitle).count()) === 0);
    created.article = null;

    await prof.goto(`${BASE}/dashboard/announcements`);
    await prof.locator("li", { hasText: annTitle }).locator('button[title="حذف"]').click();
    await flash(prof);
    check("announcement deleted", (await prof.getByText(annTitle).count()) === 0);
    created.announcement = null;

    await prof.goto(`${BASE}/dashboard/teaching/${course}`);
    await prof.locator("li", { hasText: matTitle }).locator('button[title="حذف"]').click();
    await flash(prof);
    check("material deleted", (await prof.locator("li", { hasText: matTitle }).count()) === 0);
    created.material = null;

    await lib.goto(`${BASE}/dashboard/library/${created.resource}`);
    await lib.locator('form button:has-text("حذف")').last().click();
    await lib.waitForURL(/\/dashboard\/library(\?|$)/, { timeout: 20000 });
    r = await stu.goto(`${BASE}/library/${created.resource}`);
    check("resource deleted", r.status() === 404);
    created.resource = null;

    for (const [name, page] of Object.entries({ anon, prof, lib, stu, adm })) {
      if (page.errors.length) console.log(`  console errors (${name}):`, page.errors.slice(0, 3));
    }
  } finally {
    const left = Object.entries(created).filter(([, v]) => v);
    if (left.length) console.log(`\n! test data left behind (remove it from the dashboard): ${left.map(([k, v]) => `${k}=${v}`).join(", ")}`);
    await browser.close();
    rmSync(dir, { recursive: true, force: true });
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error("\nFATAL", e);
  process.exit(2);
});
