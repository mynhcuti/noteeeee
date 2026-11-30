import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";

function getServerSecret(): Buffer {
  const raw =
    process.env.APP_ENCRYPTION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "dev-only-girlfriend-guide-fallback-secret-change-in-prod";
  return createHash("sha256").update(raw).digest();
}

/**
 * Hashes an application-level passcode for Locked Notes using salted scrypt.
 * Format: `scrypt:<saltHex>:<hashHex>`
 */
export function hashPasscode(passcode: string): string {
  const normalized = passcode.trim();
  if (normalized.length < 4) {
    throw new Error("Passcode must be at least 4 characters.");
  }
  const salt = randomBytes(16);
  const derived = scryptSync(normalized, salt, 64);
  return `scrypt:${salt.toString("hex")}:${derived.toString("hex")}`;
}

/**
 * Timing-safe verification of a Locked Note passcode.
 */
export function verifyPasscode(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const salt = Buffer.from(parts[1], "hex");
  const expected = Buffer.from(parts[2], "hex");
  const actual = scryptSync(passcode.trim(), salt, expected.length);
  if (actual.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(actual, expected);
}

/**
 * Encrypts sensitive strings (such as AI provider API keys) using AES-256-GCM.
 */
export function encryptSecret(plainText: string): string {
  const key = getServerSecret();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plainText, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return [
    "v1",
    iv.toString("base64url"),
    authTag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

/**
 * Decrypts AES-256-GCM encrypted server secrets.
 */
export function decryptSecret(cipherText: string): string | null {
  try {
    const parts = cipherText.split(".");
    if (parts.length !== 4 || parts[0] !== "v1") {
      return null;
    }
    const key = getServerSecret();
    const iv = Buffer.from(parts[1], "base64url");
    const authTag = Buffer.from(parts[2], "base64url");
    const encrypted = Buffer.from(parts[3], "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

export function maskApiKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (trimmed.length <= 6) {
    return "••••••";
  }
  return `••••••••${trimmed.slice(-4)}`;
}

export const UNLOCKED_NOTES_COOKIE = "gg_unlocked_notes";

interface UnlockedPayload {
  workspaceId: string;
  noteIds: string[];
  unlockedAll: boolean;
  exp: number;
}

/**
 * Signs an HTTP-only cookie payload storing unlocked note IDs for a bounded duration.
 */
export function signUnlockedSession(payload: UnlockedPayload): string {
  const json = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = createHmac("sha256", getServerSecret())
    .update(json)
    .digest("base64url");
  return `${json}.${sig}`;
}

export function verifyUnlockedSession(
  token: string | undefined,
  workspaceId: string
): UnlockedPayload | null {
  if (!token) return null;
  const [json, sig] = token.split(".");
  if (!json || !sig) return null;

  const expectedSig = createHmac("sha256", getServerSecret())
    .update(json)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(json, "base64url").toString("utf8")
    ) as UnlockedPayload;
    if (parsed.workspaceId !== workspaceId) return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Lightweight sliding-window rate limiter for sensitive server endpoints.
 */
const rateLimitBuckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const windowStart = now - windowMs;
  const existing = (rateLimitBuckets.get(key) ?? []).filter(
    (timestamp) => timestamp > windowStart
  );

  if (existing.length >= maxRequests) {
    const oldest = existing[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    rateLimitBuckets.set(key, existing);
    return { allowed: false, retryAfterSeconds };
  }

  existing.push(now);
  rateLimitBuckets.set(key, existing);
  return { allowed: true, retryAfterSeconds: 0 };
}
