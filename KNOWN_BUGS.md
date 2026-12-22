# NEXUS VELOCITY — Known Bugs & Verified Issues

> **Policy:** Record only **actual, observed bugs or verified environment limitations**. Never invent bugs, and never claim "zero bugs" without stating exact verification scope.

---

## Active Issues & Environment Limitations

| ID | Severity | Component | Description & Reproduction | Actual vs Expected | Workaround / Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ENV-005` | **High** | Prior Git History Unavailable After Snapshot Restore | `.git/` was stripped when the original workspace snapshot restored (`Nov 13 22:05`), leaving pre-restore commits (`bfc6ae6`) absent locally. | **Expected:** Full pre-restore local `.git` history (`bfc6ae6`).<br>**Actual:** Reconciled local baseline (`345ed9a`) with canonical `origin/main` (`https://github.com/afeko055-dotcom/nexus-velocity-.git`, `fb96dccfa81c09889cecdb3747648418d577eb73`) via `29b0662`; pre-restore `bfc6ae6` remains unrecovered. | **Mitigated (Preserved & Reconciled):** Connected to `https://github.com/afeko055-dotcom/nexus-velocity-.git` on `main` without fabricating prior commit history. |
| `ENV-004` | **Critical** | Android Toolchain & Device Hardware (Stage 02 Gate) | `which godot godot4 unity adb gradle sdkmanager java javac keytool android` exits `1` (none installed). No Android SDK, OpenJDK, Gradle, Godot 4, emulator, or physical Android hardware exists here. | **Expected:** Native Godot 4 & Android `.apk`/`.aab` build + physical Android GPU/touch/orientation verification.<br>**Actual:** Toolchain and device hardware unavailable. | **BLOCKED:** Cannot compile `.apk`/`.aab` or run Android GPU tests in sandbox. Must run on external workstation or CI runner with Android SDK 34+ & real Android hardware. |
| `ENV-001` | Medium | `npm install` Peer Dependency Conflict | On a clean copy (`node_modules` removed), `npm install` fails with `ERESOLVE` (`vite@8.3.8` optional peer `esbuild@"^0.27.0 \|\| ^0.28.0"` vs `esbuild@"^0.25.0"`). | **Expected:** Clean install exits `0`.<br>**Actual:** `npm install` exits `1`; `bun install --frozen-lockfile` exits `0`. | **Documented:** Updated `README.md` setup instructions to use `bun install --frozen-lockfile` or `npm install --legacy-peer-deps`. |
| `QA-01-001` | Medium | `builds/*/.gitkeep` Dropped on Snapshot Restore / Sync | Snapshot restore and AI Studio GitHub Sync omit `builds/development/.gitkeep` and `builds/releases/.gitkeep` (because `builds/development/*` is gitignored). | **Expected:** All 14 `game/*` and `builds/*` directories retain `.gitkeep` markers.<br>**Actual:** `builds/*` markers omitted on remote sync (`fb96dcc`). | **Repaired / Auto-Healed:** `prevalidate` / `init:dirs` (`ensure-directories.mjs`) automatically restores missing `builds/*/.gitkeep` markers. |
| `ENV-002` | Low | Canonical GitHub Remote (`origin`) | Local `origin` originally pointed to empty `nexus-velocity.git`, while AI Studio synced to `nexus-velocity-.git`. | **Expected:** `origin` matching canonical synced repo.<br>**Actual:** Updated `origin` to `https://github.com/afeko055-dotcom/nexus-velocity-.git` tracking `origin/main`. | **Resolved:** Confirmed canonical repo `afeko055-dotcom/nexus-velocity-` with user and updated local `origin` & docs. |
| `ENV-003` | Low | Remote Clean-Clone Verification | Clean remote `git clone` verification of `https://github.com/afeko055-dotcom/nexus-velocity-.git` (`fb96dcc`). | **Expected:** Clean clone installs, validates, tests, and builds cleanly.<br>**Actual:** Verified via fresh clone (`/tmp/nv-hyphen-clone`) with `bun install --frozen-lockfile`, `npm run validate`, `npm run test:foundation`, and `npm run build` all exiting `0`. | **Verified:** Remote clean clone passed (`builds/*/.gitkeep` auto-restored by `prevalidate`). |

---

## Verification Scope

- **Executed & Passed Locally & on Remote Clean Clone:** `npm run validate` (`41/41`), `npm run test:foundation` (`5/5`), `npm run lint` (`tsc --noEmit`), `npm run build` (`vite build`), clean remote `git clone` of `https://github.com/afeko055-dotcom/nexus-velocity-.git` (`fb96dcc`) with `bun install --frozen-lockfile`, and Stage 02 Three.js prototype in headless Chromium **SwiftShader** (`20–36 FPS`, zero JS/HTTP errors).
- **Failed / Not Tested:** `npm install` without `--legacy-peer-deps` (`ERESOLVE`), sandbox `git push` without GitHub PAT/SSH credentials (synced via AI Studio GitHub integration instead), Godot 4 compilation, Android `.apk`/`.aab` packaging, Android emulator, and physical Android device GPU/touch/orientation benchmarks (`NOT TESTED — ENV-004`).
