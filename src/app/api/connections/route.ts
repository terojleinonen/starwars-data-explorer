import { categoryKeys, type Category } from "@/lib/archive/types";

const uncached = { "Cache-Control": "no-store" };

export function GET(request: Request) {
  const params = new URL(request.url).searchParams,
    category = params.get("category"),
    slug = params.get("slug");
  if (
    params.size !== 2 ||
    !categoryKeys.includes(category as Category) ||
    !slug ||
    slug.length > 200
  )
    return Response.json({ error: "Invalid record" }, { status: 400, headers: uncached });
  if (!/^[a-z0-9-]+$/.test(slug))
    return Response.json({error:"Record not found"}, {status:404, headers:uncached});
  // Older clients can follow this relative redirect to the same prebuilt JSON.
  return new Response(null, {status:307, headers:{
    Location: `/api/connections/${category}/${slug}`,
    "Cache-Control":"public, max-age=0, must-revalidate",
    "Vercel-CDN-Cache-Control":"public, s-maxage=86400",
  }});
}
