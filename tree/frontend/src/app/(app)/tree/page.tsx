"use client";

import { Suspense } from "react";
import { SkeletonList } from "@/components/common/skeleton";
import { TreeExplorer } from "@/components/tree/tree_explorer";

export default function TreePage() {
  return (
    <Suspense fallback={<SkeletonList rows={8} label="Loading Tree" />}>
      <TreeExplorer />
    </Suspense>
  );
}
