# FFPL Opportunities & Unfinished Work Audit
**Date:** 2026-05-27
**Scope:** Main repo (`AERProductions/ffpl`) post-sync, post-anti-padding, post-router-fix

---

## Executive Summary

The big lifts of the past few sessions are complete: backend anticheat synced, frontend router wired, anti-padding enforced server-side, JP parts DB complete. The remaining work shifts from "catch-up" to "polish, deploy, and ecosystem tie-in." Below is a prioritized inventory of real gaps, stale docs, and strategic opportunities.

---

## Section A — Stale Documentation (Update First)

These docs claim things are missing that are now done. Updating them prevents confusion and stale-task churn.

| Doc | Stale Claim | Reality |
|---|---|---|
| `ROADMAP.md` P1 | "Cooldown & Anti-Padding not implemented in `handleQueueMatch`" | ✅ All 4 rules server-side since 2026-05-27 |
| `ROADMAP.md` P1 | "JP Parts DB weapon/option names (387–427) missing" | ✅ 428 entries complete (0–427) |
| `ROADMAP.md` P2 | "Match History UI — no page exists" | ✅ `MatchHistoryPage.jsx` exists, wired, fetches `matches` collection, shows replay links |
| `ROADMAP.md` P3 | "arch-nexus-web needs parity with desktop" | ✅ `ffpl-hq/` IS the web client via static build |
| `ROADMAP.md` P2 | "EU Region — remaining work: end-to-end match run on physical EU ROM" | Still true — calibration done, no physical test |

**Action:** Rewrite ROADMAP.md Sections "Completed," "Planned," and "Deferred" to reflect current state.

---

## Section B — Real Unfinished Work (Ranked by Impact)

### B1 — Color Pack Marketplace UI (HIGH)
**What exists:**
- PB collections `color_packs` and `pilot_color_packs` in schema
- `PatchPPSTColors()` in backend supports full T1/T2 weapon + body RGB injection
- HangarPage has basic `color_scheme` editor (weapon_main preset only) and `ExportColorSave` (desktop-only Wails binding)

**What's missing:**
- UI to browse/purchase `color_packs` from marketplace
- UI to apply owned `pilot_color_packs` to a loadout
- `ExportColorSave` is `DESKTOP_ONLY` in web shim — web users cannot export colored PPSTs at all
- `buildPPSTColorScheme()` only uses `weapon_main`; body RGB and weapon_sec/frame colors not exposed in UI

**Impact:** Cosmetic monetization layer is schema-ready but has no frontend. Web users get no color features.

---

### B2 — Season Lifecycle Backend (HIGH)
**What exists:**
- `season_info` PB collection (singleton metadata: name, status, starts_at, ends_at, rules)
- `season_titles` PB collection (earned titles per pilot)
- `SeasonConfigPage.jsx` frontend for commissioner/host to CRUD seasons
- `rewards` collection supports `type: "season_reward"`

**What's missing:**
- No backend logic for season start (soft-reset Glicko-2 ratings, archive prior season)
- No backend logic for season end (compute final standings, auto-award titles, lock challenges)
- No cron or hook to transition `season_info.status` (`upcoming` → `active` → `completed`)
- No season-scoped leaderboard (all ratings are global today)

**Impact:** Cannot run an official "Season I" without manual DB surgery.

---

### B3 — Hostinger Deploy Not Current (HIGH)
**What exists:**
- `ffpl-hq/` builds to static SPA (`npm run build` → `dist/`)
- ROADMAP says site is live at ffplhq.com / ffplhq.com/hq/ / ffplhq.com/nexus/

**What's missing:**
- Latest router fixes (MatchHistoryPage, SeasonConfigPage, SponsorDashboardPage) not deployed
- Latest backend not deployed to production (`ffpl-server` repo may be ahead or behind)
- No CI/CD pipeline (deploy is manual)

**Impact:** Pilots using the web client don't see new pages. Production server may lack anti-padding rules.

---

### B4 — Notification / Webhook System (MEDIUM)
**What exists:**
- `discord.go` has `NotifyDiscordMatchResult` — fires on match completion
- `pilot_profiles` collection has `discord_webhook_url` field
- `discord.pb.js` hook referenced in plans

**What's missing:**
- No SSE stream from Go server for live challenge/match events
- No email notification system
- No push notification infra
- Pilots must poll PocketBase or check leaderboard to discover match results

**Impact:** Poor UX — pilots don't know when they've been challenged or when a match finishes.

---

### B5 — QRL Integration Env Config (MEDIUM)
**What exists:**
- `qrl_routes.go` — `/api/qrl/balance`, `/api/prize-pool/disburse`, `/api/qrl/reconcile`
- `qrl_ledger.go` — PocketBase internal ledger for QRL tracking
- `usePrizePool.js` hook + `PrizePoolWidget.jsx` component
- `rewards` collection with `value_quanta`, `claimed`, `claim_address`

**What's missing:**
- Hardcoded QRL hexseed and wallet address were just removed (good for security)
- `deploy/server.env.template` does not document `QRL_HEXSEED`, `FFPL_AUTHORITY_WALLET`, `QRL_EXPLORER_API`
- No testnet/mainnet switch logic
- No OTS key index tracking in `distribution_log`
- Prize pool disbursement uses internal PB ledger, not actual QRL blockchain sends yet

**Impact:** QRL integration is structurally there but not operational without env configuration.

