package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"time"

	"github.com/AERProductions/ffpl/backend"
)

// registerSeasonRoutes registers season lifecycle endpoints
func registerSeasonRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/season/current", handleSeasonCurrent)
	mux.HandleFunc("/api/season/start", handleSeasonStart)
	mux.HandleFunc("/api/season/end", handleSeasonEnd)
	mux.HandleFunc("/api/season/standings", handleSeasonStandings)
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/season/current — returns the active season (no auth required)
// ─────────────────────────────────────────────────────────────────────────────
func handleSeasonCurrent(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	if r.Method != http.MethodGet {
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]string{"error": "GET required"})
		return
	}

	season, err := getActiveSeason()
	if err != nil {
		w.WriteHeader(http.StatusNotFound)
		json.NewEncoder(w).Encode(map[string]string{"error": "no active season"})
		return
	}
	json.NewEncoder(w).Encode(season)
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/season/start — admin only
// Body: { "season_id": "..." }
// Actions: soft-reset all pilot ratings, set season active
// ─────────────────────────────────────────────────────────────────────────────
func handleSeasonStart(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]string{"error": "POST required"})
		return
	}
	if err := requireAdmin(r); err != nil {
		writeAuthError(w, http.StatusUnauthorized, err.Error())
		return
	}

	var req struct {
		SeasonID string `json:"season_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "invalid JSON"})
		return
	}
	if req.SeasonID == "" {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "season_id required"})
		return
	}

	// 1. Fetch the target season
	season, err := getSeasonByID(req.SeasonID)
	if err != nil {
		w.WriteHeader(http.StatusNotFound)
		json.NewEncoder(w).Encode(map[string]string{"error": "season not found"})
		return
	}
	if season.Status != "upcoming" {
		w.WriteHeader(http.StatusConflict)
		json.NewEncoder(w).Encode(map[string]string{"error": "season must be in 'upcoming' status to start"})
		return
	}

	// 2. If another season is active, auto-complete it
	if active, _ := getActiveSeason(); active != nil {
		log.Printf("[Season] Auto-completing prior active season %s before starting %s", active.ID, req.SeasonID)
		if err := completeSeason(active.ID); err != nil {
			log.Printf("[Season] Failed to auto-complete prior season: %v", err)
		}
	}

	// 3. Soft-reset all ac_loadouts
	if err := resetAllRatings(); err != nil {
		log.Printf("[Season] Failed to reset ratings: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "failed to reset pilot ratings"})
		return
	}

	// 4. Activate the season
	now := time.Now().Format(time.RFC3339)
	if err := updateSeason(req.SeasonID, map[string]interface{}{
		"status":    "active",
		"starts_at": now,
		"ends_at":   nil,
	}); err != nil {
		log.Printf("[Season] Failed to activate season %s: %v", req.SeasonID, err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "failed to activate season"})
		return
	}

	backend.NotifyDiscordSeasonStarted(season.Name, season.Rules)

	log.Printf("[Season] Season %s started at %s", req.SeasonID, now)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"status":     "active",
		"season_id":  req.SeasonID,
		"started_at": now,
	})
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/season/end — admin only
// Body: { "season_id": "..." }
// Actions: compute standings, award titles, lock season
// ─────────────────────────────────────────────────────────────────────────────
func handleSeasonEnd(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]string{"error": "POST required"})
		return
	}
	if err := requireAdmin(r); err != nil {
		writeAuthError(w, http.StatusUnauthorized, err.Error())
		return
	}

	var req struct {
		SeasonID string `json:"season_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "invalid JSON"})
		return
	}
	if req.SeasonID == "" {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "season_id required"})
		return
	}

	season, err := getSeasonByID(req.SeasonID)
	if err != nil {
		w.WriteHeader(http.StatusNotFound)
		json.NewEncoder(w).Encode(map[string]string{"error": "season not found"})
		return
	}
	if season.Status != "active" {
		w.WriteHeader(http.StatusConflict)
		json.NewEncoder(w).Encode(map[string]string{"error": "season must be in 'active' status to end"})
		return
	}

	// 1. Compute standings
	standings, err := computeStandings()
	if err != nil {
		log.Printf("[Season] Failed to compute standings: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "failed to compute standings"})
		return
	}

	// 2. Award titles based on final ratings
	awarded, err := awardSeasonTitles(req.SeasonID, standings)
	if err != nil {
		log.Printf("[Season] Failed to award titles: %v", err)
	}

	// 3. Complete the season
	now := time.Now().Format(time.RFC3339)
	if err := completeSeason(req.SeasonID); err != nil {
		log.Printf("[Season] Failed to complete season %s: %v", req.SeasonID, err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "failed to complete season"})
		return
	}

	// Discord notification with top 5 standings
	var top []struct {
		ACName string
		Rating float64
	}
	for i, s := range standings {
		if i >= 5 {
			break
		}
		top = append(top, struct {
			ACName string
			Rating float64
		}{ACName: s.ACName, Rating: s.Rating})
	}
	backend.NotifyDiscordSeasonEnded(season.Name, top)

	log.Printf("[Season] Season %s ended at %s. Standings: %d pilots, titles awarded: %d", req.SeasonID, now, len(standings), awarded)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"status":          "completed",
		"season_id":       req.SeasonID,
		"ended_at":        now,
		"standings_count": len(standings),
		"titles_awarded":  awarded,
	})
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/season/standings — public
// Query: ?season_id=... (optional, defaults to active season)
// ─────────────────────────────────────────────────────────────────────────────
func handleSeasonStandings(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	if r.Method != http.MethodGet {
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]string{"error": "GET required"})
		return
	}

	seasonID := r.URL.Query().Get("season_id")
	if seasonID == "" {
		active, err := getActiveSeason()
		if err != nil || active == nil {
			w.WriteHeader(http.StatusNotFound)
			json.NewEncoder(w).Encode(map[string]string{"error": "no active season and no season_id provided"})
			return
		}
		seasonID = active.ID
	}

	// For now, standings are current ac_loadouts ratings.
	// Future: snapshot ratings at season end into a separate collection.
	standings, err := computeStandings()
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "failed to load standings"})
		return
	}

	json.NewEncoder(w).Encode(map[string]interface{}{
		"season_id": seasonID,
		"standings": standings,
	})
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

