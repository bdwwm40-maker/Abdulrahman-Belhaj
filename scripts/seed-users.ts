/**
 * Creates demo accounts for local development / evaluation:
 * admin, librarian, professor and student. Passwords come from
 * DEMO_PASSWORD (default only for local use). Refuses to run against a
 * non-local Supabase unless --force is given.
 *
 *   npm run seed:users
 */
import { createAdminClient } from "@/lib/supabase/admin";
import { publicEnv } from "@/lib/env";

const USERS = [
  { email: "admin@demo.local", full_name: "مدير المنصة", role: "admin" },
  { email: "librarian@demo.local", full_name: "أمين المكتبة", role: "librarian" },
  { email: "professor@demo.local", full_name: "د. أستاذ تجريبي", role: "professor", academic_title: "د." },
  { email: "student@demo.local", full_name: "طالب تجريبي", role: "student", academic_year: 2 },
] as const;

async function main() {
  const local = /127\.0\.0\.1|localhost/.test(publicEnv.supabaseUrl ?? "");
  if (!local && !process.argv.includes("--force")) {
    console.error("Refusing to create demo users on a non-local project. Pass --force if you really want this.");
    process.exit(1);
  }
  const password = process.env.DEMO_PASSWORD || "Demo-Pass-2026";
  const admin = createAdminClient();
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });

  for (const u of USERS) {
    let id = list?.users.find((x) => x.email === u.email)?.id;
    if (!id) {
      const { data, error } = await admin.auth.admin.createUser({
        email: u.email,
        password,
        email_confirm: true,
        user_metadata: { full_name: u.full_name, locale: "ar" },
      });
      if (error) throw error;
      id = data.user.id;
    }
    const { error } = await admin
      .from("profiles")
      .update({
        role: u.role,
        full_name: u.full_name,
        academic_title: "academic_title" in u ? u.academic_title : null,
        academic_year: "academic_year" in u ? u.academic_year : null,
      })
      .eq("id", id);
    if (error) throw error;
    console.log(`  ✓ ${u.role.padEnd(9)} ${u.email}`);
  }

  // Give the demo professor something to teach.
  const prof = (await admin.auth.admin.listUsers({ perPage: 1000 })).data.users.find((x) => x.email === "professor@demo.local");
  if (prof) {
    const { data: courses } = await admin.from("courses").select("id").order("code").limit(3);
    for (const c of courses ?? []) {
      await admin.from("courses").update({ instructor_id: prof.id, instructor_name: "د. أستاذ تجريبي" }).eq("id", c.id);
    }
  }
  console.log(`Password for all demo accounts: ${process.env.DEMO_PASSWORD ? "(from DEMO_PASSWORD)" : password}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
