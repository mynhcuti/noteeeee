<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Finish each change

The user authorizes automatic checks, commits and pushes to `origin/main` in this repository after each completed editing task. Follow this workflow unless the user requests otherwise.

1. Review the diff and sync with the latest `origin/main`. Preserve unrelated edits and remote commits. Never force-push.
2. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. For changes to Cloudflare packaging, run `npm run build:cloudflare` in place of the regular build. Run relevant end-to-end tests for affected flows.
3. Stage only the intended changes. Check `git diff --cached --check` and review the staged diff for secrets and generated files. Fix failures and rerun affected checks before pushing. If blocked, report the failure and what remains unpushed.
4. Commit with a descriptive message and push to `origin/main` without asking for routine confirmation. Confirm the commit reached GitHub and report the checks and commit link. Cloudflare Workers Builds automatically deploys pushes to `main`.
