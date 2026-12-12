---
name: handoff-session
description: Start a new OpenCode session in another repo or folder with a handoff prompt, so parallel work runs in its own session. Use when the user asks to spawn, start or open a new session for a task.
---

# Handoff session

1. Write the handoff prompt first and keep it self-contained:
   - Ticket ID and title, and how to read it
   - Current repo state: branch, merges in progress, what is committed or pushed.
   - The task, merge order with related PRs, and repos it must not touch.
   - End with: "Give me the result and a plan. Wait for my approval before committing, pushing or opening a PR."
2. Create the session in the target directory with `opencode api session.create` (OpenAPI operation; pass the directory as a param). Parse the JSON reply for the session ID. Create it once; check the reply before retrying, to avoid duplicate empty sessions.
3. Send the prompt with `opencode api session.prompt --param sessionID=<id> -d @<file>` or an inline JSON body. Write the prompt file to the scratchpad and confirm it exists before sending.
4. If the body shape is unclear, run `opencode api session.create --wizard` or read https://opencode.ai/docs instead of guessing.
5. Tell the user the session title. The desktop app cannot be switched to the session programmatically, and the user has no sidebar; they open it themselves.
6. Delete any empty duplicate sessions you created.
