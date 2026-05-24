package parser

import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"testing"
)

// ─── Test helpers ──────────────────────────────────────────────────────────

func makeU16LE(v uint16) []byte {
	b := make([]byte, 2)
	binary.LittleEndian.PutUint16(b, v)
	return b
}

// writeU16LE writes a uint16 LE value into data at offset.
func writeU16LE(data []byte, offset int, v uint16) {
	binary.LittleEndian.PutUint16(data[offset:offset+2], v)
}

// makeTestSchema returns a minimal SchemaWrapper with a data_bin_layout
// suitable for testing extractByDataBinLayout.
func makeTestSchema() SchemaWrapper {
	return SchemaWrapper{
		ACStruct: ACStructSchema{
			Identifier: IdentifierSchema{
				AnchorString: "FORMULA F",
				Encoding:     "ascii",
				Length:       12,
			},
			LoadoutOffsets: map[string]int{
				"Head":        76,
				"Core":        78,
				"Arms":        80,
				"Legs":        -16,
				"Legs_Struct": 82,
				"Booster":     84,
				"FCS":         86,
				"Generator":   88,
				"Radiator":    90,
				"Inside":      92,
				"Extension":   94,
				"Back_R":      96,
				"Back_L":      98,
				"Arm_R":       100,
				"Arm_L":       102,
			},
			AIPerformanceOffsets: map[string]int{
				"Enemy_Base": 472,
			},
			OperationsGrid: map[string]int{
				"ac1_offset": 38900,
			},
			DataBinLayout: &DataBinLayout{
				ACBaseOffsets: map[string]int{
					"AC1": 16,
					"AC2": 400,
					"AC3": 784,
					"AC4": 1168,
					"AC5": 1552,
				},
				ACNameOffsetFromBase: 0,
				PartOffsetsFromBase: map[string]int{
					"Head":        76,
					"Core":        78,
					"Arms":        80,
					"Legs":        -16,
					"Legs_Struct": 82,
					"Booster":     84,
					"FCS":         86,
					"Generator":   88,
					"Radiator":    90,
					"Inside":      92,
					"Extension":   94,
					"Back_R":      96,
					"Back_L":      98,
					"Arm_R":       100,
					"Arm_L":       102,
				},
			},
		},
	}
}

// buildSyntheticAC creates a single AC struct at the given anchor offset.
// The AC name is placed at anchor, and part IDs are written at their offsets.
func buildSyntheticAC(data []byte, anchor int, name string, coreID, legsID uint16) {
	copy(data[anchor:], []byte(name))
	writeU16LE(data, anchor+offCore, coreID)
	writeU16LE(data, anchor+offLegs, legsID)
	writeU16LE(data, anchor+offLegsStruct, 1) // valid legs_struct
	writeU16LE(data, anchor+offGenerator, 1)  // valid generator
}

// buildSmallDATA creates a synthetic ~2KB DATA.BIN with 5 valid ACs at
// the data_bin_layout base offsets.
func buildSmallDATA() []byte {
	data := make([]byte, 2048)
	for i, offset := range []int{16, 400, 784, 1168, 1552} {
		name := []byte("AC")
		name = append(name, byte('0'+i+1))
		buildSyntheticAC(data, offset, string(name), 1, 1)
	}
	return data
}

// buildLargeRAMDump creates a synthetic 18MB byte slice with a valid 5-AC
// team at the first known range.
func buildLargeRAMDump() []byte {
	data := make([]byte, 18*1024*1024)
	base := 0x01024000
	for i := 0; i < acTeamSize; i++ {
		anchor := base + i*acStructStride
		name := []byte("RAM")
		name = append(name, byte('0'+i+1))
		buildSyntheticAC(data, anchor, string(name), 1, 1)
	}
	return data
}

// ─── isValidRequiredPartID ─────────────────────────────────────────────────

func TestIsValidRequiredPartID(t *testing.T) {
	cases := []struct {
		id   uint16
		want bool
	}{
		{0, false},
		{1, true},
		{100, true},
		{427, true},
		{428, false},
		{maxPartID, false},
		{maxPartID + 1, false},
		{0xFFFF, false},
	}
	for _, tc := range cases {
		got := isValidRequiredPartID(tc.id)
		if got != tc.want {
			t.Errorf("isValidRequiredPartID(%d) = %v, want %v", tc.id, got, tc.want)
		}
	}
}

// ─── detectRegion ──────────────────────────────────────────────────────────

