-- =============================================================================
-- Digital Medical & Health Sciences Library
-- Faculty of Health Sciences – Al-Ajeilat | University of Zawia
--
-- Core schema: academic structure, digital library, course materials, documents
-- and RAG chunks, knowledge hub, announcements, AI assistant, audit logging.
-- Every table has Row Level Security enabled. Privileged operations that need
-- to bypass RLS (signed URLs, indexing) run on the server with the service role.
-- =============================================================================

create extension if not exists vector with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- -----------------------------------------------------------------------------
-- Enumerations
-- -----------------------------------------------------------------------------
create type public.user_role as enum ('student', 'professor', 'librarian', 'admin');
create type public.content_status as enum ('draft', 'pending', 'approved', 'rejected', 'archived');
create type public.resource_kind as enum (
  'book', 'reference', 'research_paper', 'graduation_project',
  'guideline', 'clinical_resource', 'journal', 'other'
);
-- public_download : signed-in users may read online and download
-- read_online     : signed-in users may read in the protected viewer only
-- staff_only      : professors, librarians and administrators only
-- external        : open-access resource hosted elsewhere (link only)
-- catalog_only    : metadata only (e.g. physical copy in the faculty library)
create type public.access_level as enum ('public_download', 'read_online', 'staff_only', 'external', 'catalog_only');
create type public.material_type as enum ('lecture', 'slides', 'document', 'reference', 'exam', 'practice', 'syllabus', 'other');
create type public.article_category as enum ('awareness', 'scientific', 'summary', 'research', 'news', 'student', 'announcement');
create type public.index_status as enum ('pending', 'processing', 'ready', 'failed', 'unsupported');

-- -----------------------------------------------------------------------------
-- Arabic-aware text processing
--   normalize_ar : lower-case, strip diacritics/tatweel, unify letter variants,
--                  convert Arabic-Indic digits.
--   ar_stem_word : light stemmer (prefix/suffix stripping) – applied identically
--                  to documents and queries, so matching stays consistent.
--   ar_tsvector  : the tsvector used by every search index in this schema.
-- -----------------------------------------------------------------------------
create or replace function public.normalize_ar(t text)
returns text language sql immutable parallel safe as $$
  select lower(
    translate(
      regexp_replace(coalesce(t, ''), '[\u064B-\u0652\u0640\u0670\u06D6-\u06ED]', '', 'g'),
      'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹',
      'اااايهوي01234567890123456789'
    )
  )
$$;

create or replace function public.ar_stem_word(w text)
returns text language plpgsql immutable parallel safe as $$
begin
  if w is null or w !~ '[\u0621-\u064A]' then
    return w;
  end if;
  -- prefixes (definite article and attached conjunctions/prepositions)
  if length(w) >= 6 and w ~ '^(وال|بال|كال|فال)' then
    w := substr(w, 4);
  elsif length(w) >= 5 and w ~ '^(ال|لل)' then
    w := substr(w, 3);
  elsif length(w) >= 5 and w ~ '^و' then
    w := substr(w, 2);
  end if;
  -- suffixes (input is already normalised: ة→ه, ى→ي)
  if length(w) >= 6 and w ~ '(يات|ين|ون|ات|ان|ها|يه|هم|كم|نا)$' then
    if w ~ 'يات$' then
      w := left(w, length(w) - 3);
    else
      w := left(w, length(w) - 2);
    end if;
  elsif length(w) >= 5 and w ~ '(ات|ان|ون|ين|ها|يه)$' then
    w := left(w, length(w) - 2);
  elsif length(w) >= 4 and w ~ '[هي]$' then
    w := left(w, length(w) - 1);
  end if;
  return w;
end
$$;

create or replace function public.ar_is_stopword(w text)
returns boolean language sql immutable parallel safe as $$
  select w = any (array[
    'في','من','على','الي','الى','عن','ما','هو','هي','هل','كيف','ماذا','لماذا','متي','اين','التي','الذي',
    'الذين','و','او','ثم','مع','هذا','هذه','ذلك','تلك','كان','كانت','يكون','بين','عند','كل','بعض','غير',
    'قد','لا','لم','لن','ان','انا','نحن','انت','هم','لي','له','لها','لهم','به','بها','فيه','فيها','منه',
    'منها','عليه','عليها','اي','حتي','اذا','لكن','بل','كما','ايضا','يا','الا','ذات','ذو','نفس','هناك',
    'اشرح','وضح','عرف','اذكر','ماهي','ماهو','عندما','حول','تم','يتم','قبل','بعد'
  ])
$$;

create or replace function public.ar_stem_text(t text)
returns text language sql immutable parallel safe as $$
  select coalesce(string_agg(public.ar_stem_word(x.w), ' ' order by x.ord), '')
  from regexp_split_to_table(public.normalize_ar(t), '[^0-9a-z\u0621-\u064A]+') with ordinality as x(w, ord)
  where x.w <> '' and not public.ar_is_stopword(x.w)
$$;

create or replace function public.ar_tsvector(t text)
returns tsvector language sql immutable parallel safe as $$
  select to_tsvector('english'::regconfig, public.ar_stem_text(t))
$$;

-- Builds a tsquery from free text. mode 'and' = all terms (search pages, last
-- term matched as prefix); mode 'or' = any term (RAG keyword retrieval).
create or replace function public.build_tsquery(q text, mode text default 'and')
returns tsquery language plpgsql immutable parallel safe as $$
declare
  words text[];
  parts text[] := '{}';
  w text;
  i int;
  n int;
begin
  if q is null or btrim(q) = '' then
    return null;
  end if;
  words := array(
    select public.ar_stem_word(x)
    from regexp_split_to_table(public.normalize_ar(q), '[^0-9a-z\u0621-\u064A]+') as x
    where x <> '' and length(x) >= 2 and not public.ar_is_stopword(x)
  );
  n := coalesce(array_length(words, 1), 0);
  if n = 0 then
    return null;
  end if;
  for i in 1..n loop
    w := words[i];
    if mode = 'and' and i = n and length(w) >= 3 then
      parts := parts || (quote_literal(w) || ':*');
    else
      parts := parts || quote_literal(w);
    end if;
  end loop;
  return to_tsquery('english'::regconfig, array_to_string(parts, case when mode = 'or' then ' | ' else ' & ' end));
end
$$;

-- -----------------------------------------------------------------------------
-- Utility trigger: updated_at
-- -----------------------------------------------------------------------------
-- View/download counters are bumped by SECURITY DEFINER functions on behalf of
-- any reader. They mark the transaction so the workflow, updated_at and audit
-- triggers leave such counter-only updates alone.
create or replace function public.is_counter_update()
returns boolean language sql stable as $$
  select coalesce(current_setting('app.counter_update', true), '') = 'on'
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  if public.is_counter_update() then
    return new;
  end if;
  new.updated_at := now();
  return new;
end
$$;

