---
name: commit
description: Clean up, stage, and commit changes from the current session
disable-model-invocation: true
allowed-tools: Bash(git *), Bash(pnpm exec biome *), Bash(pnpm test), Bash(pnpm exec tsc *), Bash(gh *), Bash(node scripts/read-gh-issue.mjs *), Read, Edit, Write, Glob, Grep, AskUserQuestion
---

## Context

- Current git status: !`git status`
- Unstaged changes: !`git diff`
- Staged changes: !`git diff --cached`
- Current branch: !`git branch --show-current`
- Recent commits: !`git log --oneline -10`

## Your task

Review all changes made in this chat session, apply final touches, selectively stage them, verify the build, and commit — handling GitHub issues appropriately.

---

### Phase 1: Final Touches & Fixes

1. **Review the current chat history** to identify exactly which files and changes you made in this session
2. **Analyze the changes** for issues to address before committing:
   - **Experiments & leftovers**: Remove experimental code, debug statements, leftover code from trying different approaches
   - **Unfinished work**: Complete partially implemented features or add TODO comments if deferring
   - **Loose ends**: Remove unused imports, clean up temporary variables
   - **Code duplication**: Check if new code duplicates existing functionality
   - **Code formatting**: Run `pnpm exec biome check --write` on changed files
   - **Typos & minor bugs**: Fix obvious issues in the code you wrote
   - **Consistency**: Ensure naming and style match surrounding code
3. **Apply fixes** for any issues found
4. **Do NOT** expand scope beyond what was worked on — only polish the existing changes
5. **Gate**: If any non-trivial changes were made in this phase (logic changes, new code, behavioral fixes — not just formatting/import cleanup), pause and present a summary of what was changed and why using AskUserQuestion. The user can accept, request retesting, or reject before proceeding.

---

### Phase 2: Update Documentation

Review the session for documentation improvements. This phase has two concerns:

#### 2a. Session Learnings

- Review this session for non-obvious knowledge: surprises, multi-attempt solutions, doc-digging, gotchas, workarounds, constraints
- If learnings exist, determine where they belong:
  - **`.claude/rules/<topic>.md`** — for rules scoped to specific file types or areas
  - **`.claude/skills/<name>/SKILL.md`** — for workflow/tool-specific knowledge
  - **`CLAUDE.md`** — only for universal project rules that apply to every session
- Prefer the most specific location. Only add to CLAUDE.md if it's truly always-applicable.
- Each entry: the problem, the solution, why it's not obvious — keep it concise
- Skip silently if nothing was learned

#### 2b. Command, Skill & Rule Improvements

- Identify which commands, skills, and rules were used during this session
- Analyze how those artifacts performed empirically — were instructions clear, accurate, and complete?
- Check any other `.md` documentation read or modified during the session for staleness or inconsistencies
- Propose targeted improvements to skills (`SKILL.md`), rules (`.claude/rules/`), and commands based on empirical observations
- Prioritize artifacts used this session, but also flag stale docs encountered

**Gate**: Present all proposed documentation changes to user for approval before proceeding to staging.

---

### Phase 3: Selective Staging

6. **Analyze unstaged changes** (`git diff`) to see what's currently modified
7. **Analyze staged changes** (`git diff --cached`) to see what's already staged
8. **For each modified file**:
   - Read the current diff for that file
   - Determine which specific changes were made in this chat session
   - Use `git add -p <file>` to selectively stage only the relevant hunks/changes
   - If the entire file was modified in this session, use `git add <file>`
9. **Handle new files**:
   - If you created new files in this session, stage them with `git add <file>`
   - If there are untracked files you didn't create, leave them unstaged
10. **Verify staging**:
    - Run `git diff --cached` to review what was staged
    - Confirm that only changes from this chat session are staged
11. **Provide summary**:
    - List which files were staged
    - List which changes were intentionally left unstaged (if any)

**Important**:
- Be surgical and precise — only stage changes YOU made in THIS chat session
- If a file has mixed changes (some from this session, some not), use `git add -p` for line-by-line staging
- DO NOT stage changes you didn't make or aren't part of the current task
- If uncertain about a change, err on the side of NOT staging it and ask the user

---

### Phase 4: Verify, Commit & Issue Management

12. **Run verification** to ensure code compiles and tests pass:
    - `pnpm test`
    - `pnpm exec tsc --noEmit`
13. **If build or tests fail**, report the errors and DO NOT commit

#### 4a. Issue Analysis (MANDATORY — do this BEFORE writing the commit message)

14. **Search open GitHub issues**: `gh issue list --state open --limit 1000`
15. **For each open issue**, determine if the staged changes relate to it. When uncertain, use `node scripts/read-gh-issue.mjs <number>` to read the full issue scope.
16. **Categorize every related issue** into one of two tiers:
    - **Fully resolved** — the staged changes completely address the issue
    - **Partially addressed** — the staged changes make progress but do not fully resolve it
17. **At least one issue reference is expected.** If no issues relate to these changes, explicitly state so before proceeding — but this should be rare. Most work relates to at least one open issue.

#### 4b. Commit Message (MUST include issue references)

18. **Create commit message** following conventional commit format:
    - **Subject line**: concise summary of the change
    - **Body**: MUST include issue references for every related issue identified in step 16:
      - Fully resolved bugs: `Fixes #N`
      - Fully resolved features/tasks: `Closes #N`
      - Partially addressed: `Refs #N`
    - Issue references go in the commit body, one per line, NOT in the subject line
    - Example:
      ```
      feat: add label weight editing to context detail screen

      Closes #42
      Refs #38
      ```
19. **Execute** `git commit` with the generated message

#### 4c. Post-Commit Issue Actions (MANDATORY — do this AFTER every commit)

For **every** issue referenced in the commit message, you MUST perform the corresponding action. Do NOT skip this step.

20. **For fully resolved issues** (referenced with `Fixes` or `Closes`):
    - Add a comment: `gh issue comment <N> --body "Resolved in <commit-hash>. <1-sentence summary of what was done>."`
    - Remove the `in-progress` label if present: `gh issue edit <N> --remove-label in-progress`
    - Close the issue: `gh issue close <N>`
21. **For partially addressed issues** (referenced with `Refs`):
    - Add a progress comment: `gh issue comment <N> --body "Progress in <commit-hash>: <what was done>. Remaining: <what's left>."`
    - Remove the `in-progress` label if present: `gh issue edit <N> --remove-label in-progress`
    - Do NOT close the issue

**Important**:
- Only commit the currently staged changes. Do not modify the staging area in this phase.
- Always ensure build and tests pass before committing.
- Be thoughtful about which issues are truly addressed — don't close issues unless the changes fully resolve them.
- **Never skip step 4c** — every issue referenced in the commit MUST receive a comment. This is the most commonly skipped step and the reason issues get closed silently.

---

### Phase 5: Final Summary

After committing, output the following summary:

```
## Commit Summary

**Committed:** <hash> — <subject line>

**Files committed:**
- file1.ts — brief description of change
- file2.ts — brief description of change

**Not committed (left unstaged):**
- file3.ts — reason it was left out

**Issues affected:**
- Fixes #N — <title> — commented & closed
- Refs #N — <title> — progress comment added

Omit any section that has no entries (e.g., if all files were committed, omit "Not committed"). Always include the commit hash and subject line. For each issue listed, confirm the comment was posted (show the gh command output or link).
```
