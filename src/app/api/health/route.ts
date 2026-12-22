export const dynamic = "force-dynamic";

// No database query on purpose: a short database fault must not restart healthy tasks.
export function GET(): Response {
  return Response.json({ status: "ok" });
}