-- -----------------------------------------------------------------------------
-- Academic structure
-- -----------------------------------------------------------------------------
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name_ar text not null,
  name_en text not null,
  description_ar text,
  description_en text,
  icon text not null default 'stethoscope',
  color text not null default '#1E6FD9',
  head_name text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text not null default '',
  academic_title text,
  role public.user_role not null default 'student',
  department_id uuid references public.departments (id) on delete set null,
  academic_year smallint check (academic_year between 1 and 6),
  student_number text,
  bio text,
  avatar_url text,
  locale text not null default 'ar' check (locale in ('ar', 'en')),
  is_active boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role);
create index profiles_department_idx on public.profiles (department_id);

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name_ar text not null,
  name_en text not null,
  degree text not null default 'bachelor' check (degree in ('diploma', 'bachelor', 'master', 'doctorate')),
  duration_years smallint not null default 4 check (duration_years between 1 and 7),
  description_ar text,
  description_en text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index programs_department_idx on public.programs (department_id);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments (id) on delete cascade,
  program_id uuid references public.programs (id) on delete set null,
  code text not null unique,
  name_ar text not null,
  name_en text not null,
  description_ar text,
  description_en text,
  academic_year smallint not null check (academic_year between 1 and 6),
  semester smallint not null check (semester in (1, 2, 3)),
  credit_hours smallint check (credit_hours between 0 and 12),
  instructor_id uuid references public.profiles (id) on delete set null,
  instructor_name text,
  is_active boolean not null default true,
  search_vector tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index courses_department_idx on public.courses (department_id);
create index courses_program_idx on public.courses (program_id);
create index courses_year_sem_idx on public.courses (academic_year, semester);
create index courses_instructor_idx on public.courses (instructor_id);
create index courses_search_idx on public.courses using gin (search_vector);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name_ar text not null,
  name_en text not null,
  description_ar text,
  icon text not null default 'book-open',
  color text not null default '#0B4F8A',
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- AI conversations (declared before documents: chat uploads belong to one)
-- -----------------------------------------------------------------------------
create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null default '',
  mode text not null default 'explain',
  course_id uuid references public.courses (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ai_conversations_user_idx on public.ai_conversations (user_id, updated_at desc);

-- -----------------------------------------------------------------------------
-- Documents (uploaded files) and their text chunks for full-text search + RAG
-- -----------------------------------------------------------------------------
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  bucket text not null check (bucket in ('library', 'materials', 'chat-uploads')),
  storage_path text not null,
  file_name text not null,
  mime_type text not null,
  file_ext text not null,
  size_bytes bigint not null check (size_bytes > 0),
  sha256 text,
  page_count int,
  scope text not null default 'library' check (scope in ('library', 'course', 'chat')),
  owner_id uuid references public.profiles (id) on delete set null,
  conversation_id uuid references public.ai_conversations (id) on delete cascade,
  index_status public.index_status not null default 'pending',
  index_error text,
  chunk_count int not null default 0,
  embedded boolean not null default false,
  indexed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (bucket, storage_path)
);
create index documents_owner_idx on public.documents (owner_id);
create index documents_conversation_idx on public.documents (conversation_id);
create index documents_status_idx on public.documents (index_status);

create table public.document_chunks (
  id bigint generated always as identity primary key,
  document_id uuid not null references public.documents (id) on delete cascade,
  chunk_index int not null,
  page_number int,
  content text not null,
  fts tsvector generated always as (public.ar_tsvector(content)) stored,
  embedding extensions.vector(1024),
  created_at timestamptz not null default now(),
  unique (document_id, chunk_index)
);
create index document_chunks_doc_page_idx on public.document_chunks (document_id, page_number);
create index document_chunks_fts_idx on public.document_chunks using gin (fts);
create index document_chunks_embedding_idx on public.document_chunks
  using hnsw (embedding extensions.vector_cosine_ops);

-- -----------------------------------------------------------------------------
-- Digital library resources (books, references, papers, projects, guidelines)
-- -----------------------------------------------------------------------------
create table public.resources (
  id uuid primary key default gen_random_uuid(),
  kind public.resource_kind not null default 'book',
  title text not null check (length(btrim(title)) > 0),
  title_en text,
  subtitle text,
  authors text[] not null default '{}',
  category_id uuid references public.categories (id) on delete set null,
  department_id uuid references public.departments (id) on delete set null,
  publication_year smallint check (publication_year between 1500 and 2100),
  publisher text,
  edition text,
  isbn text,
  doi text,
  language text not null default 'ar' check (language in ('ar', 'en', 'fr', 'multi', 'other')),
  page_count int,
  description text,
  keywords text[] not null default '{}',
  cover_path text,
  document_id uuid references public.documents (id) on delete set null,
  external_url text check (external_url is null or external_url ~ '^https?://'),
  access_level public.access_level not null default 'read_online',
  license text,
  copyright_holder text,
  copyright_notes text,
  status public.content_status not null default 'pending',
  is_featured boolean not null default false,
  submitted_by uuid references public.profiles (id) on delete set null,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  view_count int not null default 0,
  download_count int not null default 0,
  search_vector tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index resources_status_idx on public.resources (status, created_at desc);
create index resources_kind_idx on public.resources (kind);
create index resources_category_idx on public.resources (category_id);
create index resources_department_idx on public.resources (department_id);
create index resources_document_idx on public.resources (document_id);
create index resources_search_idx on public.resources using gin (search_vector);
create index resources_title_trgm_idx on public.resources using gin (public.normalize_ar(title) extensions.gin_trgm_ops);

create table public.course_references (
  course_id uuid not null references public.courses (id) on delete cascade,
  resource_id uuid not null references public.resources (id) on delete cascade,
  is_required boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (course_id, resource_id)
);

-- -----------------------------------------------------------------------------
-- Course materials (lectures, slides, documents, exams, practice questions)
-- -----------------------------------------------------------------------------
create table public.materials (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null check (length(btrim(title)) > 0),
  description text,
  material_type public.material_type not null default 'lecture',
  week_number smallint check (week_number between 1 and 30),
  sort_order int not null default 0,
  document_id uuid references public.documents (id) on delete set null,
  external_url text check (external_url is null or external_url ~ '^https?://'),
  allow_download boolean not null default true,
  visibility text not null default 'students' check (visibility in ('students', 'staff')),
  status public.content_status not null default 'pending',
  uploaded_by uuid references public.profiles (id) on delete set null,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  view_count int not null default 0,
  download_count int not null default 0,
  search_vector tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index materials_course_idx on public.materials (course_id, material_type, week_number);
create index materials_status_idx on public.materials (status, created_at desc);
create index materials_document_idx on public.materials (document_id);
create index materials_search_idx on public.materials using gin (search_vector);

-- -----------------------------------------------------------------------------
-- Personal lists
-- -----------------------------------------------------------------------------
create table public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  item_type text not null check (item_type in ('resource', 'material', 'course', 'article')),
  item_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, item_type, item_id)
);

create table public.recent_views (
  user_id uuid not null references public.profiles (id) on delete cascade,
  item_type text not null check (item_type in ('resource', 'material', 'course', 'article')),
  item_id uuid not null,
  viewed_at timestamptz not null default now(),
  primary key (user_id, item_type, item_id)
);
create index recent_views_user_idx on public.recent_views (user_id, viewed_at desc);

