package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
)

// Discord webhook URL - configurable via env var
func discordWebhookURL() string {
	if url := os.Getenv("DISCORD_WEBHOOK_URL"); url != "" {
		return url
	}
	return "https://discord.com/api/webhooks/1507178421547962388/GkgbCLUvPj4dyNARvLeA3kNdlgZIflezjHCNxn8I_jfMT0awtmq2eyQE9Zz6n2RQhZoL"
}

// Discord webhook payload structure
type discordEmbed struct {
	Title       string `json:"title"`
	Description string `json:"description,omitempty"`
	Color       int    `json:"color,omitempty"`
	URL         string `json:"url,omitempty"`
}

type discordWebhookPayload struct {
	Content string         `json:"content,omitempty"`
	Embeds  []discordEmbed `json:"embeds,omitempty"`
}

// sendDiscordWebhook sends a message to the Discord webhook
func sendDiscordWebhook(payload discordWebhookPayload) error {
	webhookURL := discordWebhookURL()
	if webhookURL == "" {
		return fmt.Errorf("DISCORD_WEBHOOK_URL not configured")
	}

	body, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("failed to marshal webhook payload: %w", err)
	}

	resp, err := http.Post(webhookURL, "application/json", bytes.NewBuffer(body))
	if err != nil {
		return fmt.Errorf("failed to send webhook: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 400 {
		return fmt.Errorf("discord webhook returned %d", resp.StatusCode)
	}

	return nil
}

// sendMatchNotification sends a Discord notification for match completion
func sendMatchNotification(matchID, winner, challenger, defender string) {
	embed := discordEmbed{
		Title:       "Match Completed",
		Description: fmt.Sprintf("**Winner:** %s\n**Match ID:** %s\n**Challenger:** %s\n**Defender:** %s", winner, matchID, challenger, defender),
		Color:       0x00ff00, // Green
	}

	payload := discordWebhookPayload{
		Embeds: []discordEmbed{embed},
	}

	if err := sendDiscordWebhook(payload); err != nil {
		log.Printf("[Discord] Failed to send match notification: %v", err)
	}
}

// sendEventNotification sends a Discord notification for event lifecycle changes
func sendEventNotification(eventID, eventName, status string) {
	color := 0x00ff00 // Green
	if status == "live" {
		color = 0xffff00 // Yellow
	} else if status == "completed" {
		color = 0x0000ff // Blue
	}

	embed := discordEmbed{
		Title:       fmt.Sprintf("Event %s", status),
		Description: fmt.Sprintf("**Event:** %s\n**Status:** %s", eventName, status),
		Color:       color,
	}

	payload := discordWebhookPayload{
		Embeds: []discordEmbed{embed},
	}

	if err := sendDiscordWebhook(payload); err != nil {
		log.Printf("[Discord] Failed to send event notification: %v", err)
	}
}

// sendTestNotification sends a test Discord webhook notification
func sendTestNotification() {
	embed := discordEmbed{
		Title:       "FFPL Discord Webhook Test",
		Description: "This is a test notification from the FFPL server. If you see this, the webhook integration is working!",
		Color:       0x00ff00, // Green
	}

	payload := discordWebhookPayload{
		Content: "🎉 FFPL Discord webhook integration test successful!",
		Embeds:  []discordEmbed{embed},
	}

	if err := sendDiscordWebhook(payload); err != nil {
		log.Printf("[Discord] Failed to send test notification: %v", err)
	} else {
		log.Printf("[Discord] Test notification sent successfully")
	}
}
