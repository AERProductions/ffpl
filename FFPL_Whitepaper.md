# FFPL Whitepaper
## The Armored Core Formula Front Pro League — Vision

**Version:** 1.2-public — 2026-07-31
**Author:** FFPL Authority
**Status:** Living document — design in progress, infrastructure being built

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Architecture Overview](#2-architecture-overview)
3. [The Client — Archnet](#3-the-client--archnet)
4. [Competitive Integrity](#4-competitive-integrity)
5. [The Transparent Click Overlay](#5-the-transparent-click-overlay)
6. [Legacy/Neo Parts System](#6-legacyno-parts-system)
7. [FFPL Journey — Roguelite Campaign](#7-ffpl-journey--roguelite-campaign)
8. [Game Modes](#8-game-modes)
9. [Player Economy](#9-player-economy)
10. [Input Script Detection](#10-input-script-detection)
11. [Platform Vision](#11-platform-vision)
12. [Post-Quantum Prize Infrastructure & Chain Migration Strategy](#12-post-quantum-prize-infrastructure--chain-migration-strategy)

---

## 1. Executive Summary

FFPL is a competitive league and game platform built on top of Armored Core: Formula Front (ACFF) running in a custom PPSSPP fork called **Archnet**. Rather than building a new game from scratch, FFPL uses ACFF's battle engine as the combat system and layers a full competitive ecosystem, single-player campaign, and player economy on top of it.

The core insight: ACFF already has a deep build system (480+ parts), a working AI vs AI battle mode, and a PSP emulation layer. By adding direct RAM access for stat injection, a transparent click overlay for UX and anticheat, a Legacy/Neo parts system that brings historical Armored Core parts into the modern engine, and a roguelite campaign mode, FFPL transforms ACFF from a 2005 PSP game into a living, evolving competitive platform.

This is the PokeMMO model applied to Armored Core: the emulator IS the client, the game IS the engine, and the league IS the game.

---

## 2. Architecture Overview

```
Archnet (PPSSPP fork) ──→ Automation Server ──→ Database
     player client         match runner + API      auth + data store
     (Windows/Mac/Linux
      /Mobile/Touch)
                            ↑
HQ App ─────────────────────┘
  commissioner dashboard
  (embedded WebView)
```

**Archnet** is the player client — a custom PPSSPP fork with:
- FFPL UI screens (lobby, hangar, leaderboard, jukebox, settings)
- Direct PSP RAM access for loadout extraction and stat injection
- In-game overlay (AP bars, timer, exit button, click barrier)
- Custom cursor system
- Music player (OST), SFX, animated backgrounds
- Circle menu (AC-style rotating carousel)

**Automation Server** (Go) handles:
- Match orchestration (AI vs AI, manual, spectator)
- Stat injection into PSP RAM
- Anticheat verification (stat tables, baselines, loadout integrity)
- Cross-region part mapping (JP/US/EU)
- Commissioner API routes

**Database** stores:
- Player accounts and auth
- AC loadouts and teams
- Match results and rankings
- Parts inventory and market listings
- Journey mode progress

---

## 3. The Client — Archnet

Archnet is a custom PPSSPP fork that serves as the unified player client. It runs on Windows, macOS, Linux, and mobile (touchscreen). The client provides:

### Boot Flow
- Boots directly into the FFPL lobby
- Custom animated background (sprite-sheet flipbook with Ken Burns + crossfade)

### Key UI Screens
- **Lobby** — Main screen (login, profile, navigation, music controls)
- **Hangar** — AC loadout editor (reads from PSP RAM, saves to server)
- **Leaderboard** — Player rankings
- **Jukebox** — OST music browser
- **Settings** — Server URL, API key, ISO path config
- **Circle Menu** — AC-style rotating carousel (HANGAR, LEAGUE, RANKING, PRACTICE, JUKEBOX, SYSTEM)

### In-Game Overlay
- AP bars, match timer, recording/network status
- Loading overlay with dissolve animation during match setup
- "EXIT TO LOBBY" button during practice mode
- Transparent click overlay (menu navigation + battle barrier — see Section 5)

### Custom Cursor
- System cursor hidden in FFPL mode; custom cursor drawn in-game
- Mouse arrow (persistent) and touch ripple (fade after tap)
- System cursor shown over title bar/borders for window controls

---

## 4. Competitive Integrity

### Anticheat Pipeline
FFPL employs a multi-layered anticheat system:
1. **HMAC-signed match tokens** — Prevents match result tampering
2. **Region detection** — Save state region (JP/US/EU) verified
3. **Stat-table verification** — Part stats in RAM verified against known-good values
4. **Cross-save-state baseline** — Stable RAM regions compared across all save states
5. **Per-match baseline** — Pre-match RAM compared to post-match RAM
6. **Loadout integrity** — Equipped parts verified against registered loadouts

### Control Mode Policy
FFPL does NOT restrict keyboard remapping — players may map PSP buttons to whatever keys they prefer. The concern is specifically about **mouse/click** input, which is handled by the Transparent Click Overlay (Section 5).

### Input Script Detection (Section 10)
Post-match analysis of recorded input streams detects automation scripts and keyboard automation tools.

---

## 5. The Transparent Click Overlay

### Concept
A transparent overlay system that serves dual purposes:
1. **Menu navigation UX** — Invisible hit-zones mapped to ACFF's actual menu button positions. Clicking where a menu button visually appears injects the corresponding PSP input. No visible controls — just "click the thing you see."
2. **Competitive anticheat barrier** — During battle in ranked matches, the overlay becomes a full-screen invisible barrier that consumes ALL click/touch input, preventing mouse clicks, autoclickers, automation scripts, and any third-party click-based tool from reaching the game.

### Control Mode Policy (per match type)
| Mode | Menu Clicks | Battle Clicks | Keyboard Remapping |
|------|------------|--------------|-------------------|
| **Ranked** | Allowed (→ PSP input) | BLOCKED (barrier) | Allowed |
| **Unranked** | Allowed | Allowed (pass-through) | Allowed |
| **Practice** | Allowed | Allowed | Allowed |
| **Special Events** | Per-event config | Per-event config | Allowed |

### Special Events
- **"Mouse Arena"** — Click-only tournament. Players use mouse/click for everything including battle. Novelty community event.
- **"Click vs PSP"** — Crossover event. One player uses click, the other uses PSP controls. Asymmetric competition.
- These events turn restrictions into features — content that only FFPL can offer.

### Why It Matters
- **UX**: Makes ACFF's menu navigation feel like a native PC game. No fumbling with D-pad to navigate menus.
- **Anticheat**: Blocks the entire mouse/click input vector during competitive play. Even if someone discovers a way to map mouse to PSP controls via external tools, the barrier prevents clicks from reaching the game during battle.
- **Unique to Archnet**: No other PSP emulator or ACFF client offers this. It's only possible because of direct RAM access and knowledge of the game's menu structure.

---

## 6. Legacy/Neo Parts System

### Concept
Inject parts from older Armored Core generations (Gen 1, Gen 2, AC3/Silent Line) and newer games (Last Raven, Last Raven Portable) into ACFF via stat injection. Use existing ACFF 3D models as "host chassis" with custom stats injected into RAM at match load time.

### Naming Convention (Armored Core themed)
- **Legacy** parts — Ancient/retired tech from older generations (Gen 1/2/AC3/SL). Prefix: "LEGACY" or "ARCHAIC".
- **Neo** parts — Advanced/experimental tech from Last Raven and beyond. Prefix: "NEO" or "PROTOTYPE".

### Rarity Tiers with Color Injection
ACFF stores AC colors in RAM. Colors injected onto parts based on rarity:

| Rarity | Color | Description |
|--------|-------|-------------|
| Common | None | Standard ACFF stats |
| Rare | Purple | Legacy/Neo base stats |
| Epic | Orange | Enhanced variant |
| Legendary | Gold | Maxed variant |

**Visual identification**: When you see an opponent with a gold-colored rifle, you immediately know it's a legendary Neo weapon with enhanced stats. Instant visual recognition — like shiny Pokémon.

### Host-Chassis Mapping
```json
{
  "custom_part_id": "FFPL_LEGACY_FINGER",
  "base_mesh_id": "WR04M-PIXIE2",
  "display_name": "MG-500 FINGER [LEGACY GOLD]",
  "rarity": "legendary",
  "color_inject": "gold",
  "stats": {
    "weight": 210,
    "en_drain": 115,
    "bullets_per_shot": 5,
    "reload_time": 4,
    "ammo": 500
  }
}
```

### Part Eras and Priority
1. **Last Raven Portable** (highest priority) — Same PSP engine branch as ACFF, 1:1 stat table compatibility. ~20-30 new parts.
2. **AC3 / Silent Line** — Howitzers, pre-reload MGs, SL left-hand weapons. Major fan demand.
3. **Gen 2 (AC2/Another Age)** — Overboost variants, dual-missile extensions, Gen 2 FCS lock boxes.
4. **Gen 1 (AC1/PP/MoA)** — KARASAWA, Moonlight, Finger MG, continuous MGs. Wild un-tuned stats.

### Era-by-Era Mapping

#### Gen 1 (AC1, Project Phantasma, Master of Arena)
| Target Gen 1 Classic | ACFF Host Model | Stat Injection |
|---------------------|-----------------|-------------------|
| WG-1-KARASAWA | WH04HL-KRSW | Reduce weight/EN ~30%, zero heat, boost bullet velocity, remove reload pause |
| LS-2001 (Moonlight) | WL15L-MOONLIGHT | Maximize blade wave damage, drop EN drain to PS1 efficiency |
| MG-500 (Finger) | WR01R-SHADOW or WR04M-PIXIE2 | 5-shot spread, reduced ammo cost, drastically increased fire rate |
| Gen 1 Continuous MGs | Any ACFF MG | Reload Time = 0, Magazine Size = Total Ammo |

#### Gen 2 (AC2, Another Age)
- "AA-Spec" Linear Rifles & Plasma Cannons: Lower heat penalty, boosted shell speed
- Overboost Core Variants: Higher OB acceleration, lower energy consumption
- Dual-Missile Extensions & EWE-300 Orbit Arms

#### AC3 / Silent Line
- Howitzers: Back-mounted grenades with high parabolic trajectory, fast reload, high heat
- "SL-Spec" MGs: Magazine reload = 0, SL-level firing heat
- SL left-hand handguns and flamethrowers

#### Last Raven / Last Raven Portable
- LR Hangar Weapons: Lightweight emergency blades/daggers
- LR Railguns & Micro-Missiles: LR lock-on time and payload values
- LRP Retro Roster: Modernized Finger MG, HD-2002 head, retro linear guns
- Dual Back Weapons: Heavy cannons requiring both back slots

### Ecosystem Integration
- **CTVIP rewards** — Tournament winners receive unique Legacy/Neo parts with specific rarity tiers
- **Market** — Tradeable parts. Player economy around rare/legendary parts
- **Rogue-like game mode** — Parts randomized, rarity rolled, build from what you're given (see Section 7)
- **Decals/colors on models** — Inject custom emblem data or color patterns onto AC model in RAM
- **Unranked mode** — All parts available freely. Ranked enforces tier-based unlocks

---

## 7. FFPL Journey — Roguelite Campaign

### Concept
A roguelite single-player campaign mode that combines ACFF's battle engine with a Soul Calibur-esque journey structure. Players fight through a series of AC bosses, each rogue-kitted with random Legacy/Neo parts at various rarities. Victory rewards parts, currency, and cosmetics. Death ends the run but meta-progression persists.

### The Loop
1. Enter the Journey with a team (your real ranked team, or a rogue-generated team)
2. Face a series of **AC bosses** — each rogue-kitted with random Legacy/Neo parts at various rarities
3. Each victory rewards: new parts, rarity upgrades, or currency for the market
4. Progress deeper — bosses get harder, parts get rarer
5. Death/failure ends the run — but you keep certain rewards (roguelite meta-progression)
6. Final boss = a legendary AC with gold-tier Neo parts — beating it is a badge of honor

### Soul Calibur Inspiration
Soul Calibur's "Tower of Lost Souls" and Weapon Master mode had you fighting through a tower of increasingly difficult opponents, each with unique weapon/loadout configurations, with rewards for each floor cleared. Replace "weapons" with "AC builds" and "tower floors" with "AC bosses" — same structure, but with Armored Core's deep build complexity.

### Boss Design
- **Boss ACs** are pre-built loadouts using Legacy/Neo parts at various rarities
- Each boss has a **theme** — a Gen 1 nostalgia fight, a Last Raven weapons showcase, a heavy artillery fortress, a speed-blade assassin
- Bosses use the same AI system as ranked matches — the difficulty comes from the parts, not from input cheating
- **Final boss**: A legendary AC with gold-tier Neo parts — the ultimate build challenge

### Meta Progression
- **Persistent unlocks**: Certain parts earned during Journey runs become permanently available in your ranked hangar
- **Cosmetic rewards**: Decals, color patterns, AC display titles
- **Currency**: Earn tradeable currency to spend on the market
- **Badge system**: Clear records, speedrun times, no-death runs tracked on profile

### Why It Matters
- **Endless PVE content** — The roguelite structure means every run is different
- **Part acquisition** — Journey is the primary way to earn Legacy/Neo parts for ranked play
- **Onboarding** — New players learn the build system and battle mechanics through structured PVE before entering competitive
- **Solo play** — Not everyone wants to compete online. Journey gives solo players a full game experience

---

## 8. Game Modes

### Main Menu (Archnet)
- **HANGAR** — AC loadout editor, team management
- **LEAGUE** — Ranked AI vs AI matches, leaderboard, challenges
- **RANKING** — Global standings, player profiles
- **PRACTICE** — Test matches against AI, experiment with builds
- **JUKEBOX** — OST music player
- **SYSTEM** — Settings, server config, ISO path

### Match Types
| Type | Description | Execution | Anticheat |
|------|------------|-----------|-----------|
| **Ranked** | Competitive AI vs AI | Server-side | Full enforcement |
| **Unranked** | Casual AI vs AI | Client or server | Relaxed |
| **Practice** | Solo testing | Client-side | None |
| **Tournament** | Bracket competition | Server-side | Full enforcement |
| **Live** | Human vs Human | Commissioner enters result | Manual review |
| **Journey** | Roguelite PVE | Client-side | N/A |

---

## 9. Player Economy

### Parts as Currency
Parts ARE the economy. Your hangar is your inventory. Rare and Legendary parts are the high-value trade goods. The market is a parts exchange where players trade builds and components.

### Sources of Parts
- **Save file extraction** — Upload your ACFF save state, Archnet extracts your loadouts
- **Journey mode rewards** — Primary source of Legacy/Neo parts
- **Tournament prizes** — CTVIP rewards, exclusive parts for winners
- **Market purchases** — Buy from other players using CHIPS (the in-game currency)
- **Mining** — Post-quantum cryptocurrency mining contributes to the prize pool

### Market
- Browse, search, filter, and sort parts listings
- Purchase flow transfers CHIPS from buyer to seller
- Transaction history logged on-chain (post-quantum)
- Price discovery driven by rarity, demand, and competitive meta

### Cosmetics
- Custom AC colors and decals
- Display titles and badges
- Leaderboard cosmetic selections
- Cosmetic unlocks persisted to player profile

---

## 10. Input Script Detection

### Concern
Automation tools (AutoHotkey, keyboard macro tools) could be used for battle inputs — enabling faster-than-human reaction times and repetitive patterns that give unfair advantages.

### Detection Approaches
- **Post-match analysis** — Input streams are recorded during matches and analyzed after completion
- **Pattern detection** — Frame-perfect timing, inhuman reaction windows, and repetitive patterns across matches are flagged
- **Statistical baselines** — Human input patterns have natural variance; automated tools produce statistically detectable regularity

### Recommended Approach
FFPL uses non-intrusive post-match analysis. This means:
- No client-side anti-cheat software running during play
- No false positives blocking legitimate play
- Detection runs on the server after the match is complete
- Flagged matches are reviewed before any action is taken
- The click barrier (Section 5) handles the mouse/click vector in real-time

---

## 11. Platform Vision

### The Big Picture
FFPL is not just a league — it's a **game platform** built on top of ACFF. The emulator IS the client, the game IS the engine, and the league IS the game.

### What Makes This Possible
- **Direct PSP RAM access** — Stat injection, loadout extraction, color injection, game state detection
- **PPSSPP's cross-platform support** — Windows, macOS, Linux, mobile, touchscreen
- **PPSSPP's built-in adhoc multiplayer** — Real-time PVP without VPN
- **PPSSPP's control mapper** — Keyboard remapping for accessibility
- **ACFF's deep build system** — 480+ parts, 5 ACs per team, AI vs AI battles
- **The Legacy/Neo system** — Virtually unlimited part variety through stat injection
- **The Journey mode** — Endless PVE content with roguelite structure

### The Road Ahead

#### Completed Infrastructure
The following systems are **done and verified**:

- **Save file engine** — Multi-region save parsing (JP/US/EU), async extraction pipeline, save-state caching, tamper detection
- **Match pipeline** — 5v5 team match execution, save state injection, memory read/write, arena/stage override, replay capture, Glicko-2 ratings
- **Hybrid execution modes** — Server-side automated, client-side local, and live human-vs-human modes
- **Rating engine** — Full Glicko-2 implementation with admin recalculation
- **Auth system** — Admin keys, commissioner licenses, HMAC match tokens
- **Desktop app (HQ)** — Leaderboard, hangar, profile, commissioner dashboard, calendar, marketplace
- **Deployment** — Website live at ffplhq.com, desktop client published, Linux support, database backend running
- **VOD recording** — Match replay capture and upload
- **Tournament system** — Double-elimination brackets, event rule enforcement, commissioner API
- **AC team grouping** — Team CRUD, hangar UI, migration tools
- **Marketplace** — Browse, search, purchase flow, CHIPS wallet system
- **Custom PPSSPP fork (Archnet)** — All 4 development phases complete (subscribers, match logic, UI overlay, full fork)

#### Current Work — UI/UX Polish Pass
- Login screen, dashboard, hangar, leaderboard, jukebox, settings, circle menu, in-game overlay

#### Short-term — Cross-Platform Port
- **Linux** — RAM monitoring exists, needs Wails build and testing
- **macOS** — Needs RAM monitor port and Wails build

#### Medium-term — Feature Completeness
- **AI gate battles** — 5 tiered AI personalities, AI-vs-AI content, practice matches
- **Sponsor team wars** — sponsor's 5 ACs vs another sponsor's 5
- **Drag-and-drop AC swapping** between teams
- **Standalone replay renderer** — retroactive MP4 rendering from old replays
- **Real-time adhoc PVP** — PPSSPP's built-in adhoc multiplayer for manual piloting
- **FFPL-TV** — spectator mode for live matches

#### Long-term — Research & Advanced Features
- **WebAssembly replay viewer** — in-browser playback
- **Multi-node parallelism** — per-node isolation for scalability
- **Live AP streaming overlay** during server matches
- **In-browser PPSSPP replay playback**

#### Vision Phases
1. **Phase A (Current)** — Archnet UI polish, hangar, practice mode, overlay, cursor, click barrier
2. **Phase B** — Ranked AI vs AI matches, anticheat enforcement, leaderboard, tournament system
3. **Phase C** — Legacy/Neo parts system, color injection, rarity tiers, market integration
4. **Phase D** — FFPL Journey roguelite campaign, boss design, meta-progression
5. **Phase E** — Real-time adhoc PVP, FFPL-TV spectator mode
6. **Phase F** — Special events (Mouse Arena, Click vs PSP), mobile launch
7. **Phase G** — Full economy, cosmetics, CTVIP rewards, tournament infrastructure, input script detection

### Community
- Discord community (early fans already engaged)
- Tournament organizers and commissioners via HQ app
- Player-driven content via market and custom builds
- FFPL-TV for spectating and content creation

---

## 12. Post-Quantum Prize Infrastructure & Chain Migration Strategy

### Overview

FFPL's tournament prize system uses post-quantum cryptocurrencies to
provide verifiable, transparent, quantum-resistant prize distribution.
The primary chain is **QRL 2.0 (Project Zond)**, with two verified
backup chains (**Lattica** and **Byze**) as fallbacks.

### Why Post-Quantum?

All major cryptocurrencies (BTC, ETH, SOL) use ECDSA signatures, which
are vulnerable to Shor's algorithm on a sufficiently large quantum
computer. NIST estimates cryptographically-relevant quantum computers
(CRQCs) as a 2027-2033 reality. FFPL's prize system is built on
post-quantum chains from day one — future-proofing player earnings
against the quantum threat.

### Primary Chain: QRL 2.0 (Project Zond)

QRL 2.0 is an EVM-compatible Layer-1 with post-quantum signatures
(ML-DSA-87, NIST-standardized Dilithium 5). It supports:

- **Hyperion smart contracts** (Solidity-compatible) — for tournament
  prize escrow, automated payout distribution, and match result oracles
- **NFTs** — AC loadout ownership as tradeable, verifiable digital assets.
  A tamper-hash-verified AC build minted as a PQ NFT is a novel asset
  class with real competitive value
- **DeFi primitives** — on-chain part trading marketplace, liquidity pools
- **EVM compatibility** — minimal migration path for Ethereum developers

QRL 2.0 follows the Ethereum playbook: simple ledger (QRL 1.x, 2018) →
smart contracts (QRL 2.0, 2026) → killer dApp creates utility demand →
price appreciation. FFPL aims to be QRL's "ICO boom" equivalent — the
first real dApp driving utility demand for a post-quantum chain.

### Backup Chain 1: Lattica (LTA) — Post-Quantum Bitcoin

| Property | Value |
|----------|-------|
| Architecture | Bitcoin Core fork (UTXO, Script) |
| PoW | SHA3-256d (GPU, OpenCL) |
| PQ signatures | ML-DSA-44 (FIPS 204) |
| P2P encryption | ML-KEM-768 (FIPS 203) |
| Supply | 21M LTA, halving every 210K blocks |
| Launch | Fair launch, Jan 3, 2026, no premine |
| Smart contracts | No |

Lattica is the "post-quantum Bitcoin" — cleanest fair launch since
Bitcoin itself, GPU-minable, no ASICs, no rentable hashrate market.

**Role in FFPL:** If QRL 2.0 fails, Lattica becomes the primary prize
chain. Without smart contracts, prize distribution is simpler (direct
on-chain transfers instead of escrow contracts), but the core value
proposition — transparent, PQ-secure prize payments — is preserved.

### Backup Chain 2: Byze — Post-Quantum Monero

| Property | Value |
|----------|-------|
| Architecture | Bitcoin Core fork (UTXO) |
| PoW | RandomX (CPU, ASIC-resistant) |
| PQ signatures | XMSS + SPHINCS+ (dual, consensus-enforced) |
| Launch | Mainnet live (v0.2.0) |
| Smart contracts | No |
| Browser wallet | Non-custodial (WASM, keys never leave browser) |

Byze is the "post-quantum Monero" — CPU-minable, ASIC-resistant, dual
PQ signatures on every block. Anyone can mine it with their CPU.

**Role in FFPL:** Secondary backup. If both QRL and Lattica fail, Byze
provides the most accessible prize chain — players can mine their own
prize funds with just a CPU.

### Migration Strategy

```
Primary:  QRL 2.0 (Zond) — EVM-compatible, smart contracts, NFTs
          | (if QRL fails)
Backup 1: Lattica (LTA) — Post-quantum Bitcoin, GPU-mined, fair launch
          | (if Lattica also fails)
Backup 2: Byze — Post-quantum Monero, CPU-mined, ASIC-resistant
          | (if all PQ chains fail)
Fallback: Fiat tournaments (sponsorship-only, no crypto prizes)
```

### Migration Triggers

FFPL migrates from QRL to a backup chain if ANY of these occur:
1. QRL 2.0 mainnet fails to launch (audit failure, PoS migration breaks)
2. QRL token becomes illiquid (24h volume < $1K for 30+ days)
3. QRL foundation mismanages reserves (8.45M QRL in foundation)
4. Whales accumulate >50% of circulating supply and manipulate price
5. A clearly superior PQ chain emerges (better tech, better adoption)
6. QRL price goes to zero (exchange delistings, project abandonment)

### Migration Cost

The FFPL architecture makes chain migration cheap:

| Component | Chain-specific? | Migration cost |
|-----------|----------------|----------------|
| Tournament prize amounts | No (fiat-denominated) | Zero |
| AC loadout data | No (server database) | Zero |
| Tamper hashes | No (SHA-256) | Zero |
| Match results | No (server + Glicko-2) | Zero |
| Anticheat pipeline | No (RAM-based) | Zero |
| Match runner | No (PPSSPP-based) | Zero |
| Smart contract escrow | Yes (Hyperion) | Rewrite (~1 week) |
| NFT minting | Yes (QRC-20/721) | Re-deploy (~3 days) |
| Player wallets | Yes (QRL addresses) | Players create new wallets |
| Prize distribution RPC | Yes (QRL RPC) | Rewrite (~100 lines) |

**Total migration cost:** ~1-2 weeks of development. The game, anticheat,
match runner, and all data are completely chain-agnostic.

### Key Principle

**The game is the asset. The chain is infrastructure.** FFPL's value
comes from the competitive ecosystem — the builds, the matches, the
rankings, the community. The post-quantum chain is the prize delivery
mechanism, not the product. If QRL succeeds, FFPL rides the wave. If
QRL fails, FFPL switches chains and keeps its players.

---

*FFPL Whitepaper v1.2 (Public) — The Armored Core Formula Front Pro League. The emulator is the client. The game is the engine. The league is the game.*