-- -----------------------------------------------------------------------------
-- Medical Knowledge Hub (articles with editorial workflow)
-- -----------------------------------------------------------------------------
create table public.articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  title text not null check (length(btrim(title)) > 0),
  excerpt text,
  body text not null default '',
  category public.article_category not null default 'awareness',
  tags text[] not null default '{}',
  references_text text,
  cover_path text,
  language text not null default 'ar' check (language in ('ar', 'en')),
  author_id uuid references public.profiles (id) on delete set null,
  author_display text,
  status public.content_status not null default 'draft',
  submitted_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  published_at timestamptz,
  view_count int not null default 0,
  search_vector tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index articles_status_idx on public.articles (status, published_at desc);
create index articles_author_idx on public.articles (author_id);
create index articles_search_idx on public.articles using gin (search_vector);

-- -----------------------------------------------------------------------------
-- Announcements & academic news
-- -----------------------------------------------------------------------------
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) > 0),
  body text not null default '',
  audience text not null default 'all' check (audience in ('all', 'students', 'staff')),
  department_id uuid references public.departments (id) on delete cascade,
  course_id uuid references public.courses (id) on delete cascade,
  is_pinned boolean not null default false,
  author_id uuid references public.profiles (id) on delete set null,
  author_display text,
  published_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index announcements_published_idx on public.announcements (published_at desc);
create index announcements_course_idx on public.announcements (course_id);

-- -----------------------------------------------------------------------------
-- AI messages
-- -----------------------------------------------------------------------------
create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null default '',
  sources jsonb not null default '[]'::jsonb,
  grounded boolean,
  provider text,
  model text,
  input_tokens int,
  output_tokens int,
  latency_ms int,
  error text,
  created_at timestamptz not null default now()
);
create index ai_messages_conversation_idx on public.ai_messages (conversation_id, created_at);
create index ai_messages_created_idx on public.ai_messages (created_at desc);

-- -----------------------------------------------------------------------------
-- Settings & audit log
-- -----------------------------------------------------------------------------
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  description text,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text,
  entity_id text,
  summary text,
  metadata jsonb not null default '{}'::jsonb,
  ip text,
  user_agent text,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);

-- =============================================================================
-- Role helpers (SECURITY DEFINER so they can read profiles under RLS)
-- =============================================================================
create or replace function public.auth_role()
returns public.user_role language sql stable security definer set search_path = public as $$
  select p.role from public.profiles p where p.id = auth.uid() and p.is_active
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.auth_role() in ('professor', 'librarian', 'admin'), false)
$$;

create or replace function public.is_editor()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.auth_role() in ('librarian', 'admin'), false)
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.auth_role() = 'admin', false)
$$;

create or replace function public.setting_bool(p_key text, p_default boolean)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (value #>> '{}')::boolean from public.app_settings where key = p_key), p_default)
$$;

-- =============================================================================
-- Triggers: new users, protected fields, workflow status, search vectors, audit
-- =============================================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, email, full_name, academic_year, student_number, department_id, locale)
  values (
    new.id,
    new.email,
    left(coalesce(meta ->> 'full_name', ''), 160),
    case when (meta ->> 'academic_year') ~ '^[1-6]$' then (meta ->> 'academic_year')::smallint end,
    nullif(left(coalesce(meta ->> 'student_number', ''), 40), ''),
    (select d.id from public.departments d where d.id::text = meta ->> 'department_id'),
    case when meta ->> 'locale' = 'en' then 'en' else 'ar' end
  )
  on conflict (id) do nothing;
  return new;
end
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only administrators may change role / activation. The service role (no JWT,
-- auth.uid() is null) is allowed so that seeding and CLI scripts work.
create or replace function public.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role or new.is_active is distinct from old.is_active
       or new.email is distinct from old.email then
      raise exception 'Only administrators can change role, status or email' using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;

-- Professors assigned to a course may edit its descriptive fields only.
create or replace function public.protect_course_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.code is distinct from old.code
       or new.department_id is distinct from old.department_id
       or new.program_id is distinct from old.program_id
       or new.academic_year is distinct from old.academic_year
       or new.semester is distinct from old.semester
       or new.instructor_id is distinct from old.instructor_id
       or new.is_active is distinct from old.is_active then
      raise exception 'Only administrators can change course structure fields' using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;

-- Resources: non-editors always submit for review and cannot self-approve.
create or replace function public.enforce_resource_workflow()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and public.is_counter_update() then
    return new;
  end if;
  if auth.uid() is null then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.submitted_by := coalesce(new.submitted_by, auth.uid());
  end if;
  if public.is_editor() then
    if new.status in ('approved', 'rejected') and (tg_op = 'INSERT' or old.status is distinct from new.status) then
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    end if;
    return new;
  end if;
  -- non-editor
  if tg_op = 'INSERT' then
    new.submitted_by := auth.uid();
  else
    new.submitted_by := old.submitted_by;
    new.view_count := old.view_count;
    new.download_count := old.download_count;
  end if;
  new.status := case when new.status = 'draft' then 'draft'::public.content_status else 'pending'::public.content_status end;
  new.is_featured := false;
  new.reviewed_by := null;
  new.reviewed_at := null;
  return new;
end
$$;

-- Materials: editors publish directly; course instructors publish directly when
-- the 'require_professor_approval' setting is off; everyone else goes to review.
create or replace function public.enforce_material_workflow()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_is_instructor boolean;
begin
  if tg_op = 'UPDATE' and public.is_counter_update() then
    return new;
  end if;
  if auth.uid() is null then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.uploaded_by := auth.uid();
  else
    new.uploaded_by := old.uploaded_by;
  end if;
  if public.is_editor() then
    if new.status in ('approved', 'rejected') and (tg_op = 'INSERT' or old.status is distinct from new.status) then
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    end if;
    return new;
  end if;
  select exists (select 1 from public.courses c where c.id = new.course_id and c.instructor_id = auth.uid())
    into v_is_instructor;
  if v_is_instructor and not public.setting_bool('require_professor_approval', true) then
    if new.status not in ('draft', 'archived') then
      new.status := 'approved';
    end if;
  elsif tg_op = 'UPDATE' and old.status = 'approved' and new.status = 'archived' then
    null; -- owners may archive their own approved material
  else
    new.status := case when new.status = 'draft' then 'draft'::public.content_status else 'pending'::public.content_status end;
    new.reviewed_by := null;
    new.reviewed_at := null;
  end if;
  return new;
end
$$;

