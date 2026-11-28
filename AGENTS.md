# Kotoba agent instructions
Codex, Claude, and IBM Bob: read [CONTRIBUTING.md](CONTRIBUTING.md) and the assigned GitHub issue before editing. Kotoba is an existing free Japanese-learning site with browser-local progress. Preserve existing routes, 550 lessons, stable IDs, prerequisites and learning evidence unless an explicitly approved migration is in scope.
- One issue, one owner, one branch and one isolated worktree per active editing agent. Never edit another agent's worktree or push directly to main.
- Course/content lead: rsmaxord-io. UI/UX/design lead: wakohomma-stack. Coordinate changes to shared files, data contracts and completion logic before editing.
- Inspect existing code and tests before implementation. Keep changes small. Do not invent learning evidence, curriculum coverage, asset licenses or test results.
- Run relevant checks and record results and limitations in the PR. For UI changes check mobile, keyboard, reduced motion, and saved progress. For content changes check Japanese, translations, answer keys and progression.
- No secrets, learner data, paid assets, production deployment or unrelated changes. Follow the IBM Bob evidence workflow in CONTRIBUTING.md.
