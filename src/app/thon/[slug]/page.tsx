"use client";

import React, { Suspense } from "react";
import { useParams } from "next/navigation";
import { VillageWorkspace } from "@/components/VillageWorkspace";

function VillageSlugInner() {
  const params = useParams<{ slug: string }>();
  const slug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug;

  return <VillageWorkspace villageSlug={slug || "an-trach"} />;
}

export default function VillageSlugPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F4F6F9] text-sm font-medium text-slate-500">
          Đang tải không gian làm việc Thôn...
        </div>
      }
    >
      <VillageSlugInner />
    </Suspense>
  );
}
