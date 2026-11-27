import { Suspense } from "react";
import { getRecords, getRelatedIndex } from "@/lib/archive/database";
import { getAtlasData } from "@/lib/archive/atlas-data";
import AtlasQueryView from "./atlas-query-view";
import "@/app/atlas.css";

export default function AtlasPage({mode}: {mode: "history" | "galaxy" | "war"}) {
  const records = getRecords();
  const related = getRelatedIndex(records);
  const data = getAtlasData(mode,records,related);
  const workIds: Record<string, string[]> = {};
  if (mode === "history") {
    for (const record of data.records) {
      workIds[record.id] = record.category === "films" || record.category === "series"
        ? [record.id]
        : (related.get(record.id) ?? [])
          .filter(link => (link.category === "films" || link.category === "series") && link.reviewStatus === "verified")
          .map(link => link.id);
    }
  }
  return <Suspense fallback={<main aria-busy="true">Loading atlas…</main>}>
    <AtlasQueryView mode={mode} data={data} workIds={workIds} />
  </Suspense>;
}
