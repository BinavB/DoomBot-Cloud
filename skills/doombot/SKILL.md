---
name: doombot
description: Use DOOMBOT, a personal AI agent, from this coding agent. Read or make today's briefing, list and change to-dos, ask DOOMBOT to triage mail or answer a question with the user's Google and Notion data, and list Doombots, give them tasks or run their routines. Use when the user mentions DOOMBOT, Doombots, their briefing, their to-dos, or asks to check their mail, calendar or schedule through DOOMBOT.
---

# DOOMBOT

DOOMBOT is a personal AI agent at a web address the user controls. This skill calls its API with the user's own API key.

## Source, licence and operator

- DOOMBOT is open source under the MIT licence: https://github.com/BinavB/DoomBot-Cloud (see the LICENSE file there).
- DOOMBOT is made by Binav B, the same creator as this skill. Each user runs their own copy. Nobody else operates it.
- This skill sends requests only to the DOOMBOT address the user sets. It does not contact any other service.

## Setup

The user needs two values in the environment:

- `DOOMBOT_URL`: the web address of their own DOOMBOT, such as `https://your-doombot.example.com`, with no slash at the end.
- `DOOMBOT_API_KEY`: a key that starts with `doom_`. The user makes it in DOOMBOT under Settings, API keys.

If either value is missing, stop and tell the user how to set it. Never ask the user to paste the key into the chat. Never print, log or save the key, and never put it in a URL.

Send every request with these headers:

```bash
curl -sS "$DOOMBOT_URL/api/todos" -H "Authorization: Bearer $DOOMBOT_API_KEY"
```

For a request with a body, also send `-H "Content-Type: application/json"`. A `401` answer means the key is wrong, deleted, or not allowed on that route. A `429` answer means the user sends messages too fast. Wait one minute before you try again.

## Briefing

- `GET /api/briefing` returns `{ briefing, topics }`. `briefing` is today's briefing, or `null` if DOOMBOT has not made one yet.
- `POST /api/briefing` makes a new briefing now and returns `{ briefing }`. It can take up to a minute.

## To-dos

- `GET /api/todos` returns `{ todos: [{ id, title, done }] }`.
- `POST /api/todos` with `{ "title": "..." }` adds a to-do. The title can have up to 200 characters.
- `PATCH /api/todos` with `{ "id": 3, "done": true }` or `{ "id": 3, "title": "..." }` changes a to-do.
- `DELETE /api/todos` with `{ "id": 3 }` deletes one to-do. Use `{ "done": true }` to clear all done to-dos. Ask the user before you delete.

## Chat, mail triage and questions

DOOMBOT can read the user's Gmail, Calendar, Drive and Notion when the user has connected them. Use chat for any request that needs that data, such as "Triage my unread mail" or "What is on my calendar tomorrow?".

1. Make or reuse an empty chat: `POST /api/conversations` returns `{ conversation: { id } }`.
2. Send the message: `POST /api/chat` with `{ "conversationId": "<id>", "message": "..." }`. The message can have up to 4000 characters.
3. The answer is a stream of `data:` lines, each one a JSON object. Use `curl -sS -N` to read it. Each object has a `type`:
   - `step`: a short note on what DOOMBOT is doing.
   - `token`: part of the reply text.
   - `done`: the full reply is in `reply`. `approvalsCreated` counts actions that wait for the user.
   - `error`: the text is in `error`.

Give the user the `reply` from the `done` event. If `approvalsCreated` is more than 0, tell the user to open DOOMBOT and approve or refuse the action there. This skill cannot approve actions. That is on purpose, so that an agent cannot send mail for the user.

`GET /api/conversations` lists the user's chats. `GET /api/chat?conversation=<id>` returns the messages of one chat.

## Doombots

Doombots are helper agents with their own instructions, memory and routines.

- `GET /api/bots` returns `{ bots: [...] }`. Each bot has an `id`, a `name`, a `routine` (or `null`) and an `activity` summary.
- `POST /api/bots/<id>/tasks` with `{ "instruction": "..." }` gives a Doombot a task. The instruction can have up to 2000 characters. The answer is `202` with the new `task`. The task runs in the background.
- `GET /api/bots/<id>/tasks` returns `{ tasks: [...] }`. Each task has a `status` and, when it ends, a `result`. Check again after some seconds to get the result.
- `POST /api/bots/<id>/routine/run` runs the Doombot's routine now.

## Suggestions

- `GET /api/suggestions` returns open to-do suggestions that DOOMBOT made from the user's mail and calendar.
- `POST /api/suggestions` makes new suggestions.

## What the key cannot do

The key cannot change settings, connect or disconnect apps, approve actions, export data or delete the account. For those, tell the user to open DOOMBOT in the browser.