-- Articles: authors draft/submit, editors publish.
create or replace function public.enforce_article_workflow()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and public.is_counter_update() then
    return new;
  end if;
  if auth.uid() is null then
    if new.status = 'approved' and new.published_at is null then
      new.published_at := now();
    end if;
    return new;
  end if;
  if public.is_editor() then
    if new.status = 'approved' and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
      new.published_at := coalesce(new.published_at, now());
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    elsif new.status = 'rejected' and (tg_op = 'INSERT' or old.status is distinct from 'rejected') then
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    end if;
    if tg_op = 'INSERT' then
      new.author_id := coalesce(new.author_id, auth.uid());
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.author_id := auth.uid();
  else
    new.author_id := old.author_id;
    new.view_count := old.view_count;
  end if;
  new.status := case when new.status = 'pending' then 'pending'::public.content_status else 'draft'::public.content_status end;
  if new.status = 'pending' and (tg_op = 'INSERT' or old.status is distinct from 'pending') then
    new.submitted_at := now();
  end if;
  new.published_at := null;
  new.reviewed_by := null;
  new.reviewed_at := null;
  return new;
end
$$;

create or replace function public.resources_search_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_cat text;
  v_dep text;
begin
  select concat_ws(' ', c.name_ar, c.name_en) into v_cat from public.categories c where c.id = new.category_id;
  select concat_ws(' ', d.name_ar, d.name_en) into v_dep from public.departments d where d.id = new.department_id;
  new.search_vector :=
    setweight(public.ar_tsvector(concat_ws(' ', new.title, new.title_en, new.subtitle)), 'A') ||
    setweight(public.ar_tsvector(concat_ws(' ', array_to_string(new.authors, ' '), array_to_string(new.keywords, ' '))), 'B') ||
    setweight(public.ar_tsvector(concat_ws(' ', v_cat, v_dep, new.publisher, new.isbn, new.doi)), 'C') ||
    setweight(public.ar_tsvector(new.description), 'D');
  return new;
end
$$;

create or replace function public.courses_search_update()
returns trigger language plpgsql as $$
begin
  new.search_vector :=
    setweight(public.ar_tsvector(concat_ws(' ', new.code, new.name_ar, new.name_en)), 'A') ||
    setweight(public.ar_tsvector(new.instructor_name), 'B') ||
    setweight(public.ar_tsvector(concat_ws(' ', new.description_ar, new.description_en)), 'D');
  return new;
end
$$;

create or replace function public.materials_search_update()
returns trigger language plpgsql as $$
begin
  new.search_vector :=
    setweight(public.ar_tsvector(new.title), 'A') ||
    setweight(public.ar_tsvector(new.description), 'C');
  return new;
end
$$;

create or replace function public.articles_search_update()
returns trigger language plpgsql as $$
begin
  new.search_vector :=
    setweight(public.ar_tsvector(new.title), 'A') ||
    setweight(public.ar_tsvector(concat_ws(' ', new.excerpt, array_to_string(new.tags, ' '))), 'B') ||
    setweight(public.ar_tsvector(new.body), 'D');
  return new;
end
$$;

-- Generic audit trigger. Records who changed what; counters and search vectors
-- are ignored so that view tracking does not flood the log.
create or replace function public.audit_row_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_changed text[];
  v_meta jsonb := '{}'::jsonb;
  k text;
begin
  if tg_op = 'UPDATE' and public.is_counter_update() then
    return null;
  end if;
  if tg_op = 'UPDATE' then
    select array_agg(key order by key) into v_changed
    from jsonb_each(v_new)
    where key not in ('updated_at', 'search_vector', 'view_count', 'download_count', 'last_seen_at', 'fts')
      and (v_old -> key) is distinct from value;
    if v_changed is null then
      return new;
    end if;
    v_meta := jsonb_build_object('changed', to_jsonb(v_changed));
    foreach k in array array['status', 'role', 'is_active', 'access_level', 'is_featured', 'visibility', 'allow_download', 'instructor_id'] loop
      if k = any (v_changed) then
        v_meta := v_meta || jsonb_build_object(k, jsonb_build_object('from', v_old -> k, 'to', v_new -> k));
      end if;
    end loop;
  end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, summary, metadata)
  values (
    auth.uid(),
    tg_table_name || '.' || lower(tg_op),
    tg_table_name,
    v_row ->> 'id',
    left(coalesce(v_row ->> 'title', v_row ->> 'name_ar', v_row ->> 'full_name', v_row ->> 'code', v_row ->> 'key'), 200),
    v_meta
  );
  return coalesce(new, old);
end
$$;

-- updated_at
create trigger departments_updated before update on public.departments for each row execute function public.set_updated_at();
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger programs_updated before update on public.programs for each row execute function public.set_updated_at();
create trigger courses_updated before update on public.courses for each row execute function public.set_updated_at();
create trigger categories_updated before update on public.categories for each row execute function public.set_updated_at();
create trigger resources_updated before update on public.resources for each row execute function public.set_updated_at();
create trigger materials_updated before update on public.materials for each row execute function public.set_updated_at();
create trigger articles_updated before update on public.articles for each row execute function public.set_updated_at();
create trigger announcements_updated before update on public.announcements for each row execute function public.set_updated_at();
create trigger ai_conversations_updated before update on public.ai_conversations for each row execute function public.set_updated_at();

-- protection / workflow (names prefixed so they run before search triggers)
create trigger a_profiles_protect before update on public.profiles for each row execute function public.protect_profile_fields();
create trigger a_courses_protect before update on public.courses for each row execute function public.protect_course_fields();
create trigger a_resources_workflow before insert or update on public.resources for each row execute function public.enforce_resource_workflow();
create trigger a_materials_workflow before insert or update on public.materials for each row execute function public.enforce_material_workflow();
create trigger a_articles_workflow before insert or update on public.articles for each row execute function public.enforce_article_workflow();

-- search vectors
create trigger b_resources_search before insert or update on public.resources for each row execute function public.resources_search_update();
create trigger b_courses_search before insert or update on public.courses for each row execute function public.courses_search_update();
create trigger b_materials_search before insert or update on public.materials for each row execute function public.materials_search_update();
create trigger b_articles_search before insert or update on public.articles for each row execute function public.articles_search_update();

-- audit
create trigger z_audit_departments after insert or update or delete on public.departments for each row execute function public.audit_row_change();
create trigger z_audit_programs after insert or update or delete on public.programs for each row execute function public.audit_row_change();
create trigger z_audit_courses after insert or update or delete on public.courses for each row execute function public.audit_row_change();
create trigger z_audit_categories after insert or update or delete on public.categories for each row execute function public.audit_row_change();
create trigger z_audit_resources after insert or update or delete on public.resources for each row execute function public.audit_row_change();
create trigger z_audit_materials after insert or update or delete on public.materials for each row execute function public.audit_row_change();
create trigger z_audit_articles after insert or update or delete on public.articles for each row execute function public.audit_row_change();
create trigger z_audit_announcements after insert or update or delete on public.announcements for each row execute function public.audit_row_change();
create trigger z_audit_app_settings after insert or update or delete on public.app_settings for each row execute function public.audit_row_change();
create trigger z_audit_profiles after update of role, is_active on public.profiles for each row execute function public.audit_row_change();

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.programs enable row level security;
alter table public.courses enable row level security;
alter table public.categories enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.documents enable row level security;
alter table public.document_chunks enable row level security;
alter table public.resources enable row level security;
alter table public.course_references enable row level security;
alter table public.materials enable row level security;
alter table public.favorites enable row level security;
alter table public.recent_views enable row level security;
alter table public.articles enable row level security;
alter table public.announcements enable row level security;
alter table public.ai_messages enable row level security;
alter table public.app_settings enable row level security;
alter table public.audit_logs enable row level security;

