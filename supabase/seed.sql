-- =============================================================================
-- Starter data for the Faculty of Health Sciences – Al-Ajeilat digital library.
--
-- IMPORTANT: departments, programs and courses below are a SAMPLE academic
-- structure so the platform is usable out of the box. Administrators should
-- review and replace them with the faculty's official programme specification.
-- Library resources are real open-access titles linked to their publishers;
-- librarians should verify links and licences before going live.
-- =============================================================================

-- Departments -----------------------------------------------------------------
insert into public.departments (slug, name_ar, name_en, description_ar, description_en, icon, color, sort_order) values
  ('basic-medical-sciences', 'العلوم الطبية الأساسية', 'Basic Medical Sciences',
   'مقررات التأسيس المشتركة: التشريح ووظائف الأعضاء والكيمياء الحيوية والمصطلحات الطبية.',
   'Shared foundation courses: anatomy, physiology, biochemistry and medical terminology.', 'dna', '#0E7490', 1),
  ('nursing', 'التمريض', 'Nursing',
   'إعداد كوادر تمريضية مؤهلة علمياً ومهارياً لتقديم رعاية آمنة ومتكاملة.',
   'Preparing competent nurses to deliver safe, holistic and evidence-based care.', 'heart-pulse', '#1E6FD9', 2),
  ('public-health', 'الصحة العامة', 'Public Health',
   'الوبائيات والإحصاء الحيوي وصحة البيئة وتعزيز الصحة على مستوى المجتمع.',
   'Epidemiology, biostatistics, environmental health and community health promotion.', 'shield-plus', '#0F766E', 3),
  ('medical-laboratory', 'المختبرات الطبية', 'Medical Laboratory Sciences',
   'علوم الأحياء الدقيقة وعلم الدم والكيمياء السريرية وعلم الأمراض.',
   'Microbiology, hematology, clinical chemistry and pathology.', 'flask-conical', '#7C3AED', 4),
  ('physiotherapy', 'العلاج الطبيعي', 'Physiotherapy',
   'علم الحركة والتأهيل البدني وعلاج اضطرابات الجهاز الحركي.',
   'Kinesiology, physical rehabilitation and musculoskeletal therapy.', 'activity', '#EA580C', 5),
  ('medical-technology', 'التقنيات الطبية', 'Medical Technology',
   'الأجهزة الطبية وأساسيات التصوير الطبي والتقنيات الحيوية.',
   'Medical instrumentation, imaging fundamentals and biomedical technology.', 'scan-line', '#0B4F8A', 6)
on conflict (slug) do nothing;

-- Programs --------------------------------------------------------------------
insert into public.programs (department_id, slug, name_ar, name_en, degree, duration_years, sort_order)
select d.id, p.slug, p.name_ar, p.name_en, 'bachelor', 4, p.sort_order
from (values
  ('nursing', 'bsc-nursing', 'بكالوريوس التمريض', 'BSc in Nursing', 1),
  ('public-health', 'bsc-public-health', 'بكالوريوس الصحة العامة', 'BSc in Public Health', 2),
  ('medical-laboratory', 'bsc-medical-laboratory', 'بكالوريوس المختبرات الطبية', 'BSc in Medical Laboratory Sciences', 3),
  ('physiotherapy', 'bsc-physiotherapy', 'بكالوريوس العلاج الطبيعي', 'BSc in Physiotherapy', 4),
  ('medical-technology', 'bsc-medical-technology', 'بكالوريوس التقنيات الطبية', 'BSc in Medical Technology', 5)
) as p(dept, slug, name_ar, name_en, sort_order)
join public.departments d on d.slug = p.dept
on conflict (slug) do nothing;

