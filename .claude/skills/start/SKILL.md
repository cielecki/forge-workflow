---
name: start
description: Pick (or specify) a GitHub issue, self-assign it, and create an implementation plan
allowed-tools: Bash(git *), Bash(node scripts/read-gh-issue.mjs *), Bash(gh issue edit *), Bash(gh issue list *), Bash(gh api *), Read, Glob, Grep, AskUserQuestion, WebSearch, WebFetch, EnterPlanMode
---

## Your task

Start work on a GitHub issue. If an issue number is provided (`$ARGUMENTS`), use that. Otherwise, find a good candidate issue automatically.

### Step 0: Enter Plan Mode

If you are not already in plan mode, call the `EnterPlanMode` tool.

### Step 1: Pick an Issue (if none specified)

If `$ARGUMENTS` is empty or not a valid issue number:

1. Fetch open issues: `gh issue list --state open --limit 50 --json number,title,labels,assignees,body`
2. Filter and prioritize candidates:
   - **Best**: Assigned to the current user (`@me`) — these are pre-committed work
   - **Good**: Unassigned (no assignees) — available for anyone
   - **Skip**: Assigned to someone else, or labeled `in-progress`
3. Among viable candidates, assess which are **ready to implement** — clear requirements, no blocking questions, no dependency on other unfinished issues
4. Present the top 1-3 candidates to the user with a brief rationale for each, and ask which one to start (or confirm your top pick)

### Step 2: Claim the Issue

Before planning begins:

- Self-assign: `gh issue edit <number> --add-assignee @me`
- Add the `in-progress` label: `gh issue edit <number> --add-label "in-progress"`

### Step 3: Understand the Issue

Fetch full issue details: `node scripts/read-gh-issue.mjs <number>`

If cross-referenced issues or PRs exist, fetch those too to understand the full picture.

### Step 4: Research the Codebase

1. Identify all files, types, services, and components relevant to the issue
2. Read those files to understand the current implementation
3. Trace the data flow end-to-end for the affected functionality
4. Note any constraints, patterns, or conventions in the existing code

### Step 5: Ask Questions Before Deciding

For every non-trivial decision — UI choices, technical approach, architecture, library selection, data modeling, UX flows — use AskUserQuestion to ask the user before proceeding. Do not assume or guess preferences.

**Categories that require questions:**
- UI/UX: layout, colors, component style, interaction patterns, animations, responsive behavior
- Technical: framework choices, state management, API design, database schema, auth approach
- Architecture: file structure, separation of concerns, module boundaries
- Dependencies: which libraries/packages to use, version constraints
- Trade-offs: performance vs simplicity, build time vs runtime, etc.

**Always provide recommendations with your questions.** Do not just ask open-ended questions — research the options (search the web if needed) and present a recommendation with reasoning. Format as:
- The question / decision point
- 2-4 options with brief pros/cons
- Your recommended choice and why

**Batch related questions** when possible to avoid excessive back-and-forth, but do not skip questions to save time.

**When in doubt, ask.** It is always better to ask one too many questions than to make an assumption that leads to rework.
