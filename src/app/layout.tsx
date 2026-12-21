import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "@fontsource-variable/cairo";
import "@fontsource-variable/inter";
import "./globals.css";
import { getI18n } from "@/lib/i18n/server";
import { I18nProvider } from "@/lib/i18n/client";
import { publicEnv } from "@/lib/env";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    metadataBase: new URL(publicEnv.siteUrl),
    title: { default: `${t.meta.siteName} | ${t.meta.facultyName}`, template: `%s | ${t.meta.siteShort}` },
    description: t.meta.description,
    applicationName: t.meta.siteName,
    icons: { icon: "/brand/faculty-emblem.png", apple: "/brand/faculty-emblem.png" },
    openGraph: { title: t.meta.siteName, description: t.meta.description, type: "website" },
  };
}

export const viewport: Viewport = {
  themeColor: "#0b1a36",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, dir, t } = await getI18n();
  return (
    <html lang={locale} dir={dir} className="h-full" data-scroll-behavior="smooth">
      <body className="flex min-h-full flex-col">
        <I18nProvider value={{ locale, dir, t }}>
          {children}
          <Toaster position={dir === "rtl" ? "bottom-left" : "bottom-right"} richColors closeButton dir={dir} />
        </I18nProvider>
      </body>
    </html>
  );
}
