import { SiteHeader } from "@/components/site/header";

/** Full-height application surfaces (reader, assistant): header, no footer. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
    </>
  );
}