-- Library categories ------------------------------------------------------------
insert into public.categories (slug, name_ar, name_en, icon, color, sort_order) values
  ('medical-books', 'الكتب الطبية العامة', 'General Medical Books', 'book-open', '#0B4F8A', 1),
  ('nursing', 'التمريض', 'Nursing', 'heart-pulse', '#1E6FD9', 2),
  ('public-health', 'الصحة العامة', 'Public Health', 'shield-plus', '#0F766E', 3),
  ('laboratory-sciences', 'علوم المختبرات', 'Laboratory Sciences', 'flask-conical', '#7C3AED', 4),
  ('medical-technology', 'التقنيات الطبية', 'Medical Technology', 'scan-line', '#334155', 5),
  ('physiotherapy', 'العلاج الطبيعي', 'Physiotherapy', 'activity', '#EA580C', 6),
  ('anatomy-physiology', 'التشريح ووظائف الأعضاء', 'Anatomy & Physiology', 'bone', '#BE123C', 7),
  ('pharmacology', 'علم الأدوية', 'Pharmacology', 'pill', '#059669', 8),
  ('microbiology', 'الأحياء الدقيقة', 'Microbiology', 'microscope', '#9333EA', 9),
  ('pathology', 'علم الأمراض', 'Pathology', 'scan-search', '#B45309', 10),
  ('medical-terminology', 'المصطلحات الطبية', 'Medical Terminology', 'languages', '#0369A1', 11),
  ('research-methods', 'البحث العلمي والإحصاء', 'Research Methods & Statistics', 'chart-line', '#4F46E5', 12),
  ('clinical-guidelines', 'الأدلة والإرشادات السريرية', 'Clinical Guidelines', 'clipboard-check', '#0F766E', 13)
on conflict (slug) do nothing;

-- Courses (sample curriculum) ---------------------------------------------------
insert into public.courses (department_id, program_id, code, name_ar, name_en, description_ar, description_en, academic_year, semester, credit_hours)
select d.id, p.id, c.code, c.name_ar, c.name_en, c.desc_ar, c.desc_en, c.yr, c.sem, c.ch
from (values
  ('basic-medical-sciences', null, 'BMS101', 'علم التشريح العام', 'Human Anatomy',
   'دراسة البنية التشريحية لأجهزة جسم الإنسان وعلاقتها بالوظيفة.', 'Structure of the human body systems and its relation to function.', 1, 1, 4),
  ('basic-medical-sciences', null, 'BMS102', 'علم وظائف الأعضاء', 'Human Physiology',
   'آليات عمل أجهزة الجسم وتنظيمها والتكامل بينها.', 'Mechanisms, regulation and integration of body systems.', 1, 2, 4),
  ('basic-medical-sciences', null, 'BMS103', 'المصطلحات الطبية', 'Medical Terminology',
   'بناء المصطلح الطبي من الجذور والسوابق واللواحق وتطبيقه في السياق السريري.', 'Building medical terms from roots, prefixes and suffixes in clinical context.', 1, 1, 2),
  ('basic-medical-sciences', null, 'BMS104', 'الكيمياء الحيوية', 'Biochemistry',
   'الجزيئات الحيوية والإنزيمات والمسارات الأيضية الرئيسية.', 'Biomolecules, enzymes and the main metabolic pathways.', 1, 2, 3),
  ('nursing', 'bsc-nursing', 'NUR201', 'أساسيات التمريض', 'Fundamentals of Nursing',
   'المفاهيم والمهارات الأساسية في الرعاية التمريضية وسلامة المريض.', 'Core nursing concepts, skills and patient safety.', 2, 1, 4),
  ('nursing', 'bsc-nursing', 'NUR202', 'علم الأدوية للتمريض', 'Pharmacology for Nursing',
   'مبادئ علم الأدوية وإعطاء الدواء بأمان ودور الممرض في المتابعة.', 'Pharmacology principles, safe medication administration and monitoring.', 2, 2, 3),
  ('nursing', 'bsc-nursing', 'NUR301', 'تمريض البالغين', 'Adult Health Nursing',
   'الرعاية التمريضية للبالغين المصابين بأمراض باطنية وجراحية شائعة.', 'Nursing care of adults with common medical-surgical conditions.', 3, 1, 4),
  ('public-health', 'bsc-public-health', 'PH201', 'مبادئ علم الوبائيات', 'Principles of Epidemiology',
   'مقاييس المرض وتصاميم الدراسات الوبائية وتقصي الأوبئة.', 'Measures of disease frequency, study designs and outbreak investigation.', 2, 1, 3),
  ('public-health', 'bsc-public-health', 'PH202', 'الإحصاء الحيوي', 'Biostatistics',
   'الإحصاء الوصفي والاستدلالي وتطبيقاته في البحوث الصحية.', 'Descriptive and inferential statistics for health research.', 2, 2, 3),
  ('public-health', 'bsc-public-health', 'PH301', 'صحة البيئة', 'Environmental Health',
   'العوامل البيئية المؤثرة في الصحة وسبل الوقاية والرقابة.', 'Environmental determinants of health, prevention and control.', 3, 1, 3),
  ('medical-laboratory', 'bsc-medical-laboratory', 'MLS201', 'الأحياء الدقيقة الطبية', 'Medical Microbiology',
   'البكتيريا والفيروسات والفطريات الممرضة وطرق تشخيصها مخبرياً.', 'Pathogenic bacteria, viruses and fungi and their laboratory diagnosis.', 2, 1, 4),
  ('medical-laboratory', 'bsc-medical-laboratory', 'MLS202', 'علم الدم', 'Hematology',
   'مكونات الدم وتكونه واضطراباته والفحوصات المخبرية المرتبطة به.', 'Blood components, hematopoiesis, disorders and laboratory tests.', 2, 2, 3),
  ('medical-laboratory', 'bsc-medical-laboratory', 'MLS301', 'الكيمياء السريرية', 'Clinical Chemistry',
   'التحاليل الكيميائية لسوائل الجسم وتفسير نتائجها السريرية.', 'Chemical analysis of body fluids and clinical interpretation.', 3, 1, 4),
  ('medical-laboratory', 'bsc-medical-laboratory', 'MLS302', 'علم الأمراض العام', 'General Pathology',
   'آليات الإصابة الخلوية والالتهاب والتئام الجروح والأورام.', 'Cell injury, inflammation, repair and neoplasia.', 3, 2, 3),
  ('physiotherapy', 'bsc-physiotherapy', 'PT201', 'علم الحركة', 'Kinesiology',
   'تحليل حركة الإنسان والميكانيكا الحيوية للمفاصل والعضلات.', 'Analysis of human movement and joint/muscle biomechanics.', 2, 1, 3),
  ('physiotherapy', 'bsc-physiotherapy', 'PT301', 'العلاج الطبيعي لاضطرابات العظام', 'Orthopedic Physiotherapy',
   'تقييم وتأهيل الإصابات والاضطرابات العضلية الهيكلية.', 'Assessment and rehabilitation of musculoskeletal conditions.', 3, 1, 4),
  ('medical-technology', 'bsc-medical-technology', 'MT201', 'الأجهزة الطبية', 'Medical Instrumentation',
   'مبادئ عمل الأجهزة الطبية وصيانتها ومعايير السلامة.', 'Operating principles, maintenance and safety of medical devices.', 2, 1, 3),
  ('medical-technology', 'bsc-medical-technology', 'MT202', 'أساسيات التصوير الطبي', 'Fundamentals of Medical Imaging',
   'الأشعة السينية والموجات فوق الصوتية والتصوير المقطعي والرنين المغناطيسي.', 'X-ray, ultrasound, CT and MRI fundamentals.', 2, 2, 3)
) as c(dept, program_slug, code, name_ar, name_en, desc_ar, desc_en, yr, sem, ch)
join public.departments d on d.slug = c.dept
left join public.programs p on p.slug = c.program_slug
on conflict (code) do nothing;

