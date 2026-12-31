import "server-only";
import { createClient } from "@supabase/supabase-js";
export function euTestRegisterEnabled() {
  return process.env.VERCEL_ENV==="preview" &&
    process.env.VERCEL_GIT_COMMIT_REF==="legal/eu-de-at-consumer-law" &&
    /^whsec_[A-Za-z0-9_]+$/.test(process.env.STRIPE_WEBHOOK_SECRET_EU_TEST?.trim()??"");
}
export function euTestDb() {
  if(!euTestRegisterEnabled()) throw new Error("EU test register disabled");
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"");
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(url!=="https://ultlqjpjqnwkdqnvbfef.supabase.co" || !key) throw new Error("EU test database unavailable");
  return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
