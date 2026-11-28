# Kotoba collaboration

## Ownership

- `rsmaxord-io` owns curriculum, Japanese accuracy, assessment, and learning design.
- `wakohomma-stack` owns UI/UX, visual design, interaction, motion, audio, and responsive design.

Both leads coordinate changes to shared files, data contracts, lesson completion, or architecture in the relevant GitHub issue before editing. GitHub Issues and PRs are the shared development record.

## Workflow

1. Read [AGENTS.md](AGENTS.md) and the assigned issue. Record the scope, owner, branch, and active editing agent in the issue. Avoid publishing private workspace details or machine paths.
2. In the local clone, check `git status --short --branch`, `git worktree list`, and `git log @{upstream}..HEAD` when an upstream is configured. Confirm which sessions are active. Leave existing changes and unpublished commits in place. Fetch `origin` and reuse the issue branch and its existing isolated worktree where available. If T3 manages the worktree, reuse it there. Give each concurrent editing agent a separate issue, branch, and worktree. Agents may hand off a worktree after editing stops and its owner confirms the state.
3. Preserve the existing lessons, routes, stable lesson IDs, prerequisites, completion evidence, and browser-local progress. Keep the site free and registration-free. Confirm planned shared interface changes with the other lead before implementing them.
4. Run relevant existing checks and manual flows. Record the commands, results, checks skipped, and limitations in the PR. Check Japanese, translations, answer keys, and progression for course changes. Check mobile, keyboard, reduced motion, and saved progress for UI changes.
5. Push the issue branch and open a PR linking the issue. Use a plain issue link for partial work and a closing keyword only when the PR meets the issue's acceptance criteria. Resolve review conversations and obtain approval from the other collaborator before merging. Production changes go through reviewed PRs. Never push directly to `main`. Verify the public course after an approved release.
6. Use Backlog, Ready, In Progress, In Review, and Done for project status. Mark an issue Done when its acceptance criteria are met.

## IBM Bob

Assign Bob a scoped implementation, debugging, or testing task in its own worktree, or ask it to review a diff without editing. For each actual contribution, record the date, issue or PR, task, commit or review reference where available, and verified outcome or limitation. Keep evidence in the issue or PR and omit credentials, private workspace details, and transcripts. Human cross-review is required for integration.

## Initial pilot

- [#1](https://github.com/rsmaxord-io/kotoba-Japanese-Learning/issues/1) uses `course/foundation-pilot`.
- [#2](https://github.com/rsmaxord-io/kotoba-Japanese-Learning/issues/2) uses `ui/scroll-room-pilot`.

Start with the first two existing Foundation units. Agree on the data mapping and completion evidence before connecting the isolated UI prototype to lesson content.