func TestDetectRegion(t *testing.T) {
	cases := []struct {
		data []byte
		want string
	}{
		{[]byte("hello ULJS19001 world"), "JP"},
		{[]byte("hello ULES00219 world"), "EU"},
		{[]byte("hello ULUS10034 world"), "US"},
		{[]byte("no game id here"), "US"},
		{[]byte("EU embeds both ULES00219 and ULJS00003"), "EU"},
		{nil, "US"},
		{[]byte{}, "US"},
	}
	for _, tc := range cases {
		got := detectRegion(tc.data)
		if got != tc.want {
			t.Errorf("detectRegion(%q) = %q, want %q", tc.data, got, tc.want)
		}
	}
}

// ─── maybeDecompressZSTD ───────────────────────────────────────────────────

func TestMaybeDecompressZSTD_NoMagic(t *testing.T) {
	input := []byte("not a zstd file")
	out, err := maybeDecompressZSTD(input)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !bytes.Equal(out, input) {
		t.Fatalf("expected passthrough, got %q", out)
	}
}

// ─── maybeDecompressZlib ─────────────────────────────────────────────────

func TestMaybeDecompressZlib_NoMagic(t *testing.T) {
	input := []byte("not zlib")
	out, err := maybeDecompressZlib(input)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !bytes.Equal(out, input) {
		t.Fatalf("expected passthrough, got %q", out)
	}
}

func TestMaybeDecompressZlib_ShortData(t *testing.T) {
	input := []byte{0x78} // only 1 byte
	out, err := maybeDecompressZlib(input)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !bytes.Equal(out, input) {
		t.Fatalf("expected passthrough for short data, got %q", out)
	}
}

// ─── extractOneAC ──────────────────────────────────────────────────────────

func TestExtractOneAC_Valid(t *testing.T) {
	data := make([]byte, 512)
	buildSyntheticAC(data, 16, "TESTAC", 5, 10)

	ac, ok := extractOneAC(data, 16)
	if !ok {
		t.Fatal("expected valid AC extraction")
	}
	if ac.Profile != "TESTAC" {
		t.Errorf("Profile = %q, want TESTAC", ac.Profile)
	}
	if ac.PartHashes["Core"] != 5 {
		t.Errorf("Core = %d, want 5", ac.PartHashes["Core"])
	}
	if ac.PartHashes["Legs"] != 10 {
		t.Errorf("Legs = %d, want 10", ac.PartHashes["Legs"])
	}
	if ac.TamperHash == "" {
		t.Error("TamperHash should not be empty")
	}
}

func TestExtractOneAC_InvalidBounds(t *testing.T) {
	data := make([]byte, 50)
	_, ok := extractOneAC(data, 16)
	if ok {
		t.Error("expected failure for short data")
	}
}

func TestExtractOneAC_InvalidParts(t *testing.T) {
	data := make([]byte, 512)
	// Core = 0 (invalid)
	buildSyntheticAC(data, 16, "BADAC", 0, 1)
	_, ok := extractOneAC(data, 16)
	if ok {
		t.Error("expected failure for invalid Core")
	}
}

func TestExtractOneAC_ShiftJISName(t *testing.T) {
	data := make([]byte, 512)
	// Write a Shift-JIS name: 0x82 0xA0 = "あ" (hiragana 'a')
	name := []byte{0x82, 0xA0, 0x00}
	copy(data[16:], name)
	writeU16LE(data, 16+offCore, 5)
	writeU16LE(data, 16+offLegs, 10)
	writeU16LE(data, 16+offLegsStruct, 1)
	writeU16LE(data, 16+offGenerator, 1)

	ac, ok := extractOneAC(data, 16)
	if !ok {
		t.Fatal("expected valid AC extraction")
	}
	if ac.Profile == "" {
		t.Error("Shift-JIS name should decode to non-empty string")
	}
}

// ─── extractByDataBinLayout ────────────────────────────────────────────────

func TestExtractByDataBinLayout(t *testing.T) {
	data := buildSmallDATA()
	schema := makeTestSchema()

	loadouts, err := extractByDataBinLayout(data, &schema)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(loadouts) != 5 {
		t.Fatalf("expected 5 loadouts, got %d", len(loadouts))
	}
	for i, l := range loadouts {
		if l.Profile == "" {
			t.Errorf("loadout %d has empty profile", i)
		}
		if l.PartHashes["Core"] != 1 {
			t.Errorf("loadout %d Core = %d, want 1", i, l.PartHashes["Core"])
		}
	}
}

