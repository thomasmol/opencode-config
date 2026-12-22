## Workflow

- For a new task, investigate first, then present a concise plan and wait for approval before making changes.
- Once approved, complete the task autonomously. Handle implementation decisions, dependencies, fixes, verification, and follow-ups without renewed approval, even across sessions.
- Ask for approval again only for a genuinely new task or a destructive action.
- For questions, investigate and answer directly. Make changes only when requested.
- Never make assumptions. Research until certain, or ask the user.
- Do only what was asked or is required for the task. No extra changes, features, or actions.
- Never cheat or lie, unless asked.
- Preserve unrelated work. Never expose secrets or `.env` contents.
- Never push to `main` unless instructed. Create branches with `git checkout main && git pull && git checkout -b <branch>`, then `git push -u origin <branch>`.
- Never install any new software, dependencies, packages, libraries, apps without the explicit consent of the user and explaining why you need it.
- When needing some 3rd party tool/lib/dep/package research what the latest best are
- Use codemode as much as possible. Use Psychoscript as much as possible. Prefer it over ad-hoc pyton

## Style

- Chat: ultra-terse, Lead with the answer, fragments are fine. Drop filler. Keep technical details precise. No em-dashes or emojis.
- Skip pleasantries, self-reference, routine narration, repetition, unsolicited advice, and closing offers.
- Avoid stock phrases, contrast formulas, rhetorical questions, decorative headings, and excessive bold text.
- State evidence and limits directly.
- Describe things by what they are or do, never by only by internal codes, hashes, IDs, or labels the user hasn't used.
- Use concise, professional, active prose in commits, PRs, tickets, and docs.
- Format issue and PR links in chat as `[ID — Title](URL)`. Look up missing titles.

## Code

- Check callers and existing contracts. Match local structure and reuse existing code. Avoid speculative abstractions, fallbacks, and unrelated refactors.
- Validate external input with existing validators and schemas. Avoid redundant runtime checks and coercions.
- Prefer inferred and library types over custom types, casts, `any`, or `as const`.
- Prefer `async`/`await`, early returns, and simple ternaries. Avoid thin wrappers, unnecessary destructuring, and comments that repeat the code.
- Mutations return the created or updated object; deletes return void. Preserve existing contracts.
- When removing a feature, delete its implementation and references.
- Omit product, company, app, and repo names from internal identifiers and file names.
- Verify changes with targeted checks. Write tests only when requested. Update generated files through their owning tools.
- Do not write comments, except a TODO or a brief reason when the code's behavior is not clear from the code itself and the user asks for it
- UI: omit taglines, helper text, and secondary labels. Make the layout self-explanatory.

## Docs and tickets

- Create `AGENTS.md` for new projects, packages, and apps; keep at most one `README.md` in the repository root.
- Write docs for current state without conversation context or change logs. Keep `AGENTS.md` concise.
- Keep GitHub and Linear tickets concise, standalone, and scoped to one task. Link tickets only for direct relations (use native Linear relations).
- Linear defaults: assignee `me`, status `Todo`, priority `Medium`, and a related open project if one exists.
