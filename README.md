# Abdulrahman-Belhaj
مشاريعي

# المكتبة الرقمية الطبية والعلوم الصحية
### Digital Medical & Health Sciences Library
**Faculty of Health Sciences – Al-Ajeilat · University of Zawia – Libya**

منصة رقمية متكاملة لكلية العلوم الصحية – العجيلات: مكتبة طبية رقمية، ومناهج دراسية منظمة حسب القسم والبرنامج والسنة والفصل، ومركز للمعرفة الطبية، ومساعد ذكي يجيب من مصادر مكتبة الكلية أولاً مع ذكر المصدر ورقم الصفحة، ولوحات تحكم لكل من الطالب وعضو هيئة التدريس وأمين المكتبة ومدير النظام. الواجهة عربية أولاً (من اليمين إلى اليسار) مع دعم كامل للغة الإنجليزية.

A full-stack, Arabic-first (RTL) platform with English support: a digital medical library with a secure PDF reader and full-text search inside documents, the faculty's curricula, a peer-reviewed Medical Knowledge Hub, a retrieval-grounded AI study assistant, and role-based dashboards backed by PostgreSQL row-level security, approval workflows and an audit log.

---

## Contents

1. [Features](#features)
2. [Architecture](#architecture)
3. [Quick start (local development)](#quick-start-local-development)
4. [Configuration](#configuration)
5. [The AI assistant](#the-ai-assistant)
6. [Roles, permissions and workflows](#roles-permissions-and-workflows)
7. [Security model](#security-model)
8. [Testing](#testing)
9. [Deployment](#deployment)
10. [Operations: backups, re-indexing, health](#operations-backups-re-indexing-health)
11. [Known limitations](#known-limitations)
12. [Sample data](#sample-data)
13. [Scripts reference](#scripts-reference)

---

## Features

| Area | What it does |
| --- | --- |
| **Home** | Faculty and university identity, hero search, featured books, recent courses, departments, latest articles, announcements, the assistant, live statistics. |
| **Digital library** | Categories, filters (category, department, type, language, year, access), resource pages with cover, authors, publisher, ISBN/DOI, licence and copyright note, related courses, favorites. |
| **Access levels** | `public_download` (read + download), `read_online` (in-browser reader only), `staff_only`, `external` (publisher link) and `catalog_only` (metadata only). Enforced in the database, not just the UI. |
| **Reader** | PDF.js reader with page navigation, zoom, keyboard shortcuts, search inside the document with highlighted matches and a per-page results list. Files are streamed through the app; no reusable storage link ever reaches the browser. |
| **Search** | Arabic/English search across the catalogue, courses, articles and the **full text inside indexed PDF, Word and PowerPoint files**. Arabic normalization (hamza/alef forms, taa marbuta, diacritics, Arabic-Indic digits), light stemming, partial-match fallback, highlighted snippets. |
| **Curricula** | Departments → programs → years → semesters → courses → materials (lectures, slides, documents, references, exams, practice, syllabus), with weekly organisation and linked library references. |
| **Medical Knowledge Hub** | Articles (awareness, scientific, summaries, research, news, student work) written by any member and published only after editorial approval. |
| **AI assistant** | Explain, summarize, terminology (Arabic ↔ English), interactive quizzes, exam preparation, comparisons, teaching-material help for professors; answers grounded in library excerpts with source + page citations; document upload; conversation history. |
| **Dashboards** | Student, professor, librarian and admin views (see [Roles](#roles-permissions-and-workflows)). |
| **Administration** | Users and roles, invitations, account deactivation, content approval queues, departments/programs/courses/categories, settings, AI usage statistics, activity (audit) log, indexing status. |

The design uses a navy / medical-blue / turquoise palette, the Cairo and Inter variable fonts (self-hosted), and responsive layouts from phone to wide desktop.

## Architecture

- **Next.js 16** (App Router, React 19, TypeScript, Server Components and Server Actions), **Tailwind CSS 4**.
- **Supabase**: PostgreSQL 17 with **row-level security on every table**, Auth (email + password, invitations, password reset), private Storage buckets, **pgvector** for embeddings, Postgres full-text search with an Arabic-aware `normalize_ar` function.
- **Document pipeline**: browser → signed upload URL → private bucket → server validates the real file type from its bytes → text extraction (`unpdf`/PDF.js with Arabic visual-order repair, `mammoth` for Word, slide XML for PowerPoint) → page-aware chunks → full-text index (+ optional embeddings).
- **LLM**: Anthropic Claude (default `claude-opus-5-5`) or any OpenAI-compatible endpoint, called only from the server.

```
src/
  app/(site)/        public pages: home, library, books, curricula, departments, articles, search, about, auth, setup
  app/(app)/         signed-in area: assistant, reader, dashboard/*
  app/api/           chat (streaming), documents, upload signing, search suggestions, health
  components/        ui, site, library, reader, assistant, dashboard
  lib/               auth, env, i18n (ar/en), supabase clients, documents/, ai/, search/
supabase/
  migrations/        schema, RLS policies, triggers, search functions, storage buckets
  seed.sql           starter academic structure, categories, open-access titles
scripts/             seed demo users, promote an admin, re-index documents
tests/unit/          vitest unit tests
e2e/                 Playwright smoke test + a deterministic mock LLM server
```

## Quick start (local development)

Requirements: **Node.js 20+**, **Docker** (for local Supabase), the **Supabase CLI** (`npx supabase` works).

```bash
npm install

# 1. Start Supabase locally; applies supabase/migrations and supabase/seed.sql
npx supabase start

# 2. Configure the app
cp .env.example .env.local
#   NEXT_PUBLIC_SUPABASE_URL      = API URL from `npx supabase status`
#   NEXT_PUBLIC_SUPABASE_ANON_KEY = anon / publishable key
#   SUPABASE_SERVICE_ROLE_KEY     = service_role / secret key (server only)

# 3. Demo accounts (admin, librarian, professor, student @demo.local)
npm run seed:users            # password: DEMO_PASSWORD, or a local-only default printed by the script

# 4. Run
npm run dev                   # http://localhost:3000
```

If Supabase is not configured, every page shows a clear **setup screen** (`/setup`) listing what is missing instead of failing. The same screen, and the admin **System** page, show which integrations are active (database, storage, LLM, embeddings) without ever revealing a secret.

To reset the local database (re-run migrations and seed): `npx supabase db reset`, then `npm run seed:users` again.

## Configuration

All configuration is through environment variables (`.env.local` locally, the host's settings in production). **Secrets are read only on the server; never prefix a secret with `NEXT_PUBLIC_`.**

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | yes (prod) | Public URL, used for auth redirects (`/auth/callback`) and links. |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase API URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Anon / publishable key. Safe in the browser: every query is subject to RLS. |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | **Server only.** Signed URLs, indexing, invitations, audit logging, counters. |
| `LLM_PROVIDER` | no | `anthropic` (default), `openai-compatible` or `none`. |
| `ANTHROPIC_API_KEY` | for Claude | Claude API key. Without it the assistant runs in retrieval-only mode. |
| `LLM_MODEL` | no | Default `claude-opus-5-5`. Any Claude model id, or the model name of your OpenAI-compatible endpoint. |
| `LLM_EFFORT` | no | Claude effort: `low`, `medium` (default), `high`, `xhigh`, `max`. |
| `LLM_FALLBACKS` | no | Server-side refusal fallback for supported Claude models: on by default, `off` to disable. |
| `OPENAI_COMPATIBLE_BASE_URL` / `OPENAI_COMPATIBLE_API_KEY` | for that provider | OpenAI, Azure OpenAI, OpenRouter, a local Ollama/vLLM `/v1` endpoint… |
| `EMBEDDING_PROVIDER` | no | `none` (default), `voyage` or `openai`. Enables semantic (vector) retrieval. |
| `VOYAGE_API_KEY` / `OPENAI_API_KEY` | per provider | Embedding API keys. |
| `EMBEDDING_MODEL`, `OPENAI_EMBEDDINGS_BASE_URL` | no | Model / endpoint overrides. |
| `EMBEDDING_DIMENSIONS` | no | Must stay `1024` (matches the `vector(1024)` column). |
| `ALLOWED_EMAIL_DOMAINS` | no | Comma-separated domains allowed to self-register (e.g. `uoz.edu.ly`). Empty = any. |
| `MAX_UPLOAD_MB` | no | Max document size (default 100; the storage buckets also cap at 100 MB). Chat attachments are capped at 20 MB, images at 5 MB. |

Runtime settings that admins change from **Dashboard → System** (stored in `app_settings`): whether professors' course materials need librarian approval, and the daily question limit per user for the assistant.

## The AI assistant

**How an answer is produced**

1. The question (plus the selected mode, and the course or document in scope) is sent to `/api/ai/chat` with the user's session.
2. The server retrieves the most relevant excerpts from **approved** library resources, course materials the user may see, and files the user attached to the conversation, using full-text search (and vector search when embeddings are configured).
3. The excerpts are numbered and given to the model with a fixed system prompt. The answer streams back; the UI shows each citation as a chip linking to the exact page in the reader.
4. Citations to excerpts that were never provided are removed before the answer is stored. Each answer is marked as **grounded in the library** or **general knowledge**, and the UI says which.

**Safety rules (system prompt, `src/lib/ai/prompts.ts`)**: educational use only; a visible disclaimer that the assistant is not a substitute for professional medical diagnosis or treatment; no definitive diagnosis for a real person and no prescribing of medications or doses; never invent references, page numbers, DOIs or URLs; separate what comes from the library from general knowledge.

**Claude specifics**: streaming, prompt caching of the stable system prompt, `effort` from `LLM_EFFORT`, and **server-side refusal fallbacks** (`fallbacks: "default"` with the `server-side-fallback-2026-07-01` beta) enabled by default for supported models. If Claude declines a request, the API retries it on a fallback model. Set `LLM_FALLBACKS=off` to disable.

**Without credentials (safe development mode)**: when no LLM is configured the assistant does *not* pretend to answer. It shows a notice and returns the relevant library excerpts with their pages (retrieval-only mode). The `/setup` page and **Dashboard → AI usage / System** show the provider state. For a deterministic local run without any external model, use the mock server described under [Testing](#testing).

**Privacy and limits**: admins see usage statistics (questions, users, tokens, latency, errors, grounded share), not conversation content. A per-user daily limit protects the budget.

## Roles, permissions and workflows

| Role | Can |
| --- | --- |
| **Student** (default on registration) | Browse and search, read according to access level, download where allowed, favorites, recently viewed, the assistant, course materials of their courses, write articles for review, profile (academic year → "my courses"). |
| **Professor** | Everything a student can, plus: upload lectures/materials to *their own* courses, edit course descriptions, link library references, submit library resources for review, course announcements. |
| **Librarian** | Approve or reject resources, course materials and articles; manage the library catalogue and categories; feature resources. |
| **Admin** | Everything, plus users/roles/invitations/deactivation, departments/programs/courses, settings, AI usage, audit log, re-indexing. |

**Approval workflow**: content created by non-editors is forced to `draft` or `pending` by database triggers, whatever the client sends. Librarians and admins approve or reject with an optional note, which the author sees. Course materials from professors are published directly only if an admin turns off "require approval". Only approved content is visible to students and anonymous visitors.

**First administrator in production**: register normally, then run `npm run make-admin -- you@uoz.edu.ly` with the production environment, or set `role = 'admin'` for that row in `public.profiles` from the Supabase SQL editor. Further role changes are made from **Dashboard → Users**.

## Security model

- **RLS on every table**; helper functions (`is_admin`, `is_editor`, `is_staff`) are `SECURITY DEFINER` with a fixed `search_path`. The anon key alone cannot read drafts, pending content, other users' data, or private files.
- **Column guards** (triggers): only admins can change a profile's role, active flag or email; instructors cannot move a course to another department/year or reassign it; non-editors cannot publish, feature or approve.
- **Files**: library and course buckets are private. Files are streamed through `/api/documents/[id]/file` after an access check (`document_access`), downloads additionally require download permission, and downloads are counted and audited. Object paths are namespaced by uploader id and verified on registration.
- **Upload validation**: type decided by magic numbers (PDF, DOCX, PPTX; PNG/JPEG/WebP for images), name/content mismatch rejected, size limits, file names sanitized, SVG and other active formats refused.
- **Server Actions** re-check the role on the server, validate every field (lengths, enums, UUIDs, http(s)-only URLs), and map database errors to safe messages.
- **Audit log** of role changes, approvals, deletions, settings, invitations and downloads (`audit_logs`, admin-only).
- **Secrets** only in server environment variables; the service-role key and LLM keys never reach the browser (verified against the production client bundle).
- **Auth**: Supabase sessions in HTTP-only cookies, refreshed in `src/proxy.ts`; same-site-only redirect targets; deactivated users are banned at the auth level.

## Testing

```bash
npm run typecheck     # TypeScript
npm run lint          # ESLint (Next.js + React rules)
npm test              # vitest unit tests (tests/unit)
npm run build         # production build
npm run test:e2e      # browser smoke test against a running app
```

**Unit tests** (`tests/unit`, no services needed) cover upload validation and magic-number sniffing, page-aware chunking, PDF text reconstruction (Arabic visual-order repair, embedded English runs, presentation forms), Arabic search normalization, stemming and highlighting, quiz parsing and citation filtering, prompt construction and safety rules, upload permissions and path ownership, configuration defaults, and the server-action input readers.

**End-to-end smoke test** (`e2e/smoke.mjs`): signs in as each demo role and checks public pages, anonymous access control, role gating, the resource → approval → publish workflow with a real PDF and cover, the reader and full-text search inside the PDF, course materials and references, announcements, favorites and history, articles and editorial approval, the assistant (grounding, sources, citation filtering, quiz mode, disclaimer), admin role changes and the audit log, categories, settings. It deletes everything it created.

```bash
npm i -D playwright && npx playwright install chromium   # once
node e2e/mock-llm.mjs &                                  # deterministic stand-in for an LLM
LLM_PROVIDER=openai-compatible OPENAI_COMPATIBLE_BASE_URL=http://127.0.0.1:4010/v1 LLM_MODEL=mock-model npm run dev
npm run test:e2e                                         # E2E_BASE_URL to target another URL
```

Never run the e2e test against production: it signs in with the demo accounts and changes data while it runs.

## Deployment

### 1. Supabase (hosted)

1. Create a project at [supabase.com](https://supabase.com) (pick the region closest to Libya, e.g. Frankfurt).
2. Apply the schema: `npx supabase link --project-ref <ref>` then `npx supabase db push`. This creates the tables, policies, functions and storage buckets.
3. Optionally load the starter data: run `supabase/seed.sql` in the SQL editor (review it first, see [Sample data](#sample-data)).
4. **Authentication → URL configuration**: Site URL = your domain; Redirect URLs = `https://<your-domain>/auth/callback`.
5. **Authentication → SMTP**: configure a real mail sender (needed for invitations, confirmations and password resets). Enable email confirmation for production.
6. Copy the API URL, anon key and service-role key for the next step.

### 2. Next.js app (Vercel or any Node host)

- **Vercel**: import the repository, set the environment variables from [Configuration](#configuration) for *Production*, and deploy. Set `NEXT_PUBLIC_SITE_URL` to the final domain.
- **Self-hosted**: `npm ci && npm run build && npm start` behind a reverse proxy with HTTPS (Node 20+). Uploads go directly from the browser to Supabase Storage, so the app server does not need large request bodies.
- Indexing runs in the background after the response (`after()`). On serverless hosts with short time limits, very large documents can time out mid-indexing. They are then shown as *failed/processing*, and an admin can re-run them from **Dashboard → System**, or you can run `npm run index:pending` from a machine with the production environment.

### 3. After the first deploy

1. Register your account and promote it: `npm run make-admin -- <email>`.
2. Replace the sample departments/programs/courses with the official ones (**Dashboard → Structure**), invite staff (**Dashboard → Users**), assign professors to courses.
3. Upload the library collection with correct access levels and licence notes.
4. Add an LLM key (and optionally an embedding provider) when ready; the assistant switches from retrieval-only to full answers automatically.

## Operations: backups, re-indexing, health

- **Database backups**: Supabase Pro includes daily backups; enable **Point-in-Time Recovery** for production. Independent copies: `npx supabase db dump --linked -f backup.sql` (schema + data, add `--data-only` as needed) or `pg_dump` with the connection string, on a schedule, stored off-site.
- **Storage backups**: database backups do **not** include files. Periodically copy the `library`, `materials`, `covers` and `article-media` buckets (S3-compatible API or the Supabase CLI `storage` commands) to separate storage.
- **Re-indexing**: `npm run index:pending` (pending/failed/stuck), `-- --all` (everything), `-- --embed` (create vectors after enabling an embedding provider). The same is available from **Dashboard → System**.
- **Health check**: `GET /api/health` returns `{ ok, database, llm, embeddings }` (booleans only) for uptime monitoring.
- **Types**: after changing the schema, `npm run db:types` regenerates `src/lib/database.types.ts`.

## Known limitations

- **Scanned PDFs** (images without a text layer) cannot be searched or used by the assistant; they are marked *unsupported/no text*. Run OCR before uploading (e.g. `ocrmypdf -l ara+eng in.pdf out.pdf`).
- **Arabic PDF text**: many Arabic PDFs store glyphs in visual order. The extractor repairs ordering and presentation forms, which works for typical publisher and "print to PDF" files, but unusual encodings can still extract imperfectly.
- **Read-online protection is a deterrent, not DRM**: the reader hides download controls and never exposes a reusable link, but a determined user can still capture what their browser displays. Use `catalog_only` or `external` for titles whose licence forbids any online display.
- **Legacy formats** (`.doc`, `.ppt`) are not accepted; convert to PDF/DOCX/PPTX.
- The AI assistant can make mistakes. It is a study aid with visible disclaimers, not a clinical tool.

## Sample data

`supabase/seed.sql` contains a **sample** academic structure (departments, programs, courses), library categories, a few announcements and articles, and catalogue entries for **open-access** textbooks linked to their publishers, so the platform is usable on first run. It is not the faculty's official programme specification. Administrators should review and replace it, and librarians should verify every link and licence before going live. The demo accounts (`*@demo.local`) are for local evaluation only; `npm run seed:users` refuses to run against a non-local Supabase unless forced.

## Scripts reference

| Command | Description |
| --- | --- |
| `npm run dev` / `build` / `start` | Develop, build, serve. |
| `npm run typecheck` / `lint` / `test` / `test:e2e` | Quality checks (see [Testing](#testing)). |
| `npm run seed:users` | Create the four demo accounts (local only). |
| `npm run make-admin -- <email>` | Promote an existing account to admin. |
| `npm run index:pending [-- --all] [-- --embed]` | (Re)index documents / create missing embeddings. |
| `npm run db:types` | Regenerate database types from the local schema. |

---

Faculty of Health Sciences – Al-Ajeilat · University of Zawia – Libya
