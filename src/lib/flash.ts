import { redirect } from "next/navigation";

/** Redirects with a flash code that <Flash /> turns into a toast. */
export function redirectWith(path: string, flash: { ok?: string; err?: string }): never {
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  if (flash.ok) params.set("ok", flash.ok);
  if (flash.err) params.set("err", flash.err);
  const qs = params.toString();
  redirect(qs ? `${base}?${qs}` : base);
}