-- Open-access library resources (external links) --------------------------------
insert into public.resources (kind, title, title_en, authors, category_id, department_id, publication_year, publisher, language,
  description, keywords, external_url, access_level, license, copyright_holder, status, is_featured)
select r.kind::public.resource_kind, r.title, r.title_en, r.authors, cat.id, dep.id, r.yr, r.publisher, 'en',
  r.description, r.keywords, r.url, 'external', r.license, r.holder, 'approved', r.featured
from (values
  ('book', 'التشريح ووظائف الأعضاء (الطبعة الثانية)', 'Anatomy and Physiology 2e',
   array['J. Gordon Betts', 'Kelly A. Young', 'James A. Wise', 'Eddie Johnson', 'Brandon Poe', 'Dean H. Kruse', 'Oksana Korol', 'Jody E. Johnson', 'Mark Womble', 'Peter DeSaix'],
   'anatomy-physiology', 'basic-medical-sciences', 2022, 'OpenStax – Rice University',
   'كتاب جامعي مفتوح المصدر يغطي تشريح ووظائف أجهزة جسم الإنسان، مناسب لمقررات السنة الأولى في العلوم الصحية.',
   array['anatomy', 'physiology', 'تشريح', 'وظائف الأعضاء'], 'https://openstax.org/details/books/anatomy-and-physiology-2e', 'CC BY 4.0', 'Rice University', true),
  ('book', 'الأحياء الدقيقة', 'Microbiology',
   array['Nina Parker', 'Mark Schneegurt', 'Anh-Hue Thi Tu', 'Philip Lister', 'Brian M. Forster'],
   'microbiology', 'medical-laboratory', 2016, 'OpenStax – Rice University',
   'مرجع مفتوح في علم الأحياء الدقيقة يركز على التطبيقات الصحية والسريرية للكائنات الدقيقة.',
   array['microbiology', 'bacteria', 'infection', 'أحياء دقيقة', 'بكتيريا'], 'https://openstax.org/details/books/microbiology', 'CC BY 4.0', 'Rice University', true),
  ('book', 'علم الأدوية للتمريض', 'Nursing Pharmacology',
   array['Open Resources for Nursing (Open RN)', 'Kimberly Ernstmeyer (ed.)', 'Elizabeth Christman (ed.)'],
   'pharmacology', 'nursing', 2020, 'Chippewa Valley Technical College',
   'كتاب مفتوح يشرح مبادئ علم الأدوية وتصنيفاتها ومسؤوليات الممرض في إعطاء الأدوية بأمان.',
   array['pharmacology', 'nursing', 'medication safety', 'أدوية', 'تمريض'], 'https://wtcs.pressbooks.pub/pharmacology/', 'CC BY 4.0', 'Chippewa Valley Technical College', true),
  ('book', 'أساسيات التمريض', 'Nursing Fundamentals',
   array['Open Resources for Nursing (Open RN)', 'Kimberly Ernstmeyer (ed.)', 'Elizabeth Christman (ed.)'],
   'nursing', 'nursing', 2021, 'Chippewa Valley Technical College',
   'مرجع مفتوح في المفاهيم الأساسية للتمريض: التقييم، التخطيط، السلامة، والتواصل مع المريض.',
   array['nursing fundamentals', 'patient safety', 'أساسيات التمريض'], 'https://wtcs.pressbooks.pub/nursingfundamentals/', 'CC BY 4.0', 'Chippewa Valley Technical College', true),
  ('book', 'علم الأحياء (الطبعة الثانية)', 'Biology 2e',
   array['Mary Ann Clark', 'Matthew Douglas', 'Jung Choi'],
   'medical-books', 'basic-medical-sciences', 2018, 'OpenStax – Rice University',
   'كتاب تأسيسي في علم الأحياء يغطي الخلية والوراثة والتطور وفسيولوجيا الكائنات الحية.',
   array['biology', 'cell', 'genetics', 'أحياء', 'خلية'], 'https://openstax.org/details/books/biology-2e', 'CC BY 4.0', 'Rice University', false),
  ('book', 'مقدمة في الإحصاء', 'Introductory Statistics',
   array['Barbara Illowsky', 'Susan Dean'],
   'research-methods', 'public-health', 2013, 'OpenStax – Rice University',
   'مقدمة في الإحصاء الوصفي والاستدلالي، مفيدة لمقررات الإحصاء الحيوي ومناهج البحث.',
   array['statistics', 'biostatistics', 'إحصاء'], 'https://openstax.org/details/books/introductory-statistics', 'CC BY 4.0', 'Rice University', false),
  ('guideline', 'إرشادات منظمة الصحة العالمية لنظافة الأيدي في الرعاية الصحية', 'WHO Guidelines on Hand Hygiene in Health Care',
   array['World Health Organization'],
   'clinical-guidelines', 'public-health', 2009, 'World Health Organization',
   'الإرشادات المرجعية لمنظمة الصحة العالمية حول نظافة الأيدي ومكافحة العدوى في مؤسسات الرعاية الصحية.',
   array['hand hygiene', 'infection prevention', 'نظافة الأيدي', 'مكافحة العدوى'], 'https://www.who.int/publications/i/item/9789241597906', 'WHO – see publisher terms', 'World Health Organization', true)
) as r(kind, title, title_en, authors, cat_slug, dep_slug, yr, publisher, description, keywords, url, license, holder, featured)
left join public.categories cat on cat.slug = r.cat_slug
left join public.departments dep on dep.slug = r.dep_slug
where not exists (select 1 from public.resources x where x.title_en = r.title_en);

