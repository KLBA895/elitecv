import { getEuLiveOriginMarket } from "@/lib/eu-live-guard";
import { quoteOrderSelection } from "@/lib/eu-live-order";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const market = getEuLiveOriginMarket(request.headers);
  const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
  if (!market) return reply({success:false},404);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply({success:false},415);
  try {
    const raw=await request.text();
    if (raw.length>16384) return reply({success:false},413);
    return reply({success:true,mode:"calculation-only",quote:quoteOrderSelection(market,JSON.parse(raw))});
  } catch { return reply({success:false},400); }
}
