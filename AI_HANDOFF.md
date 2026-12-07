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
- **Stage 02 Evidence Work:** Reproducible GitHub Actions APK pipelines were added for the Three.js + Capacitor candidate and a minimal isolated Godot 4 candidate. The workflows are build/evidence infrastructure only and do not select or migrate the final runtime.
- **Current Task Owner:** Copilot SDK in VS Code (Stage 02 Evidence Pipeline Engineer)
- **Repository:** `https://github.com/afeko055-dotcom/nexus-velocity.git` (`origin` configured; verified empty remote prior to local baseline commit)
- **Branch:** `main`
- **Base Commit:** `fb96dcc` (`chore: configure repository foundation and artifacts`)
- **Assigned Task:** Establish reproducible Stage 02 Android CI build/evidence infrastructure for both viable runtime candidates; preserve engine neutrality and do not migrate `game/runtime/` or mark Stage 02 complete.
- **Files Changed:**
  - *Modified:* `AI_HANDOFF.md`, `STAGE_TRACKER.md`, `index.html`, existing Three.js candidate files, `tests/foundation/foundation.test.mjs`, and `tools/validation/validate-foundation.mjs`
  - *Added:* `.github/workflows/stage02-threejs-android.yml`, `.github/workflows/stage02-godot-android.yml`, isolated Godot 4 candidate files, and `docs/android/STAGE02_DEVICE_EVIDENCE_TEMPLATE.md`
- **Tests Performed:** `npm run validate`, `npm run test:foundation`, `npm run lint`, and `npm run build`.
- **Test Results:** Foundation validator passed 41/41, foundation tests passed 6/6, TypeScript type-check passed, and the Vite production build passed.
- **Limitations:**
  - The source changes in this handoff are CI infrastructure only; they do not constitute Android artifact or physical-device evidence.
  - `ENV-004` remains unresolved: this environment did not produce candidate APK/AAB artifacts or physical-device evidence.
  - The GitHub Actions workflows require authenticated repository execution and separate physical-device validation.
- **Exact Next Action:** Commit the verified source changes, run both Stage 02 workflows, archive APK SHA-256 hashes and build logs, test both candidates on a physical Android device, and complete `STAGE02_DEVICE_EVIDENCE_TEMPLATE.md` before any runtime recommendation or stage closure.