---

### B6 — Go Module Test Noise (LOW)
**What exists:**
- `scripts/` directory has many standalone Go programs with `package main`
- `_scripts/` also has Go scripts

**What's missing:**
- `go test ./...` fails because multiple `main` packages in same directory tree
- No `//go:build ignore` tags on scripts

**Impact:** Cannot run full-project test suite in CI without excluding scripts.

---

### B7 — EU End-to-End Physical Test (LOW)
**What exists:**
- EU calibration complete (`calibrate_eu.go`, `validate_eu_teams.go`)
- `detectRegion()` updated to check ULES before ULJS
- `PatchPPSTColors` accepts "EU" (falls through to US paths — confirmed correct)

**What's missing:**
- No actual match run on physical EU ROM to confirm AP monitoring VAs
- `ULES-00219` confirmed in-hand but not battle-tested

**Impact:** EU pilots may have undetected runtime issues.

---

## Section C — Strategic Opportunities (YakMesh & Ecosystem)

### C1 — YakMesh Atomic Sync
**Opportunity:** Replicate `ac_loadouts`, `match_results`, `challenges` across YakMesh nodes so FFPL data is available on any mesh node without centralized PB dependency.

**Prerequisites:** YakMesh sync protocol spec, conflict resolution strategy (last-write-wins vs CRDT)

**Effort:** Medium — depends on YakMesh's sync primitives

---

### C2 — YakMesh persistentID Auto-Provisioning
**Opportunity:** When a pilot installs the FFPL desktop app on a YakMesh node, auto-create their pilot profile using their verified YakMesh persistentID as the auth anchor. No separate PocketBase signup.

**Prerequisites:** YakMesh auth/identity API

**Effort:** Low-Medium — mostly wiring existing PB auth to YakMesh identity

---

### C3 — Compute Fabric for Match Rendering
**Opportunity:** Offload PPSSPP match simulation + replay rendering to YakMesh compute nodes. The FFPL server issues match jobs; YakMesh nodes run headless PPSSPP + OBS recording pipeline.

**Prerequisites:** YakMesh job dispatch API, containerized PPSSPP runner

**Effort:** High — new infrastructure

---

### C4 — Bundled Installer
**Opportunity:** Single installer that optionally installs: YakMesh node, Pondera Next, Sonus Libre, C2C, FFPL. All projects share the same React/Vite + Go stack.

**Prerequisites:** NSIS/Inno Setup packaging, shared runtime dependencies check

**Effort:** Medium — packaging problem, not a code problem

---

### C5 — Replay Broadcast Pipeline
**Opportunity:** Automated match recording → OBS WebSocket scene switching → stylized MP4 output → upload to CDN. The ROADMAP mentions this as "deferred" but the pieces exist (replay files captured, Discord webhook for notifications).

**Prerequisites:** OBS WebSocket integration, scene templates, post-processing pipeline

**Effort:** Medium-High

---

## Section D — Quick Wins (Can Do in One Session)

| Task | Files | Est. Time |
|---|---|---|
| Update `ROADMAP.md` stale claims | `ROADMAP.md` | 15 min |
| Add `//go:build ignore` to all `scripts/*.go` | `scripts/*` | 15 min |
| Update `deploy/server.env.template` with QRL vars | `deploy/server.env.template` | 10 min |
| Build + deploy `ffpl-hq` static to Hostinger | `ffpl-hq/` + Hostinger panel | 30 min |
| Wire color pack marketplace into HangarPage | `HangarPage.jsx` + new hook | 2–3 hrs |
| Add season start/end hooks to `server.go` | `server.go` + PB hooks | 3–4 hrs |

---

## Section E — Health Checklist (Current State)

| Check | Status |
|---|---|
| Backend anticheat synced | ✅ DONE |
| Frontend router complete | ✅ DONE |
| Anti-padding server-side | ✅ DONE |
| JP parts DB (0–427) | ✅ DONE |
| PocketBase schema sync | ✅ DONE |
| Go tests pass (`go test ./backend/...`) | ✅ PASS |
| Go build clean | ✅ PASS |
| `MatchHistoryPage` functional | ✅ EXISTS (replay link) |
| `SeasonConfigPage` functional | ✅ EXISTS (CRUD seasons) |
| `SponsorDashboardPage` functional | ✅ EXISTS |
| Color pack UI | ❌ NOT WIRED |
| Season lifecycle backend | ❌ NOT IMPLEMENTED |
| Hostinger deploy current | ❌ NOT CURRENT |
| QRL integration operational | ❌ NEEDS ENV CONFIG |
| Notification system | ❌ POLLING ONLY |
| Go test suite clean (`./...`) | ❌ SCRIPTS NOISE |
| EU physical ROM test | ❌ NOT DONE |
| YakMesh integration | 🔮 PLANNED |
| Replay broadcast pipeline | 🔮 PLANNED |

---

## Recommended Next Steps

1. **Docs:** Update `ROADMAP.md` to remove stale claims and re-prioritize.
2. **Deploy:** Build `ffpl-hq` static and push to Hostinger so web users see new pages.
3. **QRL:** Update `deploy/server.env.template` with required env vars; test `/api/qrl/balance` endpoint.
4. **Color Packs:** Wire marketplace UI into HangarPage — highest-impact cosmetic feature.
5. **Seasons:** Add backend lifecycle hooks for season start/end before first official split.
