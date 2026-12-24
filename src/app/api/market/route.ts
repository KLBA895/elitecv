import { resolveRequestMarketConfig } from "@/lib/market-request";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  // Temporary diagnostic route. No production domain changes or sales.
  if (process.env.NODE_ENV !== "development") {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const simulatedHost = new URL(request.url).searchParams.get("host");
  const actualHost = request.headers.get("host");
  const inspectedHeaders = simulatedHost === null
    ? request.headers
    : { get: (name: string) => name.toLowerCase() === "host" ? simulatedHost : null };
  const result = resolveRequestMarketConfig(inspectedHeaders);

  return Response.json(
    {
      mode: simulatedHost === null ? "actual-request" : "simulation-only",
      host: simulatedHost ?? actualHost,
      recognized: result !== null,
      config: result,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
