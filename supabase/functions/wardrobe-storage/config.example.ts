/**
 * Copy to config.ts and paste the hash of a long random secret:
 *   SECRET=$(openssl rand -hex 32); printf %s "$SECRET" | sha256sum; echo "STORAGE_GATEWAY_SECRET=$SECRET"
 */
export const SECRET_SHA256 = "";
