"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { supabasePublicKey, supabaseUrl } from "./keys";

let client: ReturnType<typeof createBrowserClient<Database>> | null = null;

export function supabaseBrowser() {
  if (client) return client;
  client = createBrowserClient<Database>(
    supabaseUrl()!,
    supabasePublicKey()!,
  );
  return client;
}
