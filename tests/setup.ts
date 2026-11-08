import { config } from "dotenv";

// Integration tests read real Supabase / Gemini credentials from .env.local (or .env.test).
config({ path: ".env.test", quiet: true });
config({ path: ".env.local", quiet: true });
