import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";

export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
export type Enums<T extends keyof Database["public"]["Enums"]> = Database["public"]["Enums"][T];
export type Department = Tables<"departments">;
export type Category = Tables<"categories">;
export type Program = Tables<"programs">;
export type Course = Tables<"courses">;
export type Resource = Tables<"resources">;
export type Material = Tables<"materials">;
export type Article = Tables<"articles">;
export type Announcement = Tables<"announcements">;
export type DocumentRow = Tables<"documents">;

export type ResourceHit = Database["public"]["Functions"]["search_resources"]["Returns"][number];
export type CourseHit = Database["public"]["Functions"]["search_courses"]["Returns"][number];
export type ArticleHit = Database["public"]["Functions"]["search_articles"]["Returns"][number];
export type FulltextHit = Database["public"]["Functions"]["search_fulltext"]["Returns"][number];

export const RESOURCE_KINDS: Enums<"resource_kind">[] = [
  "book",
  "reference",
  "research_paper",
  "graduation_project",
  "guideline",
  "clinical_resource",
  "journal",
  "other",
];
export const ACCESS_LEVELS: Enums<"access_level">[] = ["public_download", "read_online", "staff_only", "external", "catalog_only"];
export const MATERIAL_TYPES: Enums<"material_type">[] = ["lecture", "slides", "document", "reference", "exam", "practice", "syllabus", "other"];
export const ARTICLE_CATEGORIES: Enums<"article_category">[] = ["awareness", "scientific", "summary", "research", "news", "student", "announcement"];

export const getDepartments = cache(async (): Promise<Department[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("departments").select("*").order("sort_order").order("name_ar");
  return data ?? [];
});

export const getCategories = cache(async (): Promise<Category[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("*").order("sort_order").order("name_ar");
  return data ?? [];
});

export const getPrograms = cache(async (): Promise<Program[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("programs").select("*").order("name_ar");
  return data ?? [];
});

export type PlatformStats = {
  books: number;
  resources: number;
  courses: number;
  materials: number;
  documents: number;
  articles: number;
  departments: number;
  users: number;
};

export const getPlatformStats = cache(async (): Promise<PlatformStats> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("platform_stats");
  const s = (data ?? {}) as Partial<PlatformStats>;
  return {
    books: s.books ?? 0,
    resources: s.resources ?? 0,
    courses: s.courses ?? 0,
    materials: s.materials ?? 0,
    documents: s.documents ?? 0,
    articles: s.articles ?? 0,
    departments: s.departments ?? 0,
    users: s.users ?? 0,
  };
});

export function byId<T extends { id: string }>(rows: T[]): Map<string, T> {
  return new Map(rows.map((r) => [r.id, r]));
}

/** Favorites of the current user for a set of item ids (one query). */
export async function getFavoriteIds(userId: string | undefined, itemType: string, ids: string[]): Promise<Set<string>> {
  if (!userId || ids.length === 0) return new Set();
  const supabase = await createClient();
  const { data } = await supabase
    .from("favorites")
    .select("item_id")
    .eq("user_id", userId)
    .eq("item_type", itemType)
    .in("item_id", ids);
  return new Set((data ?? []).map((r) => r.item_id));
}
