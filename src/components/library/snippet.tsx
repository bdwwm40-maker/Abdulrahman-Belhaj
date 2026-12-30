import { buildSnippet } from "@/lib/search/highlight";
import { cn } from "@/lib/utils";

export function Snippet({ content, query, maxLen, className }: { content: string; query: string; maxLen?: number; className?: string }) {
  const segments = buildSnippet(content, query, maxLen);
  return (
    <p className={cn("text-sm leading-7 text-navy-600", className)} dir="auto">
      {segments.map((s, i) =>
        s.hit ? (
          <mark key={i} className="search-hit">
            {s.text}
          </mark>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </p>
  );
}
