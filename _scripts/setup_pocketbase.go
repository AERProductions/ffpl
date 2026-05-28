// setup_pocketbase.go — Create all FFPL PocketBase collections via the Admin API.
//
// Run ONCE after a fresh PocketBase install:
//
//	go run _scripts/setup_pocketbase.go
//
// Prompts for admin email + password (or reads FFPL_PB_EMAIL / FFPL_PB_PASS env vars).
// Safe to re-run — skips collections that already exist.
//
// Collections created (unified schema from Main PB + ffpl-server PB):
//
//	ac_loadouts            — registered AC builds (one per AC per player)
//	matches                — match records (queued → running → completed)
//	challenges             — challenge requests between pilots
//	disputes               — disputed match results awaiting commissioner review
//	announcements          — league announcements / news feed
//	season_info            — singleton season metadata
//	pilot_profiles         — pilot-curated profile: handle, bio, challenge mode, replay prefs
//	rewards                — prize pool rewards for pilots
//	league_sponsors        — in-universe sponsor entities (factions / patrons)
//	events                 — live and upcoming events (all game modes)
//	season_titles          — pilot titles earned during seasons
//	antipad_flags          — antipad cheat detection flags
//	event_holdings         — CTVIP ball / Siege fortress holder tracking
//	event_modifiers        — event modifier toggles (iron_man, attrition, etc.)
//	event_pairings         — bracket pairings for tournaments
//	event_participants     — registered participants for structured events
//	marketplace_listings   — marketplace for selling items
//	pilot_sponsor_badges   — in-universe patronage badges for pilots
//	pilot_color_packs      — owned color pack wares
//	color_packs            — available color packs (official + community)
//	commissioner_licenses  — commissioner license records
//	commissioners          — commissioner dashboard records
//	koth_queue             — King of the Hill challenger queue
//	grand_prix_packages    — Grand Prix stage bundles
//	prize_pools            — event prize pool tracking
//	sponsor_badges         — event donation / sponsorship badges
//	sponsorship_applications — pilot applications for in-universe patronage
//	chips_wallets          — in-universe currency wallets
//	teams                  — team / clan records
package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
)

const pbBase = "http://127.0.0.1:8090"