-- Reference data: readable by everyone, managed by administrators / librarians
create policy "departments readable" on public.departments for select using (true);
create policy "departments admin write" on public.departments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "programs readable" on public.programs for select using (true);
create policy "programs admin write" on public.programs for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "categories readable" on public.categories for select using (true);
create policy "categories editor write" on public.categories for all to authenticated
  using (public.is_editor()) with check (public.is_editor());

create policy "courses readable" on public.courses for select
  using (is_active or public.is_staff());
create policy "courses admin insert" on public.courses for insert to authenticated
  with check (public.is_admin());
create policy "courses admin or instructor update" on public.courses for update to authenticated
  using (public.is_admin() or instructor_id = auth.uid())
  with check (public.is_admin() or instructor_id = auth.uid());
create policy "courses admin delete" on public.courses for delete to authenticated
  using (public.is_admin());

-- Profiles: own row, administrators everything. Public display data is exposed
-- through the public_profiles view below.
create policy "profiles self read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy "profiles self update" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Resources: approved metadata is public; staff may submit; editors manage.
create policy "resources read" on public.resources for select
  using (
    status = 'approved'
    or public.is_editor()
    or (auth.uid() is not null and submitted_by = auth.uid())
  );
create policy "resources staff insert" on public.resources for insert to authenticated
  with check (public.is_staff());
create policy "resources update" on public.resources for update to authenticated
  using (public.is_editor() or (submitted_by = auth.uid() and status in ('draft', 'pending', 'rejected')))
  with check (public.is_editor() or submitted_by = auth.uid());
create policy "resources editor delete" on public.resources for delete to authenticated
  using (public.is_editor() or (submitted_by = auth.uid() and status in ('draft', 'pending', 'rejected')));

create policy "course references read" on public.course_references for select using (true);
create policy "course references manage" on public.course_references for all to authenticated
  using (public.is_editor() or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = auth.uid()))
  with check (public.is_editor() or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = auth.uid()));

-- Materials: signed-in users see approved material; staff-only items are hidden
-- from students. Uploaders, course instructors and editors see their own queue.
create policy "materials read" on public.materials for select to authenticated
  using (
    (status = 'approved' and (visibility = 'students' or public.is_staff()))
    or public.is_editor()
    or uploaded_by = auth.uid()
    or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = auth.uid())
  );
create policy "materials staff insert" on public.materials for insert to authenticated
  with check (public.is_staff());
create policy "materials update" on public.materials for update to authenticated
  using (
    public.is_editor() or uploaded_by = auth.uid()
    or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = auth.uid())
  )
  with check (
    public.is_editor() or uploaded_by = auth.uid()
    or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = auth.uid())
  );
create policy "materials delete" on public.materials for delete to authenticated
  using (
    public.is_editor() or uploaded_by = auth.uid()
    or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = auth.uid())
  );

-- Documents: metadata visible to owners and editors; files themselves are only
-- ever served through short-lived signed URLs issued by the server.
create policy "documents owner read" on public.documents for select to authenticated
  using (owner_id = auth.uid() or public.is_editor());
create policy "documents insert" on public.documents for insert to authenticated
  with check (owner_id = auth.uid() and (public.is_staff() or scope = 'chat'));
create policy "documents delete" on public.documents for delete to authenticated
  using (owner_id = auth.uid() or public.is_editor());
create policy "chunks editor read" on public.document_chunks for select to authenticated
  using (public.is_editor());

-- Personal lists
create policy "favorites own" on public.favorites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "recent views own" on public.recent_views for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Articles
create policy "articles read" on public.articles for select
  using (status = 'approved' or public.is_editor() or (auth.uid() is not null and author_id = auth.uid()));
create policy "articles insert" on public.articles for insert to authenticated
  with check (auth.uid() is not null);
create policy "articles update" on public.articles for update to authenticated
  using (public.is_editor() or (author_id = auth.uid() and status in ('draft', 'pending', 'rejected')))
  with check (public.is_editor() or author_id = auth.uid());
create policy "articles delete" on public.articles for delete to authenticated
  using (public.is_editor() or (author_id = auth.uid() and status in ('draft', 'rejected')));

-- Announcements
create policy "announcements read" on public.announcements for select
  using (
    (published_at <= now() and (expires_at is null or expires_at > now())
      and (audience = 'all'
        or (audience = 'students' and auth.uid() is not null)
        or (audience = 'staff' and public.is_staff())))
    or author_id = auth.uid()
    or public.is_admin()
  );
create policy "announcements staff insert" on public.announcements for insert to authenticated
  with check (public.is_staff() and author_id = auth.uid());
create policy "announcements author update" on public.announcements for update to authenticated
  using (author_id = auth.uid() or public.is_admin())
  with check (author_id = auth.uid() or public.is_admin());
create policy "announcements author delete" on public.announcements for delete to authenticated
  using (author_id = auth.uid() or public.is_admin());

-- AI: users own their conversations; administrators review usage through the
-- ai_usage_* functions (metadata only, no message content).
create policy "ai conversations own" on public.ai_conversations for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "ai messages own read" on public.ai_messages for select to authenticated
  using (user_id = auth.uid());

-- Settings & audit
create policy "settings readable" on public.app_settings for select to authenticated using (true);
create policy "settings admin write" on public.app_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "audit admin read" on public.audit_logs for select to authenticated
  using (public.is_admin());

-- Public display data for authors / instructors
create view public.public_profiles
with (security_invoker = false) as
  select p.id, p.full_name, p.academic_title, p.role, p.avatar_url, p.department_id
  from public.profiles p
  where p.is_active;
grant select on public.public_profiles to anon, authenticated;

-- =============================================================================
-- Access control for documents (single source of truth used by the viewer,
-- download route, full-text search and the AI retrieval pipeline)
-- =============================================================================
create or replace function public.readable_documents(p_approved_only boolean default false)
returns table (
  document_id uuid,
  source_type text,
  source_id uuid,
  source_title text,
  course_id uuid,
  department_id uuid
)
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() as uid, public.auth_role() as role)
  select r.document_id, 'resource'::text, r.id, r.title, null::uuid, r.department_id
  from public.resources r, me
  where r.document_id is not null
    and me.uid is not null and me.role is not null
    and (
      (r.status = 'approved' and r.access_level in ('public_download', 'read_online'))
      or (r.status = 'approved' and r.access_level = 'staff_only' and me.role in ('professor', 'librarian', 'admin'))
      or (not p_approved_only and (me.role in ('librarian', 'admin') or r.submitted_by = me.uid))
    )
  union all
  select m.document_id, 'material'::text, m.id, m.title, m.course_id, c.department_id
  from public.materials m
  join public.courses c on c.id = m.course_id, me
  where m.document_id is not null
    and me.uid is not null and me.role is not null
    and (
      (m.status = 'approved' and (m.visibility = 'students' or me.role in ('professor', 'librarian', 'admin')))
      or (not p_approved_only and (me.role in ('librarian', 'admin') or m.uploaded_by = me.uid or c.instructor_id = me.uid))
    )
  union all
  select d.id, 'chat'::text, d.conversation_id, d.file_name, null::uuid, null::uuid
  from public.documents d, me
  where d.scope = 'chat' and me.uid is not null and d.owner_id = me.uid