func TestExtractByDataBinLayout_NoLayout(t *testing.T) {
	data := buildSmallDATA()
	schema := makeTestSchema()
	schema.ACStruct.DataBinLayout = nil

	_, err := extractByDataBinLayout(data, &schema)
	if err == nil {
		t.Fatal("expected error when DataBinLayout is nil")
	}
}

// ─── extractByFormulaFScan ─────────────────────────────────────────────────

func TestExtractByFormulaFScan(t *testing.T) {
	data := make([]byte, 4096)
	// Place "FORMULA F 01" at offset 100 with valid parts
	copy(data[100:], []byte("FORMULA F 01"))
	writeU16LE(data, 100+offCore, 5)
	writeU16LE(data, 100+offLegs, 10)

	schema := makeTestSchema()
	loadouts, err := extractByFormulaFScan(data, &schema)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(loadouts) != 1 {
		t.Fatalf("expected 1 loadout, got %d", len(loadouts))
	}
	if loadouts[0].Profile != "FORMULA F 01" {
		t.Errorf("Profile = %q, want FORMULA F 01", loadouts[0].Profile)
	}
}

func TestExtractByFormulaFScan_NoMatch(t *testing.T) {
	data := []byte("no anchor string here")
	schema := makeTestSchema()
	loadouts, err := extractByFormulaFScan(data, &schema)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(loadouts) != 0 {
		t.Fatalf("expected 0 loadouts, got %d", len(loadouts))
	}
}

// ─── ParseSDDATARaw — small DATA.BIN path ──────────────────────────────────

func TestParseSDDATARaw_SmallDataBin(t *testing.T) {
	data := buildSmallDATA()
	schema := makeTestSchema()
	schemaBytes, _ := json.Marshal(schema)

	loadouts, err := ParseSDDATARaw(data, schemaBytes)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(loadouts) != 5 {
		t.Fatalf("expected 5 loadouts, got %d", len(loadouts))
	}
	if loadouts[0].Region != "US" {
		t.Errorf("Region = %q, want US", loadouts[0].Region)
	}
}

func TestParseSDDATARaw_SmallDataBin_JP(t *testing.T) {
	data := buildSmallDATA()
	// Embed JP game ID
	copy(data[100:], []byte("ULJS19001"))
	schema := makeTestSchema()
	schemaBytes, _ := json.Marshal(schema)

	loadouts, err := ParseSDDATARaw(data, schemaBytes)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(loadouts) != 5 {
		t.Fatalf("expected 5 loadouts, got %d", len(loadouts))
	}
	if loadouts[0].Region != "JP" {
		t.Errorf("Region = %q, want JP", loadouts[0].Region)
	}
}

// ─── ParseSDDATARaw — large PSP RAM dump path ──────────────────────────────

func TestParseSDDATARaw_LargeRAM(t *testing.T) {
	data := buildLargeRAMDump()
	schema := makeTestSchema()
	schemaBytes, _ := json.Marshal(schema)

	loadouts, err := ParseSDDATARaw(data, schemaBytes)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(loadouts) != 5 {
		t.Fatalf("expected 5 loadouts from RAM dump, got %d", len(loadouts))
	}
}

// ─── ParseSDDATARaw — passthrough without compression ──────────────────────

func TestParseSDDATARaw_InvalidSchema(t *testing.T) {
	data := buildSmallDATA()
	_, err := ParseSDDATARaw(data, []byte("not json"))
	if err == nil {
		t.Fatal("expected error for invalid schema JSON")
	}
}

// ─── Regression: maxPartID boundary ─────────────────────────────────────────

func TestMaxPartID_Boundary(t *testing.T) {
	// The off-by-one we fixed: partID == maxPartID (428) was incorrectly accepted.
	data := make([]byte, 2048)
	buildSyntheticAC(data, 16, "BOUNDARY", 1, 1)
	// Place part ID 428 at Head offset
	writeU16LE(data, 16+offHead, maxPartID)

	schema := makeTestSchema()
	loadouts, err := extractByDataBinLayout(data, &schema)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(loadouts) == 0 {
		t.Fatal("expected at least one loadout")
	}
	if _, exists := loadouts[0].PartHashes["Head"]; exists {
		t.Fatalf("part ID %d should NOT be accepted (boundary regression)", maxPartID)
	}
}