-- Link open textbooks to relevant courses
insert into public.course_references (course_id, resource_id, is_required)
select c.id, r.id, x.req
from (values
  ('BMS101', 'Anatomy and Physiology 2e', true),
  ('BMS102', 'Anatomy and Physiology 2e', true),
  ('MLS201', 'Microbiology', true),
  ('NUR202', 'Nursing Pharmacology', true),
  ('NUR201', 'Nursing Fundamentals', true),
  ('NUR201', 'WHO Guidelines on Hand Hygiene in Health Care', false),
  ('PH202', 'Introductory Statistics', true)
) as x(code, title_en, req)
join public.courses c on c.code = x.code
join public.resources r on r.title_en = x.title_en
on conflict do nothing;

-- Announcements -------------------------------------------------------------------
insert into public.announcements (title, body, audience, is_pinned, author_display)
select * from (values
  ('إطلاق المكتبة الرقمية للعلوم الطبية والصحية',
   'يسر كلية العلوم الصحية – العجيلات الإعلان عن إطلاق المكتبة الرقمية. يمكن للطلبة وأعضاء هيئة التدريس تصفح المقررات والمراجع، والبحث داخل المحاضرات، والاستفادة من المساعد الذكي لأغراض تعليمية.',
   'all', true, 'إدارة المكتبة'),
  ('دعوة أعضاء هيئة التدريس لرفع المحاضرات',
   'نرجو من السادة أعضاء هيئة التدريس رفع محاضرات وعروض الفصل الدراسي الحالي عبر لوحة التحكم، مع تحديد الأسبوع ونوع المادة. تخضع المواد للمراجعة قبل نشرها للطلبة.',
   'staff', false, 'إدارة المكتبة')
) as a(title, body, audience, is_pinned, author_display)
where not exists (select 1 from public.announcements);