$$;

create or replace function public.document_access(p_document_id uuid)
returns table (
  can_read boolean,
  can_download boolean,
  source_type text,
  source_id uuid,
  title text,
  bucket text,
  storage_path text,
  file_name text,
  mime_type text,
  page_count int,
  index_status public.index_status
)
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() as uid, public.auth_role() as role),
  rd as (
    select * from public.readable_documents(false) x where x.document_id = p_document_id limit 1
  )
  select
    true,
    case rd.source_type
      when 'resource' then exists (
        select 1 from public.resources r, me
        where r.id = rd.source_id
          and (r.access_level = 'public_download'
            or (r.access_level = 'staff_only' and me.role in ('professor', 'librarian', 'admin'))
            or me.role in ('librarian', 'admin')
            or r.submitted_by = me.uid))
      when 'material' then exists (
        select 1 from public.materials m, me
        where m.id = rd.source_id
          and (m.allow_download or me.role in ('professor', 'librarian', 'admin')))
      else true
    end,
    rd.source_type, rd.source_id, rd.source_title,
    d.bucket, d.storage_path, d.file_name, d.mime_type, d.page_count, d.index_status
  from rd
  join public.documents d on d.id = rd.document_id
$$;

-- =============================================================================
-- Search
-- =============================================================================
create or replace function public.search_resources(
  q text default null,
  p_kind public.resource_kind default null,
  p_category uuid default null,
  p_department uuid default null,
  p_language text default null,
  p_year_from int default null,
  p_year_to int default null,
  p_has_file boolean default null,
  p_sort text default 'relevance',
  p_limit int default 24,
  p_offset int default 0,
  p_match text default 'and'
)
returns table (
  id uuid,
  kind public.resource_kind,
  title text,
  title_en text,
  authors text[],
  publication_year smallint,
  cover_path text,
  category_id uuid,
  department_id uuid,
  access_level public.access_level,
  language text,
  description text,
  is_featured boolean,
  has_file boolean,
  external_url text,
  view_count int,
  created_at timestamptz,
  score real,
  total_count bigint
)
language sql stable set search_path = public, extensions as $$
  with params as (
    select public.build_tsquery(q, p_match) as tsq,
           nullif(btrim(public.normalize_ar(q)), '') as nq
  ),
  matched as (
    select r.*,
      (case when p.tsq is null then 0 else ts_rank_cd(r.search_vector, p.tsq, 32) end
        + case when p.nq is not null and public.normalize_ar(r.title) like '%' || p.nq || '%' then 1 else 0 end
        + case when p.nq is not null and lower(coalesce(r.title_en, '')) like '%' || p.nq || '%' then 0.8 else 0 end
      )::real as score
    from public.resources r, params p
    where r.status = 'approved'
      and (
        p.nq is null
        or (p.tsq is not null and r.search_vector @@ p.tsq)
        or public.normalize_ar(r.title) like '%' || p.nq || '%'
        or lower(coalesce(r.title_en, '')) like '%' || p.nq || '%'
        or exists (select 1 from unnest(r.authors) a where public.normalize_ar(a) like '%' || p.nq || '%')
        or (length(p.nq) >= 4 and similarity(public.normalize_ar(r.title), p.nq) > 0.35)
      )
      and (p_kind is null or r.kind = p_kind)
      and (p_category is null or r.category_id = p_category)
      and (p_department is null or r.department_id = p_department)
      and (p_language is null or r.language = p_language)
      and (p_year_from is null or r.publication_year >= p_year_from)
      and (p_year_to is null or r.publication_year <= p_year_to)
      and (p_has_file is null or (r.document_id is not null) = p_has_file)
  )
  select m.id, m.kind, m.title, m.title_en, m.authors, m.publication_year, m.cover_path, m.category_id,
         m.department_id, m.access_level, m.language, m.description, m.is_featured,
         m.document_id is not null, m.external_url, m.view_count, m.created_at, m.score,
         count(*) over ()
  from matched m
  order by
    case when p_sort = 'relevance' then m.score end desc nulls last,
    case when p_sort = 'newest' then m.created_at end desc nulls last,
    case when p_sort = 'year' then m.publication_year end desc nulls last,
    case when p_sort = 'popular' then m.view_count end desc nulls last,
    case when p_sort = 'title' then m.title end asc nulls last,
    m.is_featured desc,
    m.created_at desc
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
$$;

create or replace function public.search_courses(
  q text default null,
  p_department uuid default null,
  p_program uuid default null,
  p_year int default null,
  p_semester int default null,
  p_limit int default 50,
  p_offset int default 0
)
returns table (
  id uuid,
  code text,
  name_ar text,
  name_en text,
  description_ar text,
  description_en text,
  academic_year smallint,
  semester smallint,
  department_id uuid,
  program_id uuid,
  instructor_name text,
  credit_hours smallint,
  score real,
  total_count bigint
)
language sql stable set search_path = public, extensions as $$
  with params as (
    select public.build_tsquery(q, 'and') as tsq, nullif(btrim(public.normalize_ar(q)), '') as nq
  ),
  matched as (
    select c.*,
      (case when p.tsq is null then 0 else ts_rank_cd(c.search_vector, p.tsq, 32) end
        + case when p.nq is not null and (lower(c.code) like '%' || p.nq || '%'
            or public.normalize_ar(c.name_ar) like '%' || p.nq || '%'
            or lower(c.name_en) like '%' || p.nq || '%') then 1 else 0 end)::real as score
    from public.courses c, params p
    where c.is_active
      and (
        p.nq is null
        or (p.tsq is not null and c.search_vector @@ p.tsq)
        or lower(c.code) like '%' || p.nq || '%'
        or public.normalize_ar(c.name_ar) like '%' || p.nq || '%'
        or lower(c.name_en) like '%' || p.nq || '%'
      )
      and (p_department is null or c.department_id = p_department)
      and (p_program is null or c.program_id = p_program)
      and (p_year is null or c.academic_year = p_year)
      and (p_semester is null or c.semester = p_semester)
  )
  select m.id, m.code, m.name_ar, m.name_en, m.description_ar, m.description_en, m.academic_year, m.semester,
         m.department_id, m.program_id, m.instructor_name, m.credit_hours, m.score, count(*) over ()
  from matched m
  order by m.score desc, m.academic_year, m.semester, m.code
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0)
$$;

