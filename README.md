# forge-workflow

Claude Code workflow template with battle-tested skills for issue tracking, commits, and codebase maintenance.

## What's included

### Skills (invoke with `/skill-name` in Claude Code)

- **`/start`** — Pick (or specify) a GitHub issue, self-assign it, enter plan mode, research the codebase, and ask clarifying questions before implementation
- **`/commit`** — Review session changes, apply final touches, selectively stage, verify build/tests, commit with GitHub issue references, and post issue comments
- **`/refine`** — Find low-hanging maintenance improvements via automated scans (lint, types, dead code, complexity), present findings ranked by impact-to-effort, and execute approved changes

### Tooling

- **Biome** — Linter and formatter (single tool, no ESLint/Prettier)
- **Husky + lint-staged** — Pre-commit hook runs Biome and tests
- **Post-edit hook** — Claude Code automatically runs Biome check after every file edit
- **GitHub issue script** — `node scripts/read-gh-issue.mjs <number>` fetches full issue details with timeline

### MCP Servers

- **context7** — Up-to-date library documentation lookup
- **playwright** — Browser automation for testing

## Setup

1. **Use as template** — Click "Use this template" on GitHub, or:
   ```bash
   gh repo create my-project --template cielecki/forge-workflow --clone
   cd my-project
   ```

2. **Install dependencies**:
   ```bash
   pnpm install
   ```

3. **Verify everything works**:
   ```bash
   pnpm test              # runs vitest
   pnpm run lint          # runs biome check
   pnpm exec tsc --noEmit # type checks
   ```

4. **Start building** — Replace `src/index.ts` with your code and update `package.json` as needed.

## Adapting to your project

### Multiple TypeScript configs

If your project uses multiple `tsconfig` files (e.g., monorepo with separate web/node configs), update the `/commit` and `/refine` skills to run `tsc --noEmit` against each config.

### Additional skills

Add new skills by creating `.claude/skills/<name>/SKILL.md`. See existing skills for the frontmatter format.

### Additional rules

Add context-specific rules in `.claude/rules/<topic>.md` for patterns that should auto-load when editing certain file types.

## File structure

```
.claude/
  settings.json          # Permissions, hooks
  hooks/
    post-edit-biome.sh   # Biome check after Write/Edit
  skills/
    start/SKILL.md       # Issue → plan workflow
    commit/SKILL.md      # Stage → verify → commit workflow
    refine/SKILL.md      # Maintenance discovery workflow
scripts/
  read-gh-issue.mjs      # GitHub issue fetcher
  gh-helpers.mjs         # Shared GitHub CLI helpers
src/
  index.ts               # Your code here
  index.test.ts          # Your tests here
biome.json               # Biome config
CLAUDE.md                # Project instructions for Claude
```

## License

MIT
