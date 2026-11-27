import { getNeighborhood } from "@/lib/archive/graph-chunks";
import { getNavigationRecords } from "@/lib/archive/navigation-data";

export const dynamicParams = false;
export function generateStaticParams() {
  return getNavigationRecords().map(({ id }) => ({ id }));
}
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const chunk = getNeighborhood(id);
  return chunk ? Response.json(chunk) : new Response(null, { status: 404 });
}
export const dynamic = "force-static";
