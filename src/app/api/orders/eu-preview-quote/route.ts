import { getMarketFromHost } from "@/lib/markets";
import { euPreviewOrigin } from "@/lib/eu-preview-guard";
import { quoteOrderSelection } from "@/lib/eu-preview-order";
export const dynamic = "force-dynamic";
function reply(data: unknown,status = 200) {
  return Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
}
export async function POST(request: Request) {
  const origin = euPreviewOrigin(request.headers);
  if (!origin) return reply({success:false,error:"Not found"},404);
  if (request.headers.get("origin") !== origin) return reply({success:false,error:"Invalid origin"},403);
  const market = getMarketFromHost(new URL(request.url).searchParams.get("host"));
  if (market !== "DE" && market !== "AT") return reply({success:false,error:"EU market required"},400);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply({success:false,error:"JSON required"},415);
  try {
    const raw = await request.text();
    if (raw.length > 16384) return reply({success:false,error:"Request too large"},413);
    const quote = quoteOrderSelection(market,JSON.parse(raw));
    return reply({success:true,mode:"calculation-only",marketSource:"eu-preview",quote});
  } catch {
    return reply({success:false,error:"Ungültige Bestellauswahl."},400);
  }
}
