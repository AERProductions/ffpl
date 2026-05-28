# JP International Stat Field Mappings

**Source:** PSP RAM dump `jp_part-cr-wl79hmn.bin`  
**Verified on:** JP International version (tournament standard)  
**Base:** `0x00B305CC` | **Stride:** 320 bytes | **Stat offset:** `entry = part_id - 371`

---

## Confirmed Mappings

### Universal (all parts)

| Offset | Type | Field | Verification |
|--------|------|-------|-------------|
| `+0x00` | uint16 | **weight** | Verified against screenshot (CR-WL79HNM: 453) |
| `+0x02` | uint16 | **energy_drain** | Verified against screenshot (CR-WL79HNM: 373) |
| `+0x0E` | uint16 | internal_weapon_id | Grouped by weapon family (e.g. shotguns ~3595-3596, laser blades ~270-272) |
| `+0x16` | uint16 | entry_sequence | Increments with entry index |

### Laser Blades (4 parts: 404, 405, 410, 411)

Detected by presence of `0x52` in raw data.

| Offset | Type | Field | Example (CR-WL88LB3) |
|--------|------|-------|----------------------|
| `+0x4A` | uint16 | **usage_drain** | 6426 |
| `+0x4C` | uint16 | **discharge_heat** | 1148 |
| `+0x52` | uint16 | **attack_power** | 1886 |
| `+0x54` | uint16 | **attack_heat** | 7064 |

### Shields (1 part: 409 JITEN)

| Offset | Type | Field | Value |
|--------|------|-------|-------|
| `+0x5C` | uint16 | **heat_insulation** | 1036 |
| `+0x6C` | uint16 | **def_shell** | 220 |
| `+0x6E` | uint16 | **def_energy** | 12 |
| `+0x72` | uint16 | **shield_coverage** | 84 |

---

## Critical Finding: JP ≠ US Stats

**The JP International dump does NOT contain the US/wiki weapon-specific values.**

Examples of mismatches:

| Part | Field | US/Wiki Value | JP Dump Value | Status |
|------|-------|--------------|---------------|--------|
| CR-WL85S (ID 392) | attack_power | 129 | **NOT FOUND** at any offset | JP has different stats |
| CR-WL95B (ID 394) | attack_power | 1400 | **NOT FOUND** | JP has different stats |
| CR-WL95G (ID 397) | attack_power | 1016 | **NOT FOUND** | JP has different stats |
| CR-WL85S (ID 392) | range | 365 | **NOT FOUND** | JP has different stats |

**Implication:** The wiki and existing `jp_parts_db.json` entries for `attack_power`, `range`, `firing_interval`, `ammo_price`, `mag_capacity`, `attack_heat` (non-laser), etc. are **US version stats** and are **incorrect for JP International**.

---

## Suspected but Unverified Mappings

These offsets show interesting patterns but lack JP screenshot verification:

### `+0x14` — Weapon capacity/limit value

| Value Range | Weapon Types |
|-------------|-------------|
| 400 | Machine guns, handguns |
| 500 | Rifles, shotguns |
| 600–1000 | Bazookas, grenade rifles |
| 1600 | Right-arm weapons, missiles, rockets |
| 2000 | Laser blades |

**Hypothesis:** Could be ammo capacity in an internal unit, firing interval, or durability limit. **Unverified.**

### `+0x44` — Category flags

| Value | Categories |
|-------|-----------|
| 2048 | Laser blades |
| 2050 | Most right-arm weapons |
| 2051 | Some left-arm weapons (CR-WL79HNM, grenade rifles, etc.) |
| 2307 | Rifles, shotguns, bazookas |

**Hypothesis:** Bitflags encoding weapon behavior/type. Useful for auto-classification.

### `+0x48` — Equip slot / internal category ID

| Range | Assignment |
|-------|-----------|
| 363–379 | Left-arm weapons (IDs 387–403) |
| 166–168 | Left-arm laser blades (IDs 404–405, 410) |
| 165, 169+ | Right-arm weapons, shields, extensions (IDs 406+) |

**Hypothesis:** Determines which hardpoint the part can be equipped on.

### `+0x62` — Unknown weapon stat

| Value Range | Categories |
|-------------|-------------|
| 15 | Laser blades |
| 19–25 | Right-arm weapons |
| 82–114 | Left-arm weapons |

**Hypothesis:** Could be range rating, hit rate, or some internal performance metric. Values increase with weapon tier.

### `+0x60` and `+0x78` — Paired values

For laser blades and some right-arm weapons, these offsets contain values within 2–8 of each other:
- CR-WL88LB3: +0x60=461, +0x78=459
- WL14LB-ELF2: +0x60=473, +0x78=471
- YWL03LB-TAROS: +0x60=834, +0x78=832

**Hypothesis:** Could be min/max range, charge/discharge time, or primary/secondary attack values.

---

## Unknown / Internal Fields

These appear to be engine constants or internal pointers, not player-visible stats:

| Offset | Typical Value | Notes |
|--------|---------------|-------|
| `+0x06` | 167XX–168XX | Possibly manufacturer/category flags |
| `+0x0C` | 25 | Constant across ALL entries |
| `+0x10` | 29440 (0x7300) | Constant across ALL entries |
| `+0x12` | 119 (0x77) | Constant across ALL entries |
| `+0x40` | 8192 (0x2000) | Constant across ALL entries |
| `+0x38`–`+0x3E` | Varies | Likely part name encoding or metadata |

---

## Recommended Action Plan

### Immediate (no blockers)
1. **Weight & energy_drain:** Already verified and correct for all 41 JP parts.
2. **Laser blade stats:** Verified for 4 parts (404, 405, 410, 411).
3. **Shield stats:** Verified for JITEN (409).
4. **Anticheat:** Use `_raw` blocks for byte-level verification against JP dumps.

### Needs JP Screenshots
To properly map these fields, we need in-game screenshots of the JP International version showing:
- Attack power for rifles, shotguns, bazookas, machine guns, handguns
- Range values
- Firing interval
- Ammo price / mag capacity
- Attack heat (non-laser)

### Stat Injection Strategy
For the stat injection system, you have two options:

**Option A — Conservative:** Only inject confirmed fields (weight, energy, laser blade stats, shield stats). Leave weapon-specific stats untouched or use US values as fallback.

**Option B — Raw Injection:** Inject the entire raw stat block from `_raw` directly into memory offsets `+0x00` through `+0x7E`. This guarantees JP-accurate stats even for fields we haven't semantically mapped yet. The anticheat can then verify the full block matches.

---

## Files Affected

- `ffpl-hq/src/data/jp_parts_db.json` — Contains `_raw` blocks with all JP dump values for IDs 387–427
- `docs/JP_PART_EXTRACTION_AUDIT.md` — High-level audit
- `docs/JP_FIELD_MAPPINGS.md` — This file
