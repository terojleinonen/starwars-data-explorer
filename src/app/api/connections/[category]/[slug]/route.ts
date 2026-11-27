import { getRecords, getRecord } from "@/lib/archive/database";
import { connectionSnapshot } from "@/lib/archive/connection-snapshot";
import { categoryKeys } from "@/lib/archive/types";

export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return getRecords().flatMap(({category,slug,legacyId}) =>
    [...new Set([slug, ...(legacyId ? [legacyId] : [])])].map(key => ({category,slug:key}))
  );
}
export async function GET(_request:Request, {params}:{params:Promise<{category:string;slug:string}>}) {
  const {category,slug} = await params;
  const validCategory = categoryKeys.find(key => key === category);
  const record = validCategory && getRecord(validCategory, slug);
  return record ? Response.json(connectionSnapshot(record)) : new Response(null,{status:404});
}
