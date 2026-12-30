/**
 * Promotes an existing account to administrator (bootstrap the first admin
 * after deploying):  npm run make-admin -- someone@uoz.edu.ly
 */
import { createAdminClient } from "@/lib/supabase/admin";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error("Usage: npm run make-admin -- <email>");
    process.exit(1);
  }
  const admin = createAdminClient();
  const { data, error } = await admin.from("profiles").update({ role: "admin", is_active: true }).eq("email", email).select("id");
  if (error) throw error;
  if (!data.length) {
    console.error(`No account with email ${email}. Register first, then run this again.`);
    process.exit(1);
  }
  await admin.from("audit_logs").insert({ action: "user.role_change", entity_type: "profile", entity_id: data[0].id, summary: `${email} → admin (CLI)` });
  console.log(`✓ ${email} is now an administrator.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
