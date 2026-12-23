import "server-only";
const v = (k: string) => process.env[k]?.trim() || undefined;
export const env = {
  get databaseUrl() { return v("DATABASE_URL") ?? v("POSTGRES_URL"); },
  get supabaseUrl() { return v("SUPABASE_URL")?.replace(/\/$/, ""); },
  get supabaseKey() { return v("SUPABASE_SERVICE_ROLE_KEY"); },
  get supabaseBucket() { return v("SUPABASE_BUCKET") ?? "wardrobe"; },
  get gatewayUrl() { return v("STORAGE_GATEWAY_URL"); },
  get gatewaySecret() { return v("STORAGE_GATEWAY_SECRET"); },
  get anthropicKey() { return v("ANTHROPIC_API_KEY"); },
  get anthropicModel() { return v("ANTHROPIC_MODEL") ?? "claude-opus-5-6"; },
  get removeBgKey() { return v("REMOVE_BG_API_KEY"); },
  get weatherOn() { return v("WEATHER") !== "off"; },
  get demoOn() { return v("DEMO") !== "off"; },
  get supportEmail() { return v("SUPPORT_EMAIL"); },
  get dataDir() { return v("DATA_DIR") ?? ".data"; },
};
