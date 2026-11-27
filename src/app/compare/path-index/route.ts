import { getRecords, getRelatedIndex } from "@/lib/archive/database";

export const dynamic = "force-static";
export function GET() {
  const records = getRecords();
  const adjacent = getRelatedIndex(records);
  const entries = records.map(({id}) => {
    const links = (adjacent.get(id) ?? []).slice().sort((a,b) =>
      a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
    return [id, links.map(link => [link.id,Number(link.reviewStatus === "verified")])];
  });
  return Response.json(Object.fromEntries(entries));
}
