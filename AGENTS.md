# vim-quest

> Instructions for any coding agent (Devin, Claude Code subagents) working in this repo.

## What this is
A free, offline browser game that teaches Vim by playing: every input is a real Vim keystroke.

- **Kind:** learn   (resume = polished portfolio piece · learn = teaching project, explain as you go · tool = something Rushabh actually uses · explore = spike / research)
- **Owner:** Rushabh (CMU). Built by Claude Code.

## Ground rules
- Work on a feature branch and open a PR against `main`. Never push to `main` directly.
- One PR per brief / milestone. Keep PRs reviewable (< ~600 changed lines when possible).
- Every PR must: pass CI, include/update tests for new behaviour, update README if usage changed.
- In the PR description include: summary, how you tested it (exact commands + results), screenshots for UI, known limitations / follow-ups.
- If the brief is ambiguous, make a reasonable choice, note it in the PR under "Decisions", and keep going. Only stop to ask when blocked.
- Don't add secrets to the repo. Ask for them via session secrets.
- For `learn` projects: write clear comments explaining *why*, and add a `docs/LEARNING.md` section for each concept introduced.

## Commands
<!-- keep these up to date: Devin and CI rely on them -->
- install: `npm ci`
- test:    `npm test`
- lint:    `npm run lint`
- run:     `npm run dev`
- e2e:     `npm run e2e` (serves the build on port 4173; stop any old preview first)
- after changing a trek: `ONLY=5-4 npm run golf` to refresh its solution

## Layout
- `docs/PLAN.md` — milestones and status (orchestrator keeps this current)
- `src/engine/` — Vim engine wrapper · `src/content/` — units, levels, skills · `src/game/` — rules, save, drills · `src/ui/` — screens
- `scripts/practice.mjs`, `practice/` — exercises for real vim
