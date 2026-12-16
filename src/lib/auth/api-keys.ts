import { createHash, randomBytes } from "node:crypto";
import { config } from "@/lib/config";
import { currentUserId } from "@/lib/auth/context";
import { apiKeyPrefix } from "@/lib/auth/api-key-paths";
import { guestSubPrefix, type Session } from "@/lib/auth/users";
import { queryRow, queryRows, runStatement } from "@/lib/database";
import { AgentError } from "@/lib/errors";

export const maxApiKeys = 5;
export const maxApiKeyNameLength = 40;
const shownPrefixLength = 12;
const lastUsedRefreshMinutes = 10;

export interface ApiKey {
  id: number;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

interface ApiKeyRow {
  id: number;
  name: string;
  prefix: string;
  created_at: string;
  last_used_at: string | null;
}

function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

function toApiKey(row: ApiKeyRow): ApiKey {
  return { id: row.id, name: row.name, prefix: row.prefix, createdAt: row.created_at, lastUsedAt: row.last_used_at };
}

export function readApiKeyName(value: unknown): string {
  const name = typeof value === "string" ? value.trim() : "";
  if (name.length === 0 || name.length > maxApiKeyNameLength) {
    throw new AgentError(`Name the key in up to ${maxApiKeyNameLength} characters.`);
  }
  return name;
}

export async function listApiKeys(): Promise<ApiKey[]> {
  const rows = await queryRows<ApiKeyRow>(
    "SELECT id, name, prefix, created_at, last_used_at FROM api_keys WHERE user_id = ? ORDER BY id",
    [currentUserId()],
  );
  return rows.map(toApiKey);
}

export async function createApiKey(name: string): Promise<{ key: string; apiKey: ApiKey }> {
  const userId = currentUserId();
  const count = await queryRow<{ total: number }>("SELECT COUNT(*) AS total FROM api_keys WHERE user_id = ?", [userId]);
  if ((count?.total ?? 0) >= maxApiKeys) {
    throw new AgentError(`You can have up to ${maxApiKeys} keys. Delete one first.`);
  }
  const key = apiKeyPrefix + randomBytes(32).toString("base64url");
  const row = await queryRow<ApiKeyRow>(
    `INSERT INTO api_keys (user_id, name, prefix, key_hash) VALUES (?, ?, ?, ?)
     RETURNING id, name, prefix, created_at, last_used_at`,
    [userId, name, key.slice(0, shownPrefixLength), hashKey(key)],
  );
  return { key, apiKey: toApiKey(row as ApiKeyRow) };
}

export async function deleteApiKey(id: number): Promise<boolean> {
  const row = await queryRow<{ id: number }>("DELETE FROM api_keys WHERE id = ? AND user_id = ? RETURNING id", [
    id,
    currentUserId(),
  ]);
  return row !== undefined;
}

export async function findApiKeySession(key: string): Promise<Session | null> {
  const row = await queryRow<{
    key_id: number;
    stale: number;
    id: number;
    email: string;
    name: string;
    picture: string | null;
    time_zone: string | null;
  }>(
    `SELECT k.id AS key_id, (k.last_used_at IS NULL OR k.last_used_at < datetime('now', ?)) AS stale,
            u.id AS id, u.email AS email, u.name AS name, u.picture AS picture, t.time_zone AS time_zone
     FROM api_keys k JOIN users u ON u.id = k.user_id
     LEFT JOIN user_timezones t ON t.user_id = u.id
     WHERE k.key_hash = ? AND u.google_sub NOT LIKE '${guestSubPrefix}%'`,
    [`-${lastUsedRefreshMinutes} minutes`, hashKey(key)],
  );
  if (!row) {
    return null;
  }
  if (row.stale === 1) {
    runStatement("UPDATE api_keys SET last_used_at = datetime('now') WHERE id = ?", [row.key_id]).catch(() => undefined);
  }
  return {
    user: { id: row.id, email: row.email, name: row.name, picture: row.picture, guest: false },
    timeZone: row.time_zone ?? config.timezone,
  };
}