-- Knowledge hub articles ----------------------------------------------------------
insert into public.articles (slug, title, excerpt, body, category, tags, references_text, author_display, status, published_at)
values
  ('how-to-use-the-digital-library',
   'دليل استخدام المكتبة الرقمية والمساعد الذكي',
   'خطوات سريعة للبحث في المراجع والمقررات، وحفظ المفضلة، وطرح الأسئلة على المساعد الذكي مع التحقق من المصادر.',
   E'## البحث في المكتبة\n\nاستخدم شريط البحث في الصفحة الرئيسية للبحث بالعربية أو الإنجليزية في العناوين والمؤلفين والمقررات، وكذلك **داخل نصوص المحاضرات والكتب المفهرسة**. يمكنك تضييق النتائج حسب القسم أو السنة الدراسية أو نوع المصدر.\n\n## المقررات الدراسية\n\nتُنظَّم المقررات حسب القسم ثم السنة الدراسية ثم الفصل. تحتوي صفحة كل مقرر على المحاضرات والعروض التقديمية والمراجع المعتمدة.\n\n## المساعد الذكي\n\nيبحث المساعد في مواد المكتبة أولاً، ويعرض **المصدر ورقم الصفحة** عند الإجابة من مواد الكلية. عندما لا يجد مصدراً مناسباً، يوضح أن الإجابة من معرفة عامة.\n\n> المساعد أداة تعليمية فقط، ولا يقدّم تشخيصاً أو وصفاً للعلاج. راجع دائماً المصادر المعتمدة وأساتذة المقرر.',
   'news', array['دليل', 'المكتبة', 'المساعد الذكي'], null, 'هيئة تحرير المكتبة', 'approved', now()),
  ('hand-hygiene-five-moments',
   'نظافة الأيدي في بيئة الرعاية الصحية: اللحظات الخمس',
   'نظافة الأيدي من أبسط وأهم إجراءات مكافحة العدوى. تعرّف على اللحظات الخمس التي توصي بها منظمة الصحة العالمية.',
   E'تُعد نظافة الأيدي حجر الأساس في الوقاية من العدوى المرتبطة بالرعاية الصحية. وتحدد منظمة الصحة العالمية خمس لحظات يجب فيها تنظيف اليدين:\n\n1. **قبل ملامسة المريض.**\n2. **قبل الإجراءات النظيفة أو المعقمة.**\n3. **بعد التعرض المحتمل لسوائل الجسم.**\n4. **بعد ملامسة المريض.**\n5. **بعد ملامسة محيط المريض.**\n\nيُفضَّل استخدام المطهر الكحولي في معظم الحالات، بينما يُستخدم الماء والصابون عندما تكون اليدان متسختين بشكل ظاهر.\n\n*هذا المقال للتوعية والتعليم، ويُرجى الرجوع إلى سياسات مكافحة العدوى المعتمدة في مكان التدريب.*',
   'awareness', array['مكافحة العدوى', 'نظافة الأيدي', 'سلامة المرضى'],
   'World Health Organization. WHO Guidelines on Hand Hygiene in Health Care. Geneva: WHO; 2009. https://www.who.int/publications/i/item/9789241597906',
   'هيئة تحرير المكتبة', 'approved', now())
on conflict (slug) do nothing;