func main() {
	email, pass := credentials()

	fmt.Println("\n[FFPL Setup] Authenticating with PocketBase admin...")
	token, err := adminAuth(email, pass)
	if err != nil {
		fmt.Fprintf(os.Stderr, "Auth failed: %v\n", err)
		os.Exit(1)
	}
	fmt.Println("[FFPL Setup] Authenticated ✓")

	existing, err := existingCollections(token)
	if err != nil {
		fmt.Fprintf(os.Stderr, "Could not list existing collections: %v\n", err)
		os.Exit(1)
	}

	for _, col := range allCollections() {
		if existing[col.Name] {
			fmt.Printf("[FFPL Setup] %-30s already exists — skipped\n", col.Name)
			continue
		}
		if err := createCollection(token, col); err != nil {
			fmt.Fprintf(os.Stderr, "[FFPL Setup] FAILED %-30s: %v\n", col.Name, err)
			os.Exit(1)
		}
		fmt.Printf("[FFPL Setup] %-30s created ✓\n", col.Name)
	}

	fmt.Println("\n[FFPL Setup] Done. All collections ready.")
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

func credentials() (email, pass string) {
	email = os.Getenv("FFPL_PB_EMAIL")
	pass = os.Getenv("FFPL_PB_PASS")
	if email != "" && pass != "" {
		return
	}
	r := bufio.NewReader(os.Stdin)
	if email == "" {
		fmt.Print("PocketBase admin email: ")
		email, _ = r.ReadString('\n')
		email = strings.TrimSpace(email)
	}
	if pass == "" {
		fmt.Print("PocketBase admin password: ")
		pass, _ = r.ReadString('\n')
		pass = strings.TrimSpace(pass)
	}
	return
}

func adminAuth(email, pass string) (string, error) {
	payload, _ := json.Marshal(map[string]string{
		"identity": email,
		"password": pass,
	})
	resp, err := http.Post(pbBase+"/api/admins/auth-with-password",
		"application/json", bytes.NewBuffer(payload))
	if err != nil {
		return "", fmt.Errorf("HTTP error: %w", err)
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)
	if resp.StatusCode != 200 {
		return "", fmt.Errorf("status %d: %s", resp.StatusCode, body)
	}
	var result struct {
		Token string `json:"token"`
	}
	json.Unmarshal(body, &result)
	if result.Token == "" {
		return "", fmt.Errorf("no token in response")
	}
	return result.Token, nil
}

// ─── Existing collections ─────────────────────────────────────────────────────

func existingCollections(token string) (map[string]bool, error) {
	req, _ := http.NewRequest("GET", pbBase+"/api/collections?perPage=200", nil)
	req.Header.Set("Authorization", token)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	var result struct {
		Items []struct {
			Name string `json:"name"`
		} `json:"items"`
	}
	json.NewDecoder(resp.Body).Decode(&result)
	m := make(map[string]bool)
	for _, item := range result.Items {
		m[item.Name] = true
	}
	return m, nil
}

// ─── Collection definitions ───────────────────────────────────────────────────

type field struct {
	Name     string      `json:"name"`
	Type     string      `json:"type"`
	Required bool        `json:"required"`
	Options  interface{} `json:"options,omitempty"`
}

type numberOptions struct {
	Min *float64 `json:"min,omitempty"`
	Max *float64 `json:"max,omitempty"`
}

type collection struct {
	Name       string  `json:"name"`
	Type       string  `json:"type"`
	Schema     []field `json:"schema"`
	ListRule   *string `json:"listRule"`
	ViewRule   *string `json:"viewRule"`
	CreateRule *string `json:"createRule"`
	UpdateRule *string `json:"updateRule"`
	DeleteRule *string `json:"deleteRule"`
}

func ptr(s string) *string        { return &s }
func open() *string               { return ptr("") }
func floatPtr(f float64) *float64 { return &f }

func selOpts(values []string, maxSelect int) map[string]interface{} {
	return map[string]interface{}{
		"values":    values,
		"maxSelect": maxSelect,
	}
}

func relOpts(maxSelect int) map[string]interface{} {
	return map[string]interface{}{
		"collectionId":  "",
		"cascadeDelete": false,
		"maxSelect":     maxSelect,
	}
}

func allCollections() []collection {
	zero := 0.0

	return []collection{
		// ── ac_loadouts ─────────────────────────────────────────────────────
		{
			Name: "ac_loadouts",
			Type: "base",
			Schema: []field{
				{Name: "ac_name", Type: "text", Required: true},
				{Name: "tamper_hash", Type: "text"},
				{Name: "part_hashes", Type: "json", Options: map[string]interface{}{"maxSize": 2000000}},
				{Name: "ai_performance", Type: "json", Options: map[string]interface{}{"maxSize": 2000000}},
				{Name: "ops_chips", Type: "json", Options: map[string]interface{}{"maxSize": 2000000}},
				{Name: "region", Type: "text", Options: map[string]interface{}{"maxSize": 10}},
				{Name: "team", Type: "text"},
				{Name: "owner_id", Type: "text"},
				{Name: "user_id", Type: "relation", Options: relOpts(1)},
				{Name: "wins", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "losses", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "draws", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "score", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "rating", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "rating_deviation", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "rating_volatility", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "banned", Type: "bool"},
				{Name: "color_scheme", Type: "json", Options: map[string]interface{}{"maxSize": 10000}},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── matches ─────────────────────────────────────────────────────────
		{
			Name: "matches",
			Type: "base",
			Schema: []field{
				{Name: "challenger_loadout", Type: "text", Required: true},
				{Name: "defender_loadout", Type: "text", Required: true},
				{Name: "challenge_id", Type: "text"},
				{Name: "status", Type: "text", Required: true},
				{Name: "winner", Type: "text"},
				{Name: "replay_url", Type: "url"},
				{Name: "replay_file", Type: "file"},
				{Name: "bracket_round", Type: "text"},
				{Name: "round_results", Type: "json", Options: map[string]interface{}{"maxSize": 50000}},
				{Name: "vod_url", Type: "url"},
				{Name: "error_msg", Type: "text"},
				{Name: "date", Type: "date"},
				{Name: "match_format", Type: "text"},
				{Name: "event_id", Type: "text"},
				{Name: "execution_mode", Type: "select", Options: selOpts([]string{"client", "server"}, 1)},
				{Name: "issued_ppst_sha256", Type: "text"},
				{Name: "match_token", Type: "text"},
				{Name: "admin_override_winner", Type: "text"},
				{Name: "admin_override_reason", Type: "text"},
				{Name: "game_mode", Type: "select", Options: selOpts([]string{"standard", "koth", "ctvip", "siege", "grand_prix"}, 1)},
				{Name: "eqs_score", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "meq_score", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "match_duration_seconds", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "ap_margin_pct", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "forfeit_reason", Type: "text"},
				{Name: "challenger_rating", Type: "number"},
				{Name: "challenger_rd", Type: "number"},
				{Name: "defender_rating", Type: "number"},
				{Name: "defender_rd", Type: "number"},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── challenges ──────────────────────────────────────────────────────
		{
			Name: "challenges",
			Type: "base",
			Schema: []field{
				{Name: "challenger", Type: "text", Required: true},
				{Name: "defender", Type: "text", Required: true},
				{Name: "message", Type: "text"},
				{Name: "status", Type: "text", Required: true},
				{Name: "match_id", Type: "text"},
				{Name: "match_format", Type: "text"},
				{Name: "event_id", Type: "text"},
				{Name: "execution_mode", Type: "select", Options: selOpts([]string{"client", "server"}, 1)},
				{Name: "game_mode", Type: "select", Options: selOpts([]string{"standard", "koth", "ctvip", "siege", "grand_prix"}, 1)},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── disputes ────────────────────────────────────────────────────────
		{
			Name: "disputes",
			Type: "base",
			Schema: []field{
				{Name: "match_id", Type: "text", Required: true},
				{Name: "reporter", Type: "text"},
				{Name: "reason", Type: "text"},
				{Name: "status", Type: "text", Required: true},
				{Name: "resolution", Type: "text"},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── announcements ────────────────────────────────────────────────────
		{
			Name: "announcements",
			Type: "base",
			Schema: []field{
				{Name: "body", Type: "text", Required: true},
				{Name: "pinned", Type: "bool"},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── season_info (singleton) ──────────────────────────────────────────
		{
			Name: "season_info",
			Type: "base",
			Schema: []field{
				{Name: "name", Type: "text"},
				{Name: "status", Type: "text"},
				{Name: "starts_at", Type: "date"},
				{Name: "ends_at", Type: "date"},
				{Name: "rules", Type: "text", Options: map[string]interface{}{"max": 5000}},
				{Name: "reward_part_id", Type: "number", Options: numberOptions{Min: floatPtr(0)}},
				{Name: "reward_part_region", Type: "text", Options: map[string]interface{}{"max": 4}},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── pilot_profiles ───────────────────────────────────────────────────
		{
			Name: "pilot_profiles",
			Type: "base",
			Schema: []field{
				{Name: "ac_name", Type: "text", Required: true},
				{Name: "handle", Type: "text"},
				{Name: "bio", Type: "text", Options: map[string]interface{}{"max": 280}},
				{Name: "challenge_mode", Type: "text"},
				{Name: "vacation_starts", Type: "date"},
				{Name: "vacation_until", Type: "date"},
				{Name: "vacation_used_this_year", Type: "number", Options: numberOptions{Min: floatPtr(0), Max: floatPtr(3)}},
				{Name: "replay_visibility", Type: "text"},
				{Name: "loadout_id", Type: "relation", Options: relOpts(1)},
				{Name: "discord_webhook_url", Type: "url"},
				{Name: "qrl_wallet", Type: "text"},
				{Name: "acloadout_id", Type: "text"},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── rewards ───────────────────────────────────────────────────────────
		{
			Name: "rewards",
			Type: "base",
			Schema: []field{
				{Name: "recipient_ac_name", Type: "text"},
				{Name: "event_id", Type: "text", Required: true},
				{Name: "pilot_id", Type: "text"},
				{Name: "type", Type: "select", Required: true, Options: selOpts([]string{"prize_pool", "tournament", "season_reward", "sponsor_bonus"}, 1)},
				{Name: "value_quanta", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "claimed", Type: "bool"},
				{Name: "claim_address", Type: "text"},
				{Name: "tx_hash", Type: "text"},
				{Name: "awarded_by", Type: "text"},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── qrl_balances ──────────────────────────────────────────────────────
		{
			Name: "qrl_balances",
			Type: "base",
			Schema: []field{
				{Name: "address", Type: "text", Required: true},
				{Name: "balance", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "updated", Type: "date"},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── qrl_transactions ───────────────────────────────────────────────────
		{
			Name: "qrl_transactions",
			Type: "base",
			Schema: []field{
				{Name: "from_address", Type: "text", Required: true},
				{Name: "to_address", Type: "text", Required: true},
				{Name: "amount", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "timestamp", Type: "date"},
				{Name: "event_id", Type: "text"},
				{Name: "admin_id", Type: "text"},
				{Name: "status", Type: "select", Options: selOpts([]string{"pending", "confirmed", "failed"}, 1)},
				{Name: "ots_index", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "tx_hash", Type: "text"},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── league_sponsors ───────────────────────────────────────────────────
		{
			Name: "league_sponsors",
			Type: "base",
			Schema: []field{
				{Name: "brand_name", Type: "text"},
				{Name: "label", Type: "text"},
				{Name: "tier", Type: "select", Options: selOpts([]string{"standard", "premium", "elite"}, 1)},
				{Name: "logo_url", Type: "url"},
				{Name: "link_url", Type: "url"},
				{Name: "active_from", Type: "date"},
				{Name: "active_to", Type: "date"},
				{Name: "approved_by", Type: "relation", Options: relOpts(1)},
				{Name: "description", Type: "text"},
				{Name: "benefits", Type: "text"},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── events ────────────────────────────────────────────────────────────
		{
			Name: "events",
			Type: "base",
			Schema: []field{
				{Name: "title", Type: "text"},
				{Name: "name", Type: "text"},
				{Name: "description", Type: "text"},
				{Name: "status", Type: "select", Options: selOpts([]string{"draft", "upcoming", "live", "completed", "cancelled"}, 1)},
				{Name: "is_public", Type: "bool"},
				{Name: "stream_url", Type: "url"},
				{Name: "replay_url", Type: "url"},
				{Name: "commissioner_id", Type: "relation", Options: relOpts(1)},
				{Name: "sanctioned", Type: "bool"},
				{Name: "scheduled_at", Type: "date"},
				{Name: "starts_at", Type: "date"},
				{Name: "ends_at", Type: "date"},
				{Name: "max_slots", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "format", Type: "select", Options: selOpts([]string{"single_elim", "double_elim", "round_robin", "swiss", "ladder"}, 1)},
				{Name: "region", Type: "select", Options: selOpts([]string{"US", "EU", "JP"}, 1)},
				{Name: "bracket_type", Type: "select", Options: selOpts([]string{"SE", "DE", "RR", "SW"}, 1)},
				{Name: "type", Type: "select", Options: selOpts([]string{"tournament", "challenge", "maintenance", "announcement"}, 1)},
				{Name: "mode", Type: "select", Options: selOpts([]string{"standard", "koth", "ctvip", "siege", "grand_prix"}, 1)},
				{Name: "game_mode", Type: "select", Options: selOpts([]string{"standard", "koth", "ctvip", "siege", "grand_prix"}, 1)},
				{Name: "schedule", Type: "json", Options: map[string]interface{}{"maxSize": 50000}},
				{Name: "storm_windows", Type: "json", Options: map[string]interface{}{"maxSize": 50000}},
				{Name: "koth_max_attempts", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "koth_lockout_hours", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "ctvip_ac_slot", Type: "number", Options: numberOptions{Min: floatPtr(0), Max: floatPtr(4)}},
				{Name: "ctvip_charge_cap", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "siege_defense_rounds", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "prize_pool_address", Type: "text"},
				{Name: "prize_pool_template", Type: "select", Options: selOpts([]string{"winner_takes_all", "top_3", "top_8", "decay_split"}, 1)},
				{Name: "ecm_threshold", Type: "number", Options: numberOptions{Min: &zero}},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── season_titles ────────────────────────────────────────────────────
		{
			Name: "season_titles",
			Type: "base",
			Schema: []field{
				{Name: "pilot_id", Type: "text", Required: true},
				{Name: "title_key", Type: "text", Required: true},
				{Name: "title_label", Type: "text"},
				{Name: "title", Type: "text"},
				{Name: "season", Type: "text"},
				{Name: "awarded_at", Type: "date"},
				{Name: "rank", Type: "select", Options: selOpts([]string{"bronze", "silver", "gold", "platinum", "diamond"}, 1)},
				{Name: "event_id", Type: "text"},
				{Name: "region", Type: "select", Options: selOpts([]string{"US", "EU", "JP"}, 1)},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── antipad_flags ────────────────────────────────────────────────────
		{
			Name: "antipad_flags",
			Type: "base",
			Schema: []field{
				{Name: "match_id", Type: "text", Required: true},
				{Name: "event_id", Type: "text"},
				{Name: "flag_type", Type: "select", Required: true, Options: selOpts([]string{"stat_tamper", "baseline_violation", "loadout_mismatch", "token_fail", "replay_missing"}, 1)},
				{Name: "detected_at", Type: "date"},
				{Name: "signal_value", Type: "number"},
				{Name: "resolved", Type: "bool"},
				{Name: "resolved_by", Type: "text"},
				{Name: "resolution_note", Type: "text"},
				{Name: "involved_pilots", Type: "json", Options: map[string]interface{}{"maxSize": 10000}},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── event_holdings ────────────────────────────────────────────────────
		{
			Name: "event_holdings",
			Type: "base",
			Schema: []field{
				{Name: "holder_id", Type: "text", Required: true},
				{Name: "event_id", Type: "text", Required: true},
				{Name: "mode_context", Type: "select", Required: true, Options: selOpts([]string{"ball", "fortress"}, 1)},
				{Name: "held_from", Type: "date", Required: true},
				{Name: "held_until", Type: "date"},
				{Name: "transfer_type", Type: "select", Options: selOpts([]string{"match_loss", "timeout", "forfeit", "event_end", "initial_grant", "match_win_retain"}, 1)},
				{Name: "eqs_at_transfer", Type: "number"},
				{Name: "duration_seconds", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "match_id", Type: "text"},
				{Name: "quantity", Type: "number", Options: numberOptions{Min: &zero}},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── event_modifiers ───────────────────────────────────────────────────
		{
			Name: "event_modifiers",
			Type: "base",
			Schema: []field{
				{Name: "event_id", Type: "text", Required: true},
				{Name: "iron_man", Type: "bool"},
				{Name: "attrition", Type: "bool"},
				{Name: "storm_windows_active", Type: "bool"},
				{Name: "ecm_active", Type: "bool"},
				{Name: "oracle_duel", Type: "bool"},
				{Name: "hidden_ball", Type: "bool"},
				{Name: "ecm_threshold", Type: "number", Options: numberOptions{Min: &zero}},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── event_pairings ─────────────────────────────────────────────────────
		{
			Name: "event_pairings",
			Type: "base",
			Schema: []field{
				{Name: "event_id", Type: "text", Required: true},
				{Name: "challenger_loadout", Type: "text", Required: true},
				{Name: "defender_loadout", Type: "text", Required: true},
				{Name: "match_id", Type: "text"},
				{Name: "round_number", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "sort_order", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "status", Type: "select", Options: selOpts([]string{"pending", "queued", "running", "completed", "disputed"}, 1)},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── event_participants ─────────────────────────────────────────────────
		{
			Name: "event_participants",
			Type: "base",
			Schema: []field{
				{Name: "event_id", Type: "text", Required: true},
				{Name: "loadout_id", Type: "text", Required: true},
				{Name: "seed", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "status", Type: "select", Options: selOpts([]string{"registered", "checked_in", "withdrawn", "eliminated"}, 1)},
				{Name: "checked_in", Type: "bool"},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── marketplace_listings ───────────────────────────────────────────────
		{
			Name: "marketplace_listings",
			Type: "base",
			Schema: []field{
				{Name: "seller_id", Type: "relation", Options: relOpts(1)},
				{Name: "ref_id", Type: "text"},
				{Name: "listing_type", Type: "select", Options: selOpts([]string{"loadout", "color_pack", "title", "badge"}, 1)},
				{Name: "title", Type: "text"},
				{Name: "description", Type: "text"},
				{Name: "descriptions", Type: "text"},
				{Name: "price_shors", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "price_chips", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "base_price_chips", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "status", Type: "select", Options: selOpts([]string{"active", "sold", "cancelled", "expired"}, 1)},
				{Name: "buyer_id", Type: "relation", Options: relOpts(1)},
				{Name: "tx_hash", Type: "text"},
				{Name: "created", Type: "date"},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── pilot_sponsor_badges ───────────────────────────────────────────────
		{
			Name: "pilot_sponsor_badges",
			Type: "base",
			Schema: []field{
				{Name: "pilot_id", Type: "relation", Options: relOpts(1)},
				{Name: "tier", Type: "select", Options: selOpts([]string{"standard", "premium", "elite"}, 1)},
				{Name: "awarded", Type: "text"},
				{Name: "awarded_at", Type: "date"},
				{Name: "sponsor_id", Type: "relation", Options: relOpts(1)},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── pilot_color_packs ──────────────────────────────────────────────────
		{
			Name: "pilot_color_packs",
			Type: "base",
			Schema: []field{
				{Name: "pilot_id", Type: "relation", Options: relOpts(1)},
				{Name: "color_pack_id", Type: "relation", Options: relOpts(1)},
				{Name: "acquired_at", Type: "date"},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── color_packs ────────────────────────────────────────────────────────
		{
			Name: "color_packs",
			Type: "base",
			Schema: []field{
				{Name: "name", Type: "text", Required: true},
				{Name: "author_id", Type: "relation", Options: relOpts(1)},
				{Name: "color_data", Type: "json", Required: true, Options: map[string]interface{}{"maxSize": 2000000}},
				{Name: "rarity", Type: "select", Required: true, Options: selOpts([]string{"common", "uncommon", "rare", "epic", "legendary"}, 1)},
				{Name: "mint_price_chips", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "is_official", Type: "bool"},
				{Name: "created", Type: "date"},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── commissioner_licenses ─────────────────────────────────────────────
		{
			Name: "commissioner_licenses",
			Type: "base",
			Schema: []field{
				{Name: "user_id", Type: "relation", Options: relOpts(1)},
				{Name: "key_hash", Type: "text"},
				{Name: "tier", Type: "select", Options: selOpts([]string{"bronze", "silver", "gold", "platinum"}, 1)},
				{Name: "license_tier", Type: "select", Options: selOpts([]string{"bronze", "silver", "gold", "platinum"}, 1)},
				{Name: "valid_from", Type: "date"},
				{Name: "valid_until", Type: "date"},
				{Name: "max_participants", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "events_run", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "is_suspended", Type: "bool"},
				{Name: "handle", Type: "text"},
				{Name: "silver_fee_ceiling", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "gold_fee_ceiling", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "platinum_fee_ceiling", Type: "number", Options: numberOptions{Min: &zero}},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── commissioners ──────────────────────────────────────────────────────
		{
			Name: "commissioners",
			Type: "base",
			Schema: []field{
				{Name: "handle", Type: "text"},
				{Name: "user_id", Type: "text"},
				{Name: "key_hash", Type: "text"},
				{Name: "active", Type: "bool"},
				{Name: "notes", Type: "text"},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── koth_queue ───────────────────────────────────────────────────────
		{
			Name: "koth_queue",
			Type: "base",
			Schema: []field{
				{Name: "event_id", Type: "text", Required: true},
				{Name: "loadout_id", Type: "text", Required: true},
				{Name: "pilot_id", Type: "text", Required: true},
				{Name: "joined_at", Type: "date"},
				{Name: "position", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "status", Type: "select", Options: selOpts([]string{"waiting", "active", "eliminated", "locked_out", "champion"}, 1)},
				{Name: "attempts_used", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "locked_until", Type: "date"},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── grand_prix_packages ──────────────────────────────────────────────
		{
			Name: "grand_prix_packages",
			Type: "base",
			Schema: []field{
				{Name: "name", Type: "text", Required: true},
				{Name: "slug", Type: "text", Required: true},
				{Name: "stage_ids", Type: "json", Options: map[string]interface{}{"maxSize": 50000}},
				{Name: "ecm_profile_avg", Type: "number"},
				{Name: "badge_color", Type: "text"},
				{Name: "description", Type: "text"},
				{Name: "region", Type: "select", Options: selOpts([]string{"US", "EU", "JP"}, 1)},
				{Name: "season", Type: "text"},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── prize_pools ────────────────────────────────────────────────────────
		{
			Name: "prize_pools",
			Type: "base",
			Schema: []field{
				{Name: "event_id", Type: "text"},
				{Name: "qrl_address", Type: "text"},
				{Name: "template", Type: "select", Options: selOpts([]string{"winner_takes_all", "top_3", "top_8", "decay_split"}, 1)},
				{Name: "total_donated", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "distributed", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "snapshot_at_close", Type: "date"},
				{Name: "distribution_log", Type: "json", Options: map[string]interface{}{"maxSize": 500000}},
				{Name: "distribution_mode", Type: "select", Options: selOpts([]string{"auto", "manual"}, 1)},
				{Name: "market_price_at_close", Type: "number"},
				{Name: "status", Type: "select", Options: selOpts([]string{"open", "locked", "closed", "disbursed"}, 1)},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── sponsor_badges ───────────────────────────────────────────────────
		// Event donation / sponsorship badges (not pilot patronage — see pilot_sponsor_badges)
		{
			Name: "sponsor_badges",
			Type: "base",
			Schema: []field{
				{Name: "event_id", Type: "text", Required: true},
				{Name: "donor_handle", Type: "text"},
				{Name: "donor_user_id", Type: "text"},
				{Name: "amount_quanta", Type: "number", Required: true, Options: numberOptions{Min: &zero}},
				{Name: "tier", Type: "select", Required: true, Options: selOpts([]string{"bronze", "silver", "gold", "platinum"}, 1)},
				{Name: "donated_at", Type: "date"},
				{Name: "tx_hash", Type: "text"},
				{Name: "refunded", Type: "bool"},
				{Name: "refund_tx_hash", Type: "text"},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── sponsorship_applications ──────────────────────────────────────────
		{
			Name: "sponsorship_applications",
			Type: "base",
			Schema: []field{
				{Name: "pilot_id", Type: "relation", Options: relOpts(1)},
				{Name: "tier", Type: "select", Options: selOpts([]string{"standard", "premium", "elite"}, 1)},
				{Name: "status", Type: "select", Options: selOpts([]string{"pending", "approved", "rejected"}, 1)},
				{Name: "reason", Type: "text"},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── chips_wallets ────────────────────────────────────────────────────
		{
			Name: "chips_wallets",
			Type: "base",
			Schema: []field{
				{Name: "user_id", Type: "text", Required: true},
				{Name: "balance", Type: "number", Required: true, Options: numberOptions{Min: &zero}},
				{Name: "created", Type: "date", Required: true},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},

		// ── teams ────────────────────────────────────────────────────────────
		{
			Name: "teams",
			Type: "base",
			Schema: []field{
				{Name: "name", Type: "text"},
				{Name: "rank", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "owner", Type: "relation", Options: relOpts(1)},
				{Name: "wins", Type: "number", Options: numberOptions{Min: &zero}},
				{Name: "losses", Type: "number", Options: numberOptions{Min: &zero}},
			},
			ListRule:   open(),
			ViewRule:   open(),
			CreateRule: open(),
			UpdateRule: open(),
			DeleteRule: open(),
		},
	}
}

// ─── Create collection ────────────────────────────────────────────────────────

func createCollection(token string, col collection) error {
	body, _ := json.Marshal(col)
	req, _ := http.NewRequest("POST", pbBase+"/api/collections", bytes.NewBuffer(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", token)

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	respBody, _ := io.ReadAll(resp.Body)
	if resp.StatusCode >= 400 {
		return fmt.Errorf("status %d: %s", resp.StatusCode, respBody)
	}
	return nil
}
