---
name: refine
description: Identify and fix low-hanging maintenance fruit — refactoring, dead code, upgrades, simplification
allowed-tools: Bash(git *), Bash(pnpm *), Bash(pnpm exec biome *), Bash(pnpm exec tsc *), Bash(pnpm test), Bash(wc *), Read, Edit, Write, Glob, Grep, AskUserQuestion, WebSearch, WebFetch
---

## Your task

Find and fix the highest-value, lowest-risk improvements in the codebase.

**Scope**: `$ARGUMENTS` (if provided — a file path, package name, concept like "error handling", or area like "API layer").

---

### Step 1: Scope & Survey

**If `$ARGUMENTS` is provided**, use it to narrow all discovery to that area.

**If no arguments**, use smart defaults to avoid boiling the ocean:
1. **High-churn files** — `git log --oneline --name-only -30 | grep -E '\.(ts|tsx|css)$' | sort | uniq -c | sort -rn | head -20` — focus on files that change often (they benefit most from cleanup)
2. **Recent activity** — `git log --oneline -20` — understand what areas are actively being worked on
3. **Limit scope** — pick the top 2-3 areas from churn analysis. Present to user which areas you'll focus on before proceeding.

---

### Step 2: Tool-Driven Discovery

Run these automated scans to find concrete issues. Each scan produces structured, actionable output — don't rely on reading random files.

#### 2a. Lint & Type Diagnostics
- `pnpm exec biome check . 2>&1 | head -100` — collect all current warnings (especially `noUnusedFunctionParameters`, cognitive complexity)
- `pnpm exec tsc --noEmit 2>&1 | head -50` — type errors
- Filter results to scope area if `$ARGUMENTS` was provided

#### 2b. Code Markers
- `grep -rn 'TODO\|FIXME\|HACK\|XXX\|DEPRECATED' --include='*.ts' --include='*.tsx' --include='*.css'` — find marked technical debt
- `grep -rn 'deprecated\|backward compat\|migration\|legacy' --include='*.ts' --include='*.tsx' -l` — find migration remnants

#### 2c. File Size & Complexity
- `find src/ -name '*.ts' -o -name '*.tsx' -o -name '*.css' | xargs wc -l | sort -rn | head -25` — large files (candidates for splitting)
- Files over 500 lines are decomposition candidates; over 300 lines deserve a look

#### 2d. Unused Exports & Dead Code
- For files in scope: read exports, then grep for their usage across the codebase
- Look for components/functions that are defined but never imported elsewhere

#### 2e. CSS Analysis (if scope includes UI)
- Check for duplicate CSS selectors or properties across files
- Look for hardcoded colors/spacing that should use CSS custom properties
- Identify CSS selectors with no matching component usage

---

### Step 3: Analyze & Categorize

From the discovery results, identify opportunities in these categories:

1. **Dead code** — unused exports, unreachable branches, orphaned CSS selectors, components that are defined but never rendered
2. **Component decomposition** — large components (500+ lines) that mix concerns; extract logical sub-components, custom hooks, or utility modules. Identify clear seam lines (e.g., a section of JSX with its own state, a reusable pattern repeated across files)
3. **Duplicate & generalization candidates** — similar code patterns across 3+ files that could share a common implementation; near-identical components that differ only in props; repeated CSS patterns that should be a shared class
4. **CSS cleanup** — orphaned selectors, hardcoded values that should use CSS variables, overly specific selectors, duplicate properties, large CSS files that could be split to match component boundaries
5. **Inconsistencies** — naming convention violations, pattern divergence between similar modules, documentation vs code mismatches
6. **Simplification** — over-engineered abstractions, wrapper functions that add no value, verbose patterns replaceable with simpler APIs, unnecessary indirection
7. **Outdated dependencies** — deprecated APIs still in use, packages with breaking changes available

---

### Step 4: Present Findings

- **Cap at 15 findings** — more than that is overwhelming. Rank by impact-to-effort (quick wins first).
- Group by category
- For each finding:
  - **What**: one-line description
  - **Where**: file path and line range
  - **Fix**: what the change looks like (extract component, delete code, rename, etc.)
  - **Effort**: trivial (< 5 min) / small (5-15 min) / medium (15-30 min)
  - **Risk**: safe (no behavior change) / low (behavior-preserving refactor) / moderate (needs testing)
- Present via AskUserQuestion — let the user pick which items to tackle

---

### Step 5: Execute

For each approved change:

1. **Make the change** — one logical change at a time
2. **Verify incrementally**:
   - `pnpm exec biome check --write` on changed files
   - `pnpm exec tsc --noEmit`
3. **If a change breaks something**, revert it and move to the next item rather than spiraling

---

### Step 6: Final Verification

- `pnpm test`
- `pnpm exec tsc --noEmit`
- Summarize: what was changed, what was skipped, what remains for future sessions

---

**Philosophy:** Find the highest-value, lowest-risk improvements. Don't refactor for refactoring's sake — every change should make the codebase measurably cleaner or simpler. Prefer deleting code over adding it. Prefer small, safe changes over ambitious restructuring.
