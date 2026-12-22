# NEXUS VELOCITY — Multi-AI Development Handoff

## 1. Multi-AI Development Workflow & Responsibilities

NEXUS VELOCITY is developed across multiple specialized AI tools without permanent lock-in to any single coding environment. **GitHub is the canonical source of truth** for all project code, documentation, branches, commits, and releases.

| Role / Tool | Official Responsibility |
| :--- | :--- |
| **Claude** | Lead architect, planning, integration, and technical review. |
| **Replit** | Normal implementation engineer when available. |
| **Google AI Studio** | AI systems engineer and temporary implementation assistant when another coding tool is unavailable. |
| **Qwen** | Independent code reviewer and debugging assistant. |
| **Base44** | Optional companion website (`website/`) and administrative interfaces only. |
| **GitHub** | Canonical source of truth for project code, documentation, branches, commits, and releases. |

### Handoff Rules
1. **Never assume unpublished changes** from another AI session exist locally or remotely. Always work strictly from the latest committed GitHub state (or verified local commit if offline).
2. **Every handoff MUST identify all 9 mandatory fields:**
   - Repository
   - Branch
   - Base commit
   - Assigned task
   - Files changed
   - Tests performed
   - Test results
   - Limitations
   - Next action
3. Use `docs/ai-handoffs/HANDOFF_TEMPLATE.md` when archiving completed stage handoffs.

---

## 2. Active Handoff Record (Canonical GitHub Connection & Baseline)

- **Current Stage:** Stage 01 (`CONDITIONAL`), Stage 02 (`FAIL`), **Stage 02B (`BLOCKED`)**
- **Current Task Owner:** Google AI Studio (Canonical Git Baseline & Governance Engineer)
- **Repository:** `https://github.com/afeko055-dotcom/nexus-velocity-.git` (`origin` configured and tracking `origin/main`)
- **Branch:** `main`
- **Base Commit:** Remote `origin/main` at `fb96dccfa81c09889cecdb3747648418d577eb73` (`fb96dcc`, parent `c1cd771`); local `main` reconciles `fb96dcc` and local baseline `345ed9a6c9b000f00fe489e792da9f7141203b89` via merge commit `29b0662db429ea3939734f8362bf41fb35541c3d` *(Pre-restore history such as `bfc6ae6` was unavailable after container snapshot restore and was NOT recovered)*
- **Assigned Task:** Formally adopt `https://github.com/afeko055-dotcom/nexus-velocity-.git` as the single canonical repository, update all governance/architecture/handover docs, reconcile local `345ed9a` with remote `fb96dcc` without force-pushing or discarding history, verify `builds/*/.gitkeep` reproducibility, run full checks, and verify a clean remote clone without starting Stage 02B/03.
- **Files Changed:**
  - *Modified:* `.gitignore` (`.aistudio/` exclusion), `README.md`, `ARCHITECTURE.md`, `COMPLETED_FEATURES.md`, `STAGE_TRACKER.md`, `DECISIONS.md`, `AI_HANDOFF.md`, `KNOWN_BUGS.md`, `TEST_PLAN.md`, `docs/development/STAGE_01_SETUP.md`
  - *Restored & Reproducible via `init:dirs`:* `builds/development/.gitkeep`, `builds/releases/.gitkeep`
- **Tests Performed:** `npm run validate`, `npm run test:foundation`, `npm run lint`, `npm run build`, `git merge-base --is-ancestor`, `git ls-remote origin`, and clean remote `git clone https://github.com/afeko055-dotcom/nexus-velocity-.git` verification.
- **Test Results:** Local validation (`41/41`), foundation tests (`5/5`), lint (`tsc --noEmit`), and Vite build pass (`exit 0`). Clean remote clone (`fb96dcc`) passes `bun install --frozen-lockfile`, `npm run validate` (`41/41` with `builds/*/.gitkeep` auto-recreated by `prevalidate`), `npm run test:foundation` (`5/5`), `npm run lint`, and `npm run build`.
- **Limitations:**
  - Pre-restore Git commit history (`bfc6ae6`) was lost on snapshot restoration (`ENV-005`) and could not be recovered locally.
  - Non-interactive sandbox has no GitHub PAT or SSH key (`~/.ssh`, `~/.git-credentials`, `gh` absent); `GIT_TERMINAL_PROMPT=0 git push origin main` exits `128`, so publishing post-`fb96dcc` local commits (`12bd325`, `29b0662`, and doc finalization) requires AI Studio GitHub Sync or an authenticated push.
  - `ENV-004` (missing Godot 4, JDK, Gradle, Android SDK, physical Android device) keeps Stage 02 `FAIL` and Stage 02B `BLOCKED`.
- **Exact Next Action:** Sync the finalized governance docs to `https://github.com/afeko055-dotcom/nexus-velocity-.git` (`main`) via Google AI Studio GitHub Sync (or push `main` from an authenticated terminal to publish `29b0662`+ history), complete external Android `.apk` & hardware benchmarks (`ENV-004`), and obtain independent Stage 01/Stage 02 approval before Stage 02B.
