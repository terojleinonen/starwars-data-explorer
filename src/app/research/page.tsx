import { Suspense } from "react";
import ResearchDesk from "./query-view";
import { getRecords } from "@/lib/archive/database";
import "./research.css";
export const metadata = { title: "Research desk — The Galactic Memory" };
export default function Page() {
  const records = getRecords().map(
    ({ id, title, category, slug, summary }) => ({
      id,
      title,
      category,
      slug,
      summary,
    }),
  );
  return (
    <Suspense fallback={<main aria-busy="true">Loading…</main>}>
      <ResearchDesk records={records} />
    </Suspense>
  );
}