create or replace function public.search_articles(
  q text default null,
  p_category public.article_category default null,
  p_limit int default 24,
  p_offset int default 0
)
returns table (
  id uuid,
  slug text,
  title text,
  excerpt text,
  category public.article_category,
  tags text[],
  cover_path text,
  author_id uuid,
  author_display text,
  published_at timestamptz,
  view_count int,
  score real,
  total_count bigint
)
language sql stable set search_path = public, extensions as $$
  with params as (
    select public.build_tsquery(q, 'and') as tsq, nullif(btrim(public.normalize_ar(q)), '') as nq
  ),
  matched as (
    select a.*,
      (case when p.tsq is null then 0 else ts_rank_cd(a.search_vector, p.tsq, 32) end
        + case when p.nq is not null and public.normalize_ar(a.title) like '%' || p.nq || '%' then 1 else 0 end)::real as score
    from public.articles a, params p
    where a.status = 'approved'
      and (p.nq is null or (p.tsq is not null and a.search_vector @@ p.tsq) or public.normalize_ar(a.title) like '%' || p.nq || '%')
      and (p_category is null or a.category = p_category)
  )
  select m.id, m.slug, m.title, m.excerpt, m.category, m.tags, m.cover_path, m.author_id, m.author_display,
         m.published_at, m.view_count, m.score, count(*) over ()
  from matched m
  order by case when (select nq from params) is not null then m.score end desc nulls last, m.published_at desc nulls last
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
$$;

-- Full-text search inside indexed documents (PDF/DOCX/PPTX text). Returns the
-- best matching chunk per document, restricted to what the caller may read.
create or replace function public.search_fulltext(
  q text,
  p_department uuid default null,
  p_course uuid default null,
  p_limit int default 20,
  p_offset int default 0
)
returns table (
  document_id uuid,
  source_type text,
  source_id uuid,
  source_title text,
  course_id uuid,
  page_number int,
  content text,
  score real,
  hits bigint,
  total_count bigint
)
language sql stable security definer set search_path = public, extensions as $$
  with params as (select public.build_tsquery(q, 'and') as tsq),
  docs as (
    select distinct on (rd.document_id) rd.*
    from public.readable_documents(true) rd
    where rd.source_type <> 'chat'
      and (p_department is null or rd.department_id = p_department)
      and (p_course is null or rd.course_id = p_course)
  ),
  hits as (
    select c.document_id, c.page_number, c.content,
           ts_rank_cd(c.fts, p.tsq, 32) as r,
           row_number() over (partition by c.document_id order by ts_rank_cd(c.fts, p.tsq, 32) desc, c.chunk_index) as rn,
           count(*) over (partition by c.document_id) as cnt
    from public.document_chunks c
    join docs d on d.document_id = c.document_id, params p
    where p.tsq is not null and c.fts @@ p.tsq
  )
  select h.document_id, d.source_type, d.source_id, d.source_title, d.course_id, h.page_number, h.content,
         h.r::real, h.cnt, count(*) over ()
  from hits h join docs d on d.document_id = h.document_id
  where h.rn = 1
  order by h.r desc, h.cnt desc
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
$$;

-- Search within a single document (reader "find in document").
create or replace function public.search_document_pages(p_document_id uuid, q text, p_limit int default 50)
returns table (page_number int, content text, score real)
language sql stable security definer set search_path = public, extensions as $$
  with params as (select public.build_tsquery(q, 'and') as tsq, nullif(btrim(public.normalize_ar(q)), '') as nq)
  select c.page_number, c.content,
         (case when p.tsq is not null and c.fts @@ p.tsq then ts_rank_cd(c.fts, p.tsq, 32) else 0.01 end)::real
  from public.document_chunks c, params p
  where c.document_id = p_document_id
    and exists (select 1 from public.readable_documents(false) rd where rd.document_id = p_document_id)
    and ((p.tsq is not null and c.fts @@ p.tsq) or (p.nq is not null and public.normalize_ar(c.content) like '%' || p.nq || '%'))
  order by c.page_number nulls last, c.chunk_index
  limit least(greatest(p_limit, 1), 200)
$$;

-- Hybrid retrieval for the AI assistant: pgvector similarity (when an
-- embedding is supplied) fused with keyword ranking via reciprocal rank fusion.
-- Only approved content (plus the caller's own chat uploads) is ever returned.
create or replace function public.match_chunks(
  query_text text,
  query_embedding extensions.vector(1024) default null,
  match_count int default 8,
  p_course_id uuid default null,
  p_conversation_id uuid default null,
  p_document_ids uuid[] default null
)
returns table (
  chunk_id bigint,
  document_id uuid,
  page_number int,
  content text,
  source_type text,
  source_id uuid,
  source_title text,
  course_id uuid,
  score double precision,
  similarity double precision,
  keyword_rank double precision
)
language sql stable security definer
set search_path = public, extensions
set hnsw.ef_search = '200'
as $$
  with params as (select public.build_tsquery(query_text, 'or') as tsq),
  docs as (
    select distinct on (rd.document_id) rd.*
    from public.readable_documents(true) rd
    where (p_document_ids is null or rd.document_id = any (p_document_ids))
      and (rd.source_type <> 'chat' or (p_conversation_id is not null and rd.source_id = p_conversation_id))
      and (p_course_id is null or rd.course_id = p_course_id or rd.source_type <> 'material')
  ),
  -- Approximate nearest neighbours over the whole index (fast, uses HNSW) ...
  ann as (
    select c.id, c.document_id, c.embedding <=> query_embedding as dist
    from public.document_chunks c
    where query_embedding is not null and c.embedding is not null and p_document_ids is null
    order by c.embedding <=> query_embedding
    limit 200
  ),
  -- ... plus an exact scan of small, explicitly targeted sets (chat uploads or
  -- documents the user selected), so they are never crowded out.
  exact as (
    select c.id, c.document_id, c.embedding <=> query_embedding as dist
    from public.document_chunks c
    join docs d on d.document_id = c.document_id
    where query_embedding is not null and c.embedding is not null
      and (p_document_ids is not null or d.source_type = 'chat')
  ),
  vec as (
    select x.id,
           row_number() over (order by x.dist) as rnk,
           1 - x.dist as sim
    from (select * from ann union select * from exact) x
    join docs d on d.document_id = x.document_id
    order by x.dist
    limit 40
  ),
  kw as (
    select c.id,
           row_number() over (order by ts_rank_cd(c.fts, p.tsq, 32) desc) as rnk,
           ts_rank_cd(c.fts, p.tsq, 32) as kr
    from public.document_chunks c
    join docs d on d.document_id = c.document_id, params p
    where p.tsq is not null and c.fts @@ p.tsq
    order by ts_rank_cd(c.fts, p.tsq, 32) desc
    limit 40
  ),
  fused as (
    select coalesce(v.id, k.id) as id,
           coalesce(1.0 / (60 + v.rnk), 0) + coalesce(1.0 / (60 + k.rnk), 0) as score,
           v.sim, k.kr
    from vec v
    full outer join kw k on k.id = v.id
  )
  select c.id, c.document_id, c.page_number, c.content, d.source_type, d.source_id, d.source_title, d.course_id,
         f.score::double precision, f.sim::double precision, f.kr::double precision
  from fused f
  join public.document_chunks c on c.id = f.id
  join docs d on d.document_id = c.document_id
  order by f.score desc
  limit least(greatest(match_count, 1), 20)
$$;

-- =============================================================================
-- Statistics, view tracking, AI usage review
-- =============================================================================
create or replace function public.platform_stats()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'books', (select count(*) from public.resources where status = 'approved' and kind in ('book', 'reference')),
    'resources', (select count(*) from public.resources where status = 'approved'),
    'courses', (select count(*) from public.courses where is_active),
    'materials', (select count(*) from public.materials where status = 'approved'),
    'documents', (select count(*) from public.documents where scope <> 'chat'),
    'articles', (select count(*) from public.articles where status = 'approved'),
    'departments', (select count(*) from public.departments),
    'users', (select count(*) from public.profiles where is_active)
  )
