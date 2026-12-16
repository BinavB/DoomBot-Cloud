import { describe, expect, it } from "vitest";
import { acceptsApiKey, readBearerKey } from "@/lib/auth/api-key-paths";
import { createApiKey, deleteApiKey, findApiKeySession, listApiKeys, maxApiKeys, readApiKeyName } from "@/lib/auth/api-keys";
import { runAsUser } from "@/lib/auth/context";
import { createGuestUser } from "@/lib/auth/guest";
import { upsertGoogleUser } from "@/lib/auth/users";
import { deleteUserData } from "@/lib/account-data";
import { queryRow } from "@/lib/database";

const zone = "Asia/Dubai";

async function newUser(sub: string) {
  const { user } = await upsertGoogleUser({ sub, email: `${sub}@example.com`, name: sub, picture: null });
  return user;
}

describe("API key routes", () => {
  it("reads only DOOMBOT bearer keys", () => {
    expect(readBearerKey("Bearer doom_abc")).toBe("doom_abc");
    expect(readBearerKey("bearer doom_abc")).toBe("doom_abc");
    expect(readBearerKey("Bearer other_abc")).toBeNull();
    expect(readBearerKey("doom_abc")).toBeNull();
    expect(readBearerKey(null)).toBeNull();
  });

  it("allows keys on agent routes and refuses account routes", () => {
    expect(acceptsApiKey("/api/todos")).toBe(true);
    expect(acceptsApiKey("/api/chat")).toBe(true);
    expect(acceptsApiKey("/api/bots/12/tasks")).toBe(true);
    expect(acceptsApiKey("/api/bots/12/routine/run")).toBe(true);
    expect(acceptsApiKey("/api/account/delete")).toBe(false);
    expect(acceptsApiKey("/api/account/export")).toBe(false);
    expect(acceptsApiKey("/api/api-keys")).toBe(false);
    expect(acceptsApiKey("/api/approvals")).toBe(false);
    expect(acceptsApiKey("/api/settings")).toBe(false);
    expect(acceptsApiKey("/api/bots/12")).toBe(false);
    expect(acceptsApiKey("/api/todos/extra")).toBe(false);
  });

  it("checks key names", () => {
    expect(readApiKeyName("  Laptop  ")).toBe("Laptop");
    expect(() => readApiKeyName("   ")).toThrow();
    expect(() => readApiKeyName("x".repeat(41))).toThrow();
    expect(() => readApiKeyName(5)).toThrow();
  });
});

describe("API keys", () => {
  it("makes a key that signs in as its owner and stores only a hash", async () => {
    const user = await newUser("key-owner");
    const { key, apiKey } = await runAsUser(user.id, zone, () => createApiKey("Laptop"));
    expect(key.startsWith("doom_")).toBe(true);
    expect(apiKey.prefix).toBe(key.slice(0, 12));
    const stored = await queryRow<{ key_hash: string }>("SELECT key_hash FROM api_keys WHERE id = ?", [apiKey.id]);
    expect(stored?.key_hash).not.toContain(key);
    expect((await findApiKeySession(key))?.user.id).toBe(user.id);
    expect(await findApiKeySession(`${key}x`)).toBeNull();
  });

  it("stops working when deleted, and only the owner can delete it", async () => {
    const owner = await newUser("key-delete-owner");
    const other = await newUser("key-delete-other");
    const { key, apiKey } = await runAsUser(owner.id, zone, () => createApiKey("Phone"));
    expect(await runAsUser(other.id, zone, () => deleteApiKey(apiKey.id))).toBe(false);
    expect(await findApiKeySession(key)).not.toBeNull();
    expect(await runAsUser(owner.id, zone, () => deleteApiKey(apiKey.id))).toBe(true);
    expect(await findApiKeySession(key)).toBeNull();
  });

  it("limits how many keys a person can have", async () => {
    const user = await newUser("key-limit");
    await runAsUser(user.id, zone, async () => {
      for (let index = 0; index < maxApiKeys; index += 1) {
        await createApiKey(`Key ${index}`);
      }
      await expect(createApiKey("One too many")).rejects.toThrow();
      expect(await listApiKeys()).toHaveLength(maxApiKeys);
    });
  });

  it("does not let a guest key sign in", async () => {
    const { user } = await createGuestUser();
    const { key } = await runAsUser(user.id, zone, () => createApiKey("Guest"));
    expect(await findApiKeySession(key)).toBeNull();
  });

  it("removes keys when the account is deleted", async () => {
    const user = await newUser("key-account-delete");
    const { key } = await runAsUser(user.id, zone, () => createApiKey("Laptop"));
    await deleteUserData(user.id);
    expect(await findApiKeySession(key)).toBeNull();
  });
});
