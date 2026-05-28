# FFPL Project Audit
**Date:** 2026-05-27
**Repos:** `AERProductions/ffpl` (main/dev) + `AERProductions/ffpl-server` (production)
**Remote:** `https://github.com/AERProductions/ffpl.git` (origin/main at `d8e7857`)

---

## 1. PocketBase Consolidation — DONE

Both instances now share an identical 30-collection schema.

| Instance | Path | Collections |
|---|---|---|
| Main (dev) | `Formula Front Pro League/pocketbase/` | 30 |
| Server (prod) | `ffpl-server/pocketbase/` | 30 |

**Synced today:**
- Main received 6 from Server: `chips_wallets`, `event_modifiers`, `grand_prix_packages`, `koth_queue`, `prize_pools`, `sponsor_badges`
- Server received 5 from Main: `commissioners`, `league_sponsors`, `pilot_color_packs`, `pilot_sponsor_badges`, `sponsorship_applications`

Admin credentials: configured in PocketBase _superusers table (not documented in repo)

---

## 2. Backend Code Sync — DONE

All production-critical backend files have been ported from `ffpl-server` to the main repo.

### Ported files (13 new backend files + server_test.go)

| File | Purpose | Status |
|---|---|---|
| `baseline_verifier.go` + `_test.go` | Stable-region tamper detection | ✅ Ported |
| `cross_region.go` + `_test.go` | US/EU → JP part ID mapping | ✅ Ported |
| `jp_anticheat.go` + `_test.go` | JP-specific anticheat engine | ✅ Ported |
| `us_anticheat.go` + `_test.go` | US/EU anticheat engine | ✅ Ported |
| `e2e_issue_submit_test.go` | End-to-end issue/submit flow | ✅ Ported |
| `e2e_tamper_test.go` | End-to-end tamper detection | ✅ Ported |
| `inject_extract_test.go` | Inject/extract roundtrip tests | ✅ Ported |
| `match_token_test.go` | HMAC match token tests | ✅ Ported |
| `unified_anticheat_test.go` | Unified tamper tests across regions | ✅ Ported |
| `server_test.go` (root) | HTTP handler integration tests | ✅ Ported |

### Reconciled divergences

| File | Changes |
|---|---|
| `server.go` | Added anticheat init, `handleIssueMatch`, `handleSubmitMatch`, extra PB URLs, anti-padding rules |
| `match_runner.go` | Added `jpStatStride`/`jpStatTableBase`, exported `FetchLoadout` |
| `match_token.go` | Full rewrite — anticheat integration, `MatchSubmission`, `VerifyClientSubmission` |
| `client_match.go` | Updated to use new `IssueClientMatch` + `VerifyClientSubmission` signatures |

### Test status

- `go test ./backend/...` — **PASS** (5.2s)
- `go test .` (root) — **PASS** (0.9s)
- `go build .` — **PASS**
- `go test ./...` — **FAIL** (scripts/ multiple `main` packages — non-critical)

---

## 3. Color Injection & Customization

### PPST Color Patching — IMPLEMENTED
`backend/ppst_writer.go` contains full `PatchPPSTColors()` supporting T1/T2 weapon and body RGB customization for JP/US/EU:

- **T1 weapon colors**: 4 slots (JP) / 6 slots (US) per AC, stride 0x180
- **T2 weapon colors**: Block-A + Block-C dual-patch for both teams
- **T1 body RGB**: Custom RGB base at `0x08824650` (JP), stride 0x180
- **T2 body RGB**: Copy-A + Copy-B dual-patch
- **Region support**: JP (`ULJS19001`), US (`ULUS10034`), EU (`ULES00219` assumed same as US)

### Color Packs (Schema) — EXISTS
PB collections `pilot_color_packs` and `color_packs` are in the schema but the UI for purchasing/applying color packs is not yet wired in `ffpl-hq`. The HangarPage handles AC loadout parts; color customization is currently only accessible via the backend `PatchPPSTColors` API.

### Assembly Menu — NOT A SEPARATE FEATURE
There is no dedicated "assembly menu" component. AC assembly (part selection) is handled inside `HangarPage` via the `useLoadout` hook and `partHashes` state. The save parser (`acParser.go`) and PPST writer (`ppst_writer.go`) handle the binary side.

---

## 4. Frontend Status

### ffpl-hq (Desktop / Wails app)
**IS ALSO the web client.** `ffpl-hq/` is a Vite + React SPA using `createHashRouter`, so `npm run build` produces a static site deployable anywhere. `wails build` wraps the same `dist/` into a desktop binary.

**Pages wired in router** (`main.jsx`):
- `LeaderboardPage` — standings + challenges
- `HangarPage` — AC loadout management + test matches
- `CalendarPage` — event creation
- `ProfilePage` — challenge mode, vacation, replay visibility
- `MatchHistoryPage` — match status tracking ✅
- `CommissionerPage` — event management + pairings
- `SeasonConfigPage` — season configuration ✅
- `AdminPage` — admin dashboard
- `SponsorsPage` — sponsor view
- `SponsorDashboardPage` — sponsor analytics ✅

**Components** (16 total):
`KothQueuePanel`, `EventModifierPanel`, `SiegeFortressPanel`, `PrizePoolWidget`, `DiscordWebhookPanel`, etc.

### arch-nexus-web
**DEPRECATED.** Archived at `_archive/arch-nexus-web/`. Superseded by `ffpl-hq/`.

---

## 5. Anti-Padding Enforcement — DONE

All four rules now enforced **server-side** in `handleQueueMatch` (`server.go`):

