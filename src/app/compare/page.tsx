import { Suspense } from "react";
import { getRecords } from "@/lib/archive/database";
import Comparison from "./query-view";
import "./compare.css";
import "./path.css";

export const metadata = {title:"Compare memories — The Galactic Memory"};
export default function ComparePage() {
  const records = getRecords().map(({id,title,category,slug,legacyId}) =>
    ({id,title,category,href:`/${category}/${slug}`,legacyId}));
  return <Suspense fallback={<main aria-busy="true">Loading comparison…</main>}>
    <Comparison records={records} />
  </Suspense>;
}
