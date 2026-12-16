"use client";

import { useEffect, useState } from "react";
import { PageNotice } from "@/components/page-notice";

interface ApiKey {
  id: number;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

const maxNameLength = 40;

function shortDate(value: string): string {
  return new Date(`${value.replace(" ", "T")}Z`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function ApiKeysSection() {
  const [keys, setKeys] = useState<ApiKey[] | null>(null);
  const [name, setName] = useState("");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/api-keys")
      .then((response) => response.json() as Promise<{ keys: ApiKey[] }>)
      .then((loaded) => setKeys(loaded.keys))
      .catch(() => setError("API keys could not load. Reload the page to try again."));
  }, []);

  async function createKey() {
    setError(null);
    setCopied(false);
    const response = await fetch("/api/api-keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const body = (await response.json().catch(() => ({}))) as { error?: string; key?: string; apiKey?: ApiKey };
    if (!response.ok || !body.key || !body.apiKey) {
      setError(body.error ?? "The key could not be created. Try again.");
      return;
    }
    const created = body.apiKey;
    setKeys((current) => [...(current ?? []), created]);
    setNewKey(body.key);
    setName("");
  }

  async function removeKey(id: number) {
    const response = await fetch("/api/api-keys", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (response.ok) {
      setKeys((current) => (current ? current.filter((key) => key.id !== id) : current));
    }
  }

  async function copyKey() {
    if (!newKey) {
      return;
    }
    try {
      await navigator.clipboard.writeText(newKey);
      setCopied(true);
    } catch {
      setError("Copy did not work. Select the key and copy it by hand.");
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-line bg-panel p-5">
      <h2 className="font-display text-lg font-semibold">API keys</h2>
      <p className="text-sm text-muted">
        An API key lets an AI agent, such as Claude Code with the DOOMBOT skill, use your briefing, to-dos, chat and
        Doombots. It cannot see your settings, delete your account or approve actions. Anyone with the key can act as you,
        so keep it secret.
      </p>
      {error && <PageNotice tone="error">{error}</PageNotice>}
      {newKey && (
        <div className="flex flex-col gap-2 rounded-xl border border-doom px-3 py-3">
          <span className="text-sm font-semibold">Copy your new key now. DOOMBOT shows it only once.</span>
          <code className="break-all rounded-lg bg-raised px-2 py-1 text-sm">{newKey}</code>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => void copyKey()}
              className="h-9 rounded-xl bg-doom px-3 text-sm font-semibold text-canvas"
            >
              {copied ? "Copied" : "Copy key"}
            </button>
            <button
              type="button"
              onClick={() => setNewKey(null)}
              className="h-9 rounded-xl border border-line px-3 text-sm text-muted hover:text-ink"
            >
              Done
            </button>
          </div>
        </div>
      )}
      {keys && keys.length === 0 && <p className="text-sm text-muted">No API keys yet.</p>}
      <ul className="flex flex-col gap-2">
        {keys?.map((key) => (
          <li key={key.id} className="flex items-start justify-between gap-3 rounded-xl border border-line px-3 py-2">
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-sm font-semibold">{key.name}</span>
              <span className="text-sm text-muted">
                {key.prefix}… · made {shortDate(key.createdAt)} ·{" "}
                {key.lastUsedAt ? `last used ${shortDate(key.lastUsedAt)}` : "never used"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void removeKey(key.id)}
              className="shrink-0 rounded-lg px-2 py-1 text-xs text-muted hover:bg-raised hover:text-danger"
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-3 border-t border-line pt-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">Key name, such as the device or tool that uses it</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={maxNameLength}
            placeholder="Claude Code on my laptop"
            className="h-11 rounded-xl border border-line bg-transparent px-3 text-base outline-none placeholder:text-muted focus:border-doom md:text-[15px]"
          />
        </label>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void createKey()}
            disabled={name.trim().length === 0}
            className="h-10 rounded-xl bg-doom px-4 text-sm font-semibold text-canvas disabled:opacity-40"
          >
            Create key
          </button>
        </div>
      </div>
    </section>
  );
}