type seasonRecord struct {
	ID               string `json:"id"`
	Name             string `json:"name"`
	Status           string `json:"status"`
	StartsAt         string `json:"starts_at"`
	EndsAt           string `json:"ends_at"`
	Rules            string `json:"rules"`
	RewardPartID     int    `json:"reward_part_id"`
	RewardPartRegion string `json:"reward_part_region"`
}

func getActiveSeason() (*seasonRecord, error) {
	url := pbHost() + "/api/collections/season_info/records?filter=(status='active')&perPage=1"
	resp, err := pbHTTP.Get(url)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var result struct {
		Items []seasonRecord `json:"items"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}
	if len(result.Items) == 0 {
		return nil, fmt.Errorf("no active season")
	}
	return &result.Items[0], nil
}

func getSeasonByID(id string) (*seasonRecord, error) {
	url := pbHost() + "/api/collections/season_info/records/" + id
	resp, err := pbHTTP.Get(url)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusNotFound {
		return nil, fmt.Errorf("season not found")
	}

	var season seasonRecord
	if err := json.NewDecoder(resp.Body).Decode(&season); err != nil {
		return nil, err
	}
	return &season, nil
}

func updateSeason(id string, fields map[string]interface{}) error {
	body, _ := json.Marshal(fields)
	url := pbHost() + "/api/collections/season_info/records/" + id
	req, err := http.NewRequest("PATCH", url, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := pbHTTP.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		return fmt.Errorf("PB update returned %d", resp.StatusCode)
	}
	return nil
}

func completeSeason(id string) error {
	now := time.Now().Format(time.RFC3339)
	return updateSeason(id, map[string]interface{}{
		"status":  "completed",
		"ends_at": now,
	})
}

type standingEntry struct {
	LoadoutID string  `json:"loadout_id"`
	PilotID   string  `json:"pilot_id"`
	ACName    string  `json:"ac_name"`
	Rating    float64 `json:"rating"`
	Wins      int     `json:"wins"`
	Losses    int     `json:"losses"`
	Draws     int     `json:"draws"`
}

func computeStandings() ([]standingEntry, error) {
	url := pbHost() + "/api/collections/ac_loadouts/records?sort=-rating&perPage=500"
	resp, err := pbHTTP.Get(url)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var result struct {
		Items []struct {
			ID     string  `json:"id"`
			Pilot  string  `json:"pilot"`
			Name   string  `json:"name"`
			Rating float64 `json:"rating"`
			Wins   int     `json:"wins"`
			Losses int     `json:"losses"`
			Draws  int     `json:"draws"`
		} `json:"items"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}

	standings := make([]standingEntry, 0, len(result.Items))
	for _, item := range result.Items {
		standings = append(standings, standingEntry{
			LoadoutID: item.ID,
			PilotID:   item.Pilot,
			ACName:    item.Name,
			Rating:    item.Rating,
			Wins:      item.Wins,
			Losses:    item.Losses,
			Draws:     item.Draws,
		})
	}
	return standings, nil
}

func awardSeasonTitles(seasonID string, standings []standingEntry) (int, error) {
	awarded := 0
	now := time.Now().Format(time.RFC3339)

	for _, s := range standings {
		rank := ratingToRank(s.Rating)
		if rank == "" {
			continue // no title for this rating
		}

		label := fmt.Sprintf("Season %s — %s Rank", seasonID, rank)
		titleRec := map[string]interface{}{
			"pilot_id":    s.PilotID,
			"title_key":   fmt.Sprintf("season_%s_%s", seasonID, rank),
			"title_label": label,
			"title":       fmt.Sprintf("%s Rank Pilot", rank),
			"season":      seasonID,
			"awarded_at":  now,
			"rank":        rankToSchemaRank(rank),
			"region":      "US", // default; could be derived from loadout
		}

		body, _ := json.Marshal(titleRec)
		url := pbHost() + "/api/collections/season_titles/records"
		resp, err := pbHTTP.Post(url, "application/json", bytes.NewReader(body))
		if err != nil {
			log.Printf("[Season] Failed to award title to pilot %s: %v", s.PilotID, err)
			continue
		}
		resp.Body.Close()
		awarded++
	}

	return awarded, nil
}

// ratingToRank maps Glicko-2 rating to a display rank.
func ratingToRank(rating float64) string {
	switch {
	case rating >= 2200:
		return "S"
	case rating >= 2000:
		return "A"
	case rating >= 1800:
		return "B"
	case rating >= 1600:
		return "C"
	default:
		return "D"
	}
}

// rankToSchemaRank maps display rank to season_titles schema rank values.
func rankToSchemaRank(rank string) string {
	switch rank {
	case "S":
		return "diamond"
	case "A":
		return "platinum"
	case "B":
		return "gold"
	case "C":
		return "silver"
	case "D":
		return "bronze"
	default:
		return "bronze"
	}
}
