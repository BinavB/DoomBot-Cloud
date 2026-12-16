import { NextResponse } from "next/server";
import { createApiKey, deleteApiKey, listApiKeys, readApiKeyName } from "@/lib/auth/api-keys";
import { currentUserIsGuest } from "@/lib/auth/context";
import { withUser } from "@/lib/auth/route";
import { AgentError } from "@/lib/errors";
import { readBody } from "@/lib/http";

export const GET = withUser(async () => NextResponse.json({ keys: await listApiKeys() }));

export const POST = withUser(async (request: Request) => {
  if (currentUserIsGuest()) {
    return NextResponse.json({ error: "Sign in with Google to create API keys." }, { status: 403 });
  }
  const body = await readBody<{ name?: unknown }>(request);
  try {
    return NextResponse.json(await createApiKey(readApiKeyName(body?.name)), { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof AgentError ? error.message : "The key could not be created." },
      { status: 400 },
    );
  }
});

export const DELETE = withUser(async (request: Request) => {
  const body = await readBody<{ id?: unknown }>(request);
  if (!body || typeof body.id !== "number") {
    return NextResponse.json({ error: "Send a numeric id." }, { status: 400 });
  }
  if (!(await deleteApiKey(body.id))) {
    return NextResponse.json({ error: "That key does not exist." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
});
