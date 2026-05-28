# JP Part Stats Extraction Audit

**Date:** 2026-05-24
**Source:** PSP RAM dump `jp_part-cr-wl79hmn.bin` (JP International version)
**Target:** `ffpl-hq/src/data/jp_parts_db.json`
**Purpose:** Anticheat verification, stat injection system, tournament standardization

---

## 1. Critical Discovery: One-Entry Stat Offset

The stat table at `0x00B305CC` uses a **counter-intuitive layout** that caused initial mismatches:

- Each entry is **320 bytes** (0x140)
- Entry index `N` contains the **part name** for ID `N + 372` at offset `+0x84`
- Entry index `N` contains the **stats** for ID `N + 371` at offset `+0x00`

**In other words:** the stats for the part whose name is in entry `N` are actually stored at the start of entry `N+1`.

### Why this matters

Initially, reading stats from the same entry as the name produced:
- CR-WL79HNM (ID 396): weight=770, energy=95 ← **wrong** (these are WL11B-TROLL's stats)

After applying the +1 entry offset:
- CR-WL79HNM (ID 396): weight=**453**, energy=**373** ← **correct**, matches screenshot

---

## 2. Verified Field Mappings

### Universal fields (all parts)

| Offset | Size | Field | Verified By |
|--------|------|-------|-------------|
| `+0x00` | uint16 | **weight** | Multiple known parts |
| `+0x02` | uint16 | **energy_drain** | Multiple known parts |
| `+0x0E` | uint16 | attack_power (internal) | Consistent pattern |
| `+0x14` | uint16 | ammo capacity | Consistent pattern |

### Laser Blade specific fields

Detected by presence of `0x52` in the raw data. Found on IDs 404, 405, 410, 411:

| Offset | Size | Field | Example (CR-WL88LB3) |
|--------|------|-------|----------------------|
| `+0x4A` | uint16 | usage_drain | 6426 |
| `+0x4C` | uint16 | discharge_heat | 1148 |
| `+0x52` | uint16 | **attack_power** | 1886 |
| `+0x54` | uint16 | **attack_heat** | 7064 |

### Shield fields (JITEN, ID 409)

| Offset | Size | Field | Value |
|--------|------|-------|-------|
| `+0x5C` | uint16 | heat_insulation | 1036 |
| `+0x6C` | uint16 | def_shell | 220 |
| `+0x6E` | uint16 | def_energy | 12 |
| `+0x72` | uint16 | shield_coverage | 84 |

### Unknown/internal fields present in all entries

| Offset | Typical Value | Notes |
|--------|---------------|-------|
| `+0x06` | 167XX | Possibly flags/category |
| `+0x0C` | 25 | Constant across entries |
| `+0x10` | 29440 | Constant across entries |
| `+0x12` | 119 | Constant across entries |
| `+0x16` | entry_index | Internal ID? |
| `+0x38` | 27767 | String encoding hint? |
| `+0x3A`–`+0x3E` | varies | Possibly part name hash or metadata |
| `+0x40` | 8192 | Constant |
| `+0x44` | 2048/2050/2051/2307 | Category flags? |
| `+0x48` | 161–379 | Part ID - 211? (range matches) |

---

## 3. Parts Updated (41 total, IDs 387–427)

### Previously empty → now populated
- 396 CR-WL79HNM (wt=453, en=373)
- 398 CR-WL88HNR (wt=458, en=65)
- 399 CR-WL95HNNR (wt=605, en=312)
- 400 WL08PU-ARGOS (wt=242, en=299)
- 401 WL12PU-ARGOS2 (wt=408, en=246)
- 402 WL13L-GORGON (wt=635, en=308)
- 403 WL15L-GRIFFON (wt=408, en=522)
- 405 WL14LB-ELF2 (wt=154, en=57, +laser stats)
- 406 WL09ES-GIGAS2 (wt=277, en=95)
- 407 KATEN (wt=336, en=6)
- 408 SUITEN (wt=415, en=10)
- 410 YWL03LB-TAROS (wt=447, en=305, +laser stats)
- 411 RAIJIN (wt=283, en=276, +laser stats)
- 412 NICHIRIN (wt=707, en=427)
- 413 WH01R-GAST (wt=465, en=153)
- 414 YWH07-DRAGON (wt=461, en=188)
- 415 WH02RS-WYRM (wt=610, en=78)
- 416 CR-WH79M2 (wt=568, en=61)
- 417 WH03M-FINGER (wt=202, en=241)
- 418 WH05M-SYLPH (wt=259, en=128)
- 419 CR-WH69H (wt=146, en=98)
- 420 CR-WH73H2 (wt=267, en=78)
- 421 CR-WH79H3 (wt=298, en=305)
- 422 CR-WH76S (wt=410, en=64)
- 423 CR-WH98GL (wt=317, en=106)
- 424 WH04HL-KRSW (wt=1400, en=722)
- 425 WH06PL-ORC (wt=376, en=315)
- 426 CR-WH05BP (wt=1210, en=64)
- 427 CR-WH01HP (wt=142, en=89)

### Previously had data → corrected/confirmed
- 394 CR-WL95B (wt=855, en=76) — confirmed unchanged
- 395 WL11B-TROLL (wt=770, en=95) — confirmed unchanged
- 397 CR-WL95G (wt=472, en=202) — **corrected** from swapped 398 data
- 404 CR-WL88LB3 (wt=386, en=128) — confirmed, laser stats added
- 409 JITEN (wt=593, en=8) — confirmed unchanged

### All others (387–393) — confirmed unchanged

---

## 4. Raw Data for Anticheat (`_raw` field)

Every JP-exclusive entry now includes a `_raw` object containing all non-zero uint16 values from offsets `0x00`–`0x7E` of the dump entry.

**Use case:** The anticheat system can hash or compare these raw values directly against a PSP RAM dump during verification, without needing to understand every field's semantic meaning.

**Recommendation:** Keep `_raw` in the database. It serves as a ground-truth checksum for the JP international version.

---

## 5. Integration Points

### Anticheat verification flow
1. Parse save file / RAM dump
2. Locate stat table at runtime base + `0x00B305CC` (or scan for it)
3. For each equipped part ID, compute: `entry = (part_id - 371)`
4. Read weight at `entry*320 + 0x00`, energy at `+0x02`
5. Compare against `jp_parts_db.json` canonical values
6. Optionally compare entire `_raw` block for byte-level integrity

### Stat injection system — Raw Block Approach (recommended)

**2026-05-25 update:** Assembly menu stats (attack power, range, ammo) for non-laser weapons are **NOT stored directly** in the 320-byte stat table. They are computed at runtime from internal fields. Therefore:

- **Recommended:** Inject the **entire `_raw` block** (all uint16 fields from `0x00` to `0x7E`) rather than individual named fields
- This preserves all internal relationships and ensures the game computes the correct assembly menu values
- Use `injectJPRawStats()` in `match_runner.go` which writes a 128-byte block via PPSSPP Memory.Write API

### Per-field injection (legacy, for US parts)
- US table uses 288-byte entries at `0x08A7D3A2` with direct attack_power at `+0x08`
- JP table uses 320-byte entries at `0x00B305CC` with computed stats
- Keep per-field `injectCustomStats()` for US parts; use raw block for JP parts

### Regional compatibility
- **JP International:** Use raw block injection as primary method
- **US/EU regions:** Per-field injection works for weight/energy/attack_power
- Detection: Check for ULJS string in save state → JP raw block; ULUS → per-field

---

## 6. Remaining Unknowns

1. **Weapon-specific display stats** (attack_power, range, ammo for non-laser weapons):
   - These are **computed at runtime** from internal fields, not stored directly
   - Confirmed via save state analysis: values 765, 24, 460 appear in RAM but **not in the stat table entry** for CR-WL79HNM
   - The raw block approach handles this correctly by preserving all internal fields

2. **Part type string** at `+0x90` within the entry is often corrupted/truncated in dump; may need to be reconstructed from `_raw` flags or kept from manual wiki data

3. **`+0x44` category flags:** Values 2048, 2050, 2051, 2307 appear to distinguish weapon categories; worth reverse-engineering for auto-type detection

4. **US/EU dump compatibility:** These offsets were verified on JP International only. US and EU table bases are likely different.

---

## 7. Files Changed

- `ffpl-hq/src/data/jp_parts_db.json` — Updated with corrected stats + `_raw` fields for IDs 387–427
- `ffpl-server/backend/match_runner.go` — Added `injectJPRawStats()`, `ppssppMemWriteBytes()`, JP stat table constants
- `scripts/anticheat_verify.go` — Updated to raw block comparison (checks all `_raw` fields, not just weight/energy)

## 8. Scripts Created (for reference)

All scripts are in `Formula Front Pro League/scripts/`:
- `final_extract.py` — Production extraction script with one-entry offset logic
- `dump_entry_fields.go` — Per-entry hex/uint16 dump for manual analysis
- `verify_coverage.py` — Coverage report generator
- `anticheat_verify.go` — Raw block anticheat verifier
- `extract_from_savestate.py` — Save state decompression and stat extraction

---

**Audited by:** Cascade (AI assistant)
**Verified against:** In-game screenshot (CR-WL79HNM: wt=453, en=373) + save state RAM analysis
