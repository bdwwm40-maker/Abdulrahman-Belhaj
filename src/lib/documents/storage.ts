import type { Role } from "@/lib/auth";

export type UploadPurpose = "library" | "materials" | "chat" | "cover" | "article";

type Rule = {
  bucket: "library" | "materials" | "chat-uploads" | "covers" | "article-media";
  roles: Role[] | "any";
  kind: "document" | "image";
  maxBytes: (docMax: number) => number;
  scope?: "library" | "course" | "chat";
};

export const UPLOAD_RULES: Record<UploadPurpose, Rule> = {
  library: { bucket: "library", roles: ["professor", "librarian", "admin"], kind: "document", maxBytes: (m) => m, scope: "library" },
  materials: { bucket: "materials", roles: ["professor", "librarian", "admin"], kind: "document", maxBytes: (m) => m, scope: "course" },
  chat: { bucket: "chat-uploads", roles: "any", kind: "document", maxBytes: (m) => Math.min(m, 20 * 1024 * 1024), scope: "chat" },
  cover: { bucket: "covers", roles: ["professor", "librarian", "admin"], kind: "image", maxBytes: () => 5 * 1024 * 1024 },
  article: { bucket: "article-media", roles: "any", kind: "image", maxBytes: () => 5 * 1024 * 1024 },
};

export function purposeForBucket(bucket: string): UploadPurpose | null {
  const entry = (Object.entries(UPLOAD_RULES) as [UploadPurpose, Rule][]).find(([, r]) => r.bucket === bucket);
  return entry ? entry[0] : null;
}

export function canUpload(role: Role, purpose: UploadPurpose): boolean {
  const rule = UPLOAD_RULES[purpose];
  return rule.roles === "any" || rule.roles.includes(role);
}

/** Objects are always stored under the uploader's id; finalize checks this prefix. */
export function ownsPath(userId: string, path: string): boolean {
  return path.startsWith(`${userId}/`) && !path.includes("..") && !path.includes("//");
}
