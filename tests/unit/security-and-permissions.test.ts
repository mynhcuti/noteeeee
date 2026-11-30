import { describe, expect, it } from "vitest";
import {
  checkRateLimit,
  decryptSecret,
  encryptSecret,
  hashPasscode,
  maskApiKey,
  signUnlockedSession,
  verifyPasscode,
  verifyUnlockedSession,
} from "@/lib/security/crypto";

describe("Security, Passcode Hashing, Secret Encryption & Rate Limiting", () => {
  it("hashes locked-note passcodes with unique salts and verifies timing-safely", () => {
    const h1 = hashPasscode("27112024");
    const h2 = hashPasscode("27112024");
    expect(h1).not.toBe(h2);
    expect(h1.startsWith("scrypt:")).toBe(true);
    expect(verifyPasscode("27112024", h1)).toBe(true);
    expect(verifyPasscode("wrong-code", h1)).toBe(false);
  });

  it("rejects passcodes shorter than 4 characters", () => {
    expect(() => hashPasscode("123")).toThrow();
  });

  it("encrypts and decrypts AI API keys with AES-256-GCM and rejects tampered ciphertext", () => {
    const secret = "AIzaSyExampleServerOnlySecretKey12345";
    const cipher = encryptSecret(secret);
    expect(cipher).not.toContain(secret);
    expect(decryptSecret(cipher)).toBe(secret);

    const tampered = `${cipher.slice(0, -3)}XYZ`;
    expect(decryptSecret(tampered)).toBeNull();
    expect(maskApiKey(secret)).toBe("••••••••2345");
  });

  it("signs unlocked note sessions scoped to workspace and rejects expired/forged tokens", () => {
    const wsId = "11111111-1111-1111-1111-111111111111";
    const otherWs = "22222222-2222-2222-2222-222222222222";
    const token = signUnlockedSession({
      workspaceId: wsId,
      noteIds: ["note-1"],
      unlockedAll: false,
      exp: Date.now() + 60_000,
    });

    const verified = verifyUnlockedSession(token, wsId);
    expect(verified?.noteIds).toEqual(["note-1"]);
    expect(verifyUnlockedSession(token, otherWs)).toBeNull();
    expect(verifyUnlockedSession(`${token}tampered`, wsId)).toBeNull();

    const expired = signUnlockedSession({
      workspaceId: wsId,
      noteIds: ["note-1"],
      unlockedAll: false,
      exp: Date.now() - 1000,
    });
    expect(verifyUnlockedSession(expired, wsId)).toBeNull();
  });

  it("enforces sliding-window rate limits accurately", () => {
    const bucket = `test-bucket-${Date.now()}`;
    expect(checkRateLimit(bucket, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(bucket, 2, 10_000).allowed).toBe(true);
    const blocked = checkRateLimit(bucket, 2, 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });
});
