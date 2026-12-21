"use client";

import dynamic from "next/dynamic";
import { LoaderCircle } from "lucide-react";

/** react-pdf touches browser-only APIs, so the viewer is loaded client-side only. */
const PdfReader = dynamic(() => import("./pdf-reader"), {
  ssr: false,
  loading: () => (
    <div className="grid h-[calc(100dvh-72px)] place-items-center bg-navy-50/60">
      <LoaderCircle className="h-8 w-8 animate-spin text-brand-500" aria-hidden />
    </div>
  ),
});

export default PdfReader;
