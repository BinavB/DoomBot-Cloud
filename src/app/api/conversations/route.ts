import { NextResponse } from "next/server";
import { withUserOrApiKey } from "@/lib/auth/route";
import { createConversation, listConversations } from "@/lib/conversations";

export const GET = withUserOrApiKey(async () => NextResponse.json({ conversations: await listConversations() }));

export const POST = withUserOrApiKey(async () => NextResponse.json({ conversation: await createConversation() }, { status: 201 }));
