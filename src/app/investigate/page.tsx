import { Suspense } from "react";
import { getRecords } from "@/lib/archive/database";
import MemoryNetwork from "./query-view";
import "./network.css";

export const metadata = {
  title: "Follow the connections — The Galactic Memory",
};
export default function Page() {
  const records = getRecords().map(
    ({ id, title, category, slug, summary, connectionCount, continuity }) => ({
      id,
      title,
      category,
      slug,
      summary,
      connectionCount,
      continuity,
    }),
  );
  return (
    <Suspense fallback={<main aria-busy="true">Loading…</main>}>
      <MemoryNetwork records={records} />
    </Suspense>
  );
}
