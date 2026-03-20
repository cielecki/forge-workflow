# Project Instructions

## Communication

Most user prompts are **voice-transcribed** (speech-to-text). Transcription errors are common — odd words, homophones, missing punctuation, or slightly garbled phrasing. If a prompt contains a word or phrase that doesn't make sense in context, seems like a mishearing, or is ambiguous, **ask the user to clarify** before proceeding. Don't guess at intent when the meaning isn't clear.

## Linting & Formatting

- **Biome** is the sole linter and formatter. Config in `biome.json` at repo root.
- **Verification after editing**:
  ```bash
  pnpm exec biome check .                # lint + format (auto-fixes with --write)
  pnpm exec tsc --noEmit                 # type check
  ```
  Use `pnpm exec` instead of `npx` to avoid npm warnings about unknown pnpm config.
- **Pre-commit hook**: Husky runs lint-staged (biome check --write) and `pnpm test`.
- **Claude post-edit hook**: `.claude/hooks/post-edit-biome.sh` runs biome check after every Write/Edit.

## Testing

- **Unit tests**: `pnpm test` runs Vitest.
- **Watch mode**: `pnpm test:watch` re-runs on file changes.
- **Test files**: Co-located with source as `*.test.ts`.
- **After logic changes**: Run `pnpm test` to verify nothing broke.

## Scripts

- `node scripts/read-gh-issue.mjs <issue-number>` — Fetches issue details, comments, cross-references, and timeline events from GitHub.

## Skills

Invoke with `/skill-name`:
- `/start` — Pick (or specify) a GitHub issue, self-assign it, and plan implementation
- `/commit` — Final touches, selective staging, build verification, issue management
- `/refine` — Codebase maintenance, dead code, simplification
