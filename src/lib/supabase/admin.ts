import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

type AdminClient = SupabaseClient<Database>;

let adminClient: AdminClient | null = null;

function getSupabaseAdmin(): AdminClient {
  if (adminClient) return adminClient;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseSecretKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseSecretKey) {
    throw new Error(
      "Supabase Admin configuration missing. " +
      "Configure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  adminClient = createClient<Database>(
    supabaseUrl,
    supabaseSecretKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );

  return adminClient;
}

export const supabaseAdmin = new Proxy(
  {} as AdminClient,
  {
    get(_target, property) {
      const client = getSupabaseAdmin();
      const value = Reflect.get(client, property, client);

      return typeof value === "function"
        ? value.bind(client)
        : value;
    },
  }
);