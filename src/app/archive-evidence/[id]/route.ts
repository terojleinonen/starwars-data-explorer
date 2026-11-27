import { getRecordConnections, getSources } from "@/lib/archive/database";
import { getNavigationRecords } from "@/lib/archive/navigation-data";

export const dynamicParams = false;
export const dynamic = "force-static";
export function generateStaticParams() {
  return getNavigationRecords().map(({ id }) => ({ id }));
}
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { related, details } = getRecordConnections(id);
  const sourceIds = new Set(
    details.flatMap((link) => link.evidence.map((item) => item.sourceId)),
  );
  const sources = getSources()
    .filter((source) => sourceIds.has(source.id))
    .map(({ id, title, url }) => ({ id, title, url }));
  return Response.json({
    details,
    sources,
    neighbors: Object.fromEntries(
      related.map((link) => [link.id, link.evidence]),
    ),
  });
}