| Rule | Function | Status |
|---|---|---|
| 1 active outgoing challenge max | `hasActiveOutgoingChallenge` | ✅ |
| 7-day cooldown per matchup | `hasRecentMatchup(..., 7)` | ✅ |
| Daily cap (max 3/24h) | `hasDailyChallengeCap(..., 3)` | ✅ |
| Rank gate (±200 pts default) | `checkRankGate` | ✅ |

`FFPL_RANK_WINDOW` env var configures the rank gate window. Frontend (`useChallenges.js`) also enforces these client-side for UX, but server is the source of truth.

---

## 6. YakMesh Integration — PLANNED

**Strategic:** FFPL is intended to integrate with the YakMesh ecosystem (alongside Pondera Next, Sonus Libre, C2C). Planned tie-ins:

| Integration | Description | Status |
|---|---|---|
| **Atomic sync** | Replicate `ac_loadouts` and `match_results` across YakMesh nodes | 🔮 Planned |
| **Compute fabric** | Offload match simulation / replay rendering to mesh compute | 🔮 Planned |
| **persistentID** | Auto-create FFPL pilot profiles from verified YakMesh identities | 🔮 Planned |
| **Bundled installer** | Optional FFPL install alongside YakMesh node, Pondera, Sonus, C2C | 🔮 Planned |

---

## 7. Build / Deploy

| Asset | Main | Server | Notes |
|---|---|---|---|
| `ffpl.exe` (desktop) | ✅ | — | `wails build` |
| `ffpl-server.exe` | ✅ | ✅ | `go build` |
| Static web build | ✅ | — | `cd ffpl-hq && npm run build` |
| `deploy.sh` | Yes | Yes | Shell deploy script |
| `nginx/` config | Yes | — | Reverse proxy |
| `systemd/` services | Yes | Yes | PB + server services |
| `server.env.template` | Yes | Yes | Env template |

### Hostinger / Web Deployment
`ffpl-hq` is a static SPA. Deployment path:
1. `cd ffpl-hq && npm run build` → `ffpl-hq/dist/`
2. Upload `dist/` to Hostinger (or any static host)
3. Point `FFPL_PB_HOST` to the PocketBase instance
4. Run `ffpl-server` binary (or container) for the automation backend on `:8091`

---

## 8. Outstanding Work (Prioritised)

### P0 — Backend Code Sync ✅ DONE
All anticheat, cross-region, baseline verification, and E2E test code ported.

### P1 — Frontend Router Fix ✅ DONE
All pages wired into `main.jsx` with `NavLink` entries in `App.jsx`.

### P2 — arch-nexus-web ✅ NOT NEEDED
`ffpl-hq/` IS the web client. Build static from `ffpl-hq/` instead.

### P3 — JP Parts DB ✅ DONE
428 entries (0–427). `us_parts_raw.json` and `cross_region_mapping.json` also present.

### P4 — Anti-Padding Enforcement ✅ DONE
All four rules server-side in `handleQueueMatch`.

### P5 — Go Module Test Noise
`scripts/` has multiple `main` packages. Fix options:
- Add `//go:build ignore` to each script, or
- Move scripts to `_scripts/` (already partially done), or
- Exclude `_scripts/` from `go test ./...`

### P6 — Color Pack UI
Wire `pilot_color_packs` / `color_packs` collections into `HangarPage` or a new color customization flow.

### P7 — YakMesh Integration
Design spec for atomic sync, persistentID auto-provisioning, and compute offload.

### P8 — Hostinger Website Update
Build and deploy latest `ffpl-hq` static output to Hostinger. Verify PB connectivity.

---

## 9. Uncommitted Changes (Main Repo)

```
 M client_match.go
 M ffpl-hq/src/App.jsx
 M ffpl-hq/src/data/jp_parts_db.json
 M ffpl-hq/src/data/parts_db.json
 M ffpl-hq/src/main.jsx
?? backend/baseline_verifier.go
?? backend/baseline_verifier_test.go
?? backend/cross_region.go
?? backend/cross_region_test.go
?? backend/e2e_issue_submit_test.go
?? backend/e2e_tamper_test.go
?? backend/inject_extract_test.go
?? backend/jp_anticheat.go
?? backend/jp_anticheat_test.go
?? backend/match_token_test.go
?? backend/unified_anticheat_test.go
?? backend/us_anticheat.go
?? backend/us_anticheat_test.go
?? docs/
?? ffpl-hq/src/data/cross_region_mapping.json
?? ffpl-hq/src/data/region_baselines.json
?? ffpl-hq/src/data/us_parts_raw.json
?? parser/README.md
?? scripts/
?? server_test.go
```

---

## 10. Quick Health Checklist

| Check | Status |
|---|---|
| PocketBase schema sync | ✅ DONE |
| Backend unit tests | ✅ PASS (both repos) |
| Desktop app builds | ✅ YES |
| Server binary builds | ✅ YES |
| Frontend routes complete | ✅ ALL WIRED |
| Web client functional | ✅ ffpl-hq builds static |
| Production anticheat in dev repo | ✅ ALL PORTED |
| E2E tests in dev repo | ✅ PORTED |
| Cross-region support in dev repo | ✅ PORTED |
| Anti-padding server-side | ✅ ALL 4 RULES |
| JP parts DB complete | ✅ 428 entries |
| Go test suite clean (`./...`) | ❌ scripts/ main collision |
| Color pack UI wired | ❌ NOT YET |
| YakMesh integration | 🔮 PLANNED |
| Hostinger deploy current | ❌ NOT YET |
