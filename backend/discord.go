package backend

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"time"
)

// discordWebhookURL is read from FFPL_DISCORD_WEBHOOK env var.
// If empty, Discord notifications are silently skipped.
var discordWebhookURL = os.Getenv("FFPL_DISCORD_WEBHOOK")

// setWebhookURL overrides the env var (useful for testing).
func setWebhookURL(url string) { discordWebhookURL = url }

func postDiscord(payload map[string]interface{}) {
	if discordWebhookURL == "" {
		return
	}
	body, _ := json.Marshal(payload)
	resp, err := http.Post(discordWebhookURL, "application/json", bytes.NewBuffer(body))
	if err != nil {
		log.Printf("[Discord] webhook post failed: %v", err)
		return
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 400 {
		log.Printf("[Discord] webhook returned HTTP %d", resp.StatusCode)
	}
}

// ─────────────────────────────────────────────────────────────────────────────
// Match notifications
// ─────────────────────────────────────────────────────────────────────────────

// NotifyDiscordMatchResult sends a Discord embed announcing a match result.
func NotifyDiscordMatchResult(pbBase, matchID, challengerID, defenderID, winnerID string) {
	challName := fetchLoadoutName(pbBase, challengerID)
	defName := fetchLoadoutName(pbBase, defenderID)

	var result string
	var color int
	switch winnerID {
	case challengerID:
		result = fmt.Sprintf("**%s** wins", challName)
		color = 0x00FF00
	case defenderID:
		result = fmt.Sprintf("**%s** wins", defName)
		color = 0x00FF00
	default:
		result = "Draw / Inconclusive"
		color = 0xFFA500
	}

	go postDiscord(map[string]interface{}{
		"embeds": []map[string]interface{}{
			{
				"title":       "FFPL Match Result",
				"description": fmt.Sprintf("Match **%s** has concluded.", matchID),
				"color":       color,
				"fields": []map[string]interface{}{
					{"name": "Challenger", "value": challName, "inline": true},
					{"name": "Defender", "value": defName, "inline": true},
					{"name": "Result", "value": result, "inline": false},
				},
				"timestamp": time.Now().Format(time.RFC3339),
			},
		},
	})
}

// NotifyDiscordChallenge sends a notification when a challenge is issued or accepted.
func NotifyDiscordChallenge(pbBase, challengeID, challengerID, defenderID, action string) {
	challName := fetchLoadoutName(pbBase, challengerID)
	defName := fetchLoadoutName(pbBase, defenderID)

	var title, color string
	switch action {
	case "issued":
		title = "New Challenge Issued"
		color = "#3498db"
	case "accepted":
		title = "Challenge Accepted"
		color = "#2ecc71"
	case "cancelled":
		title = "Challenge Cancelled"
		color = "#e74c3c"
	default:
		title = "Challenge Update"
		color = "#95a5a6"
	}

	go postDiscord(map[string]interface{}{
		"embeds": []map[string]interface{}{
			{
				"title":       title,
				"description": fmt.Sprintf("**%s** vs **%s**", challName, defName),
				"color":       hexColor(color),
				"fields": []map[string]interface{}{
					{"name": "Challenge ID", "value": challengeID, "inline": false},
				},
				"timestamp": time.Now().Format(time.RFC3339),
			},
		},
	})
}

// ─────────────────────────────────────────────────────────────────────────────
// Season notifications
// ─────────────────────────────────────────────────────────────────────────────

// NotifyDiscordSeasonStarted announces a new season.
func NotifyDiscordSeasonStarted(seasonName, rules string) {
	desc := fmt.Sprintf("Season **%s** is now active!", seasonName)
	if rules != "" {
		desc += fmt.Sprintf("\n\nRules: %s", rules)
	}

	go postDiscord(map[string]interface{}{
		"content": "🏁 A new FFPL season has begun!",
		"embeds": []map[string]interface{}{
			{
				"title":       "Season Started",
				"description": desc,
				"color":       0x00FF00,
				"timestamp":   time.Now().Format(time.RFC3339),
			},
		},
	})
}

// NotifyDiscordSeasonEnded announces season completion with top standings.
func NotifyDiscordSeasonEnded(seasonName string, top []struct {
	ACName string
	Rating float64
}) {
	var standings string
	for i, s := range top {
		if i >= 5 {
			break
		}
		standings += fmt.Sprintf("%d. **%s** — %.0f\n", i+1, s.ACName, s.Rating)
	}

	go postDiscord(map[string]interface{}{
		"content": fmt.Sprintf("🏆 Season **%s** has concluded!", seasonName),
		"embeds": []map[string]interface{}{
			{
				"title":       "Final Standings",
				"description": standings,
				"color":       0xFFD700,
				"timestamp":   time.Now().Format(time.RFC3339),
			},
		},
	})
}

// ─────────────────────────────────────────────────────────────────────────────
// Anti-pad / integrity notifications
// ─────────────────────────────────────────────────────────────────────────────

// NotifyDiscordAntiPadFlag alerts commissioners of a detected integrity violation.
func NotifyDiscordAntiPadFlag(matchID, flagType, reason string) {
	go postDiscord(map[string]interface{}{
		"content": "🚨 Anti-Pad flag detected — commissioner review required.",
		"embeds": []map[string]interface{}{
			{
				"title":       "Integrity Alert",
				"description": fmt.Sprintf("Match **%s** triggered a `%s` flag.", matchID, flagType),
				"color":       0xFF0000,
				"fields": []map[string]interface{}{
					{"name": "Reason", "value": reason, "inline": false},
				},
				"timestamp": time.Now().Format(time.RFC3339),
			},
		},
	})
}

// ─────────────────────────────────────────────────────────────────────────────
// Test / generic
// ─────────────────────────────────────────────────────────────────────────────

// NotifyDiscordTest sends a test webhook to verify connectivity.
func NotifyDiscordTest() {
	go postDiscord(map[string]interface{}{
		"content": "🎉 FFPL Discord webhook integration test successful!",
		"embeds": []map[string]interface{}{
			{
				"title":       "FFPL Webhook Test",
				"description": "If you can see this message, the webhook is configured correctly.",
				"color":       0x00FF00,
			},
		},
	})
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

type discordLoadout struct {
	ID     string `json:"id"`
	ACName string `json:"ac_name"`
	Region string `json:"region"`
}

func fetchLoadoutName(pbBase, recordID string) string {
	if pbBase == "" || recordID == "" {
		return recordID
	}
	url := pbBase + "/api/collections/ac_loadouts/records/" + recordID
	resp, err := http.Get(url)
	if err != nil {
		return recordID
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)
	var rec discordLoadout
	if json.Unmarshal(body, &rec) != nil || rec.ACName == "" {
		return recordID
	}
	return rec.ACName
}

func hexColor(s string) int {
	var c int
	fmt.Sscanf(s, "#%x", &c)
	return c
}
