# FFPL Parser

Go package for extracting Armored Core: Formula Front AC loadouts from PSP save files (`.ppst` / `DATA.BIN`).

## Install

```bash
go get github.com/AERProductions/ffpl/parser
```

## Quick Start

```go
package main

import (
    "fmt"
    "log"

    "github.com/AERProductions/ffpl/parser"
)

func main() {
    loadouts, err := parser.ParseSDDATA("SDDATA.BIN", "data/ac_memory_schema.json")
    if err != nil {
        log.Fatal(err)
    }

    for _, ac := range loadouts {
        fmt.Printf("%s – Head: %d | Core: %d | Arms: %d\n",
            ac.Profile, ac.Head, ac.Core, ac.Arms)
    }
}
```

## In-Memory Usage

Use `ParseSDDATARaw` when you already have the file bytes (e.g. from an HTTP upload):

```go
loadouts, err := parser.ParseSDDATARaw(saveData, schemaJSON)
if err != nil {
    // handle parse / decompression error
}
```

Supported input formats:
- **Raw `.ppst`** — PPSSPP save states (ZSTD-compressed)
- **Decrypted `DATA.BIN`** — from Apollo Save Tool / SaveDeemer (optional inner zlib)
- **Large RAM dumps** — ≥ 5 MB positional scan for 5-AC teams

## ACLoadout

`ACLoadout` is the canonical struct shared across all FFPL services:

| Field         | Type   | Description                                      |
|---------------|--------|--------------------------------------------------|
| `ID`          | string | PocketBase record ID (empty until pushed)         |
| `Profile`     | string | Pilot name (UTF-8 or decoded Shift-JIS)           |
| `Head`        | uint16 | Part ID                                          |
| `Core`        | uint16 | Part ID                                          |
| `Arms`        | uint16 | Part ID                                          |
| `Legs`        | uint16 | Part ID                                          |
| `Booster`     | uint16 | Part ID                                          |
| `FCS`         | uint16 | Part ID                                          |
| `Generator`   | uint16 | Part ID                                          |
| `Radiator`    | uint16 | Part ID                                          |
| `Inside`      | uint16 | Part ID                                          |
| `Extension`   | uint16 | Part ID                                          |
| `RArm`        | uint16 | Right arm weapon                                 |
| `LArm`        | uint16 | Left arm weapon                                  |
| `RBack`       | uint16 | Right back weapon                                |
| `LBack`       | uint16 | Left back weapon                                 |
| `HangarRArm`  | uint16 | Hangar right arm                                 |
| `HangarLArm`  | uint16 | Hangar left arm                                  |
| `HangarRBack` | uint16 | Hangar right back                                |
| `HangarLBack` | uint16 | Hangar left back                                 |
| `TuneEN`      | uint8  | Energy tuning                                    |
| `TuneShell`   | uint8  | Shell defense tuning                             |
| `TuneEnergy`  | uint8  | Energy defense tuning                            |
| `TuneMobility`| uint8  | Mobility tuning                                  |
| `OSChip`      | uint8  | OS chip byte                                     |
| `AI`          | uint16 | AI behavior set ID                               |
| `AIName`      | string | Human-readable AI preset                         |
| `Tactics`     | uint16 | Tactics ID                                       |
| `Skill`       | uint16 | Skill value                                      |
| `Offense`     | uint16 | Offense value                                    |
| `Defense`     | uint16 | Defense value                                    |
| `Counter`     | uint16 | Counter value                                    |
| `Team`        | uint16 | Team layout index                                |
| `AP`          | uint16 | Armor points                                     |
| `ColorMap`    | string | Color map identifier                             |
| `ColorPreset` | string | Color preset identifier                          |
| `Region`      | string | `"US"`, `"EU"`, or `"JP"`                        |

## Schema File

The parser requires `data/ac_memory_schema.json` (provided in the repo). It defines:
- Byte offsets for each AC field
- `data_bin_layout` for static 190 KB `DATA.BIN` extraction
- `identifier.anchor_string` (`"FORMULA F"`) for fallback string-scan mode

## Region Detection

Region is inferred from game ID strings in the decompressed data:
- `"ULES"` → EU
- `"ULJS"` → JP
- default → US

## Colour Overrides

`TeamColorScheme` provides packed BGRA values for injecting custom colours at match time:

```go
cs := parser.TeamColorScheme{
    WeaponMain: 0xFF0000FF, // Red (LE BGRA)
    WeaponSec:  0xFFFF0000, // Blue
    FrameMain:  0xFF00FF00, // Green
    FrameSec:   0xFFFFFFFF, // White
}
```