$$;

create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_editor() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'users_by_role', (select coalesce(jsonb_object_agg(role, n), '{}'::jsonb) from (select role, count(*) n from public.profiles group by role) x),
    'pending_resources', (select count(*) from public.resources where status = 'pending'),
    'pending_materials', (select count(*) from public.materials where status = 'pending'),
    'pending_articles', (select count(*) from public.articles where status = 'pending'),
    'documents_by_status', (select coalesce(jsonb_object_agg(index_status, n), '{}'::jsonb) from (select index_status, count(*) n from public.documents where scope <> 'chat' group by index_status) x),
    'chunks', (select count(*) from public.document_chunks),
    'embedded_chunks', (select count(*) from public.document_chunks where embedding is not null),
    'ai_messages_7d', (select count(*) from public.ai_messages where role = 'user' and created_at > now() - interval '7 days'),
    'ai_users_7d', (select count(distinct user_id) from public.ai_messages where created_at > now() - interval '7 days'),
    'views_total', (select coalesce(sum(view_count), 0) from public.resources) + (select coalesce(sum(view_count), 0) from public.materials),
    'downloads_total', (select coalesce(sum(download_count), 0) from public.resources) + (select coalesce(sum(download_count), 0) from public.materials),
    'new_users_30d', (select count(*) from public.profiles where created_at > now() - interval '30 days')
  );
end
$$;

create or replace function public.ai_usage_daily(p_days int default 30)
returns table (day date, questions bigint, users bigint, input_tokens bigint, output_tokens bigint, errors bigint, grounded bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select (m.created_at at time zone 'Africa/Tripoli')::date as d,
         count(*) filter (where m.role = 'user'),
         count(distinct m.user_id),
         coalesce(sum(m.input_tokens), 0)::bigint,
         coalesce(sum(m.output_tokens), 0)::bigint,
         count(*) filter (where m.error is not null),
         count(*) filter (where m.role = 'assistant' and m.grounded)
  from public.ai_messages m
  where m.created_at > now() - make_interval(days => greatest(p_days, 1))
  group by 1
  order by 1 desc;
end
$$;

create or replace function public.ai_usage_recent(p_limit int default 50)
returns table (
  created_at timestamptz, user_id uuid, user_name text, user_role public.user_role, conversation_id uuid,
  provider text, model text, input_tokens int, output_tokens int, latency_ms int, grounded boolean,
  source_count int, error text
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select m.created_at, m.user_id, p.full_name, p.role, m.conversation_id, m.provider, m.model,
         m.input_tokens, m.output_tokens, m.latency_ms, m.grounded, jsonb_array_length(m.sources), m.error
  from public.ai_messages m
  join public.profiles p on p.id = m.user_id
  where m.role = 'assistant'
  order by m.created_at desc
  limit least(greatest(p_limit, 1), 500);
end
$$;

create or replace function public.track_view(p_item_type text, p_item_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('app.counter_update', 'on', true);
  if p_item_type = 'resource' then
    update public.resources set view_count = view_count + 1 where id = p_item_id and status = 'approved';
  elsif p_item_type = 'material' then
    update public.materials set view_count = view_count + 1 where id = p_item_id and status = 'approved';
  elsif p_item_type = 'article' then
    update public.articles set view_count = view_count + 1 where id = p_item_id and status = 'approved';
  elsif p_item_type <> 'course' then
    raise exception 'invalid item type';
  end if;
  perform set_config('app.counter_update', 'off', true);
  if auth.uid() is not null then
    insert into public.recent_views (user_id, item_type, item_id, viewed_at)
    values (auth.uid(), p_item_type, p_item_id, now())
    on conflict (user_id, item_type, item_id) do update set viewed_at = excluded.viewed_at;
    update public.profiles set last_seen_at = now() where id = auth.uid();
  end if;
end
$$;

-- Download counter, called by the server (service role) after it streamed a
-- file the caller was allowed to download.
create or replace function public.increment_download(p_source_type text, p_source_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('app.counter_update', 'on', true);
  if p_source_type = 'resource' then
    update public.resources set download_count = download_count + 1 where id = p_source_id;
  elsif p_source_type = 'material' then
    update public.materials set download_count = download_count + 1 where id = p_source_id;
  end if;
  perform set_config('app.counter_update', 'off', true);
end
$$;
revoke execute on function public.increment_download(text, uuid) from anon, authenticated, public;
grant execute on function public.increment_download(text, uuid) to service_role;

-- Functions that must never be callable by anonymous visitors
revoke execute on function public.admin_stats() from anon, public;
revoke execute on function public.ai_usage_daily(int) from anon, public;
revoke execute on function public.ai_usage_recent(int) from anon, public;
grant execute on function public.admin_stats() to authenticated;
grant execute on function public.ai_usage_daily(int) to authenticated;
grant execute on function public.ai_usage_recent(int) to authenticated;

-- =============================================================================
-- Storage buckets. Covers and article images are public; all documents live in
-- private buckets and are only reachable through server-issued signed URLs.
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('covers', 'covers', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('article-media', 'article-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('library', 'library', false, 104857600, array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('materials', 'materials', false, 104857600, array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('chat-uploads', 'chat-uploads', false, 20971520, array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'])
on conflict (id) do nothing;

create policy "public images readable" on storage.objects for select
  using (bucket_id in ('covers', 'article-media'));
create policy "staff upload covers" on storage.objects for insert to authenticated
  with check (bucket_id = 'covers' and public.is_staff());
create policy "staff manage covers" on storage.objects for update to authenticated
  using (bucket_id = 'covers' and public.is_staff());
create policy "staff delete covers" on storage.objects for delete to authenticated
  using (bucket_id = 'covers' and public.is_staff());
create policy "authors upload article media" on storage.objects for insert to authenticated
  with check (bucket_id = 'article-media' and (storage.foldername(name))[1] = auth.uid()::text);

-- =============================================================================
-- Default settings
-- =============================================================================
insert into public.app_settings (key, value, description) values
  ('require_professor_approval', 'true'::jsonb, 'Course materials uploaded by professors require librarian/admin approval before students can see them.'),
  ('ai_daily_question_limit', '60'::jsonb, 'Maximum AI assistant questions per user per day (0 = unlimited).')
on conflict (key) do nothing;
