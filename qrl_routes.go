package main

import (
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"

	"github.com/AERProductions/ffpl/backend"
)

// QRL Explorer API endpoint - public API for QRL 1.0
func qrlExplorerAPI() string {
	if url := os.Getenv("QRL_EXPLORER_API"); url != "" {
		return url
	}
	return "https://explorer.theqrl.org/api/a/"
}

// QRL wallet hexseed for transactions (admin only)
func qrlHexseed() string {
	if seed := os.Getenv("QRL_HEXSEED"); seed != "" {
		return seed
	}
	// No default — hexseed must be set via QRL_HEXSEED env var
	return ""
}

// registerQRLRoutes registers QRL-related endpoints
func registerQRLRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/qrl/status", handleQRLStatus)
	mux.HandleFunc("/api/qrl/balance", handleQRLBalance)
	mux.HandleFunc("/api/prize-pool/disburse", handlePrizePoolDisburse)
	mux.HandleFunc("/api/discord/test", handleDiscordTest)
	mux.HandleFunc("/api/qrl/reconcile", handleQRLReconcile)
}

// GET /api/qrl/status — returns QRL configuration status (no auth required)
func handleQRLStatus(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	if r.Method != http.MethodGet {
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]string{"error": "GET required"})
		return
	}

	wallet := os.Getenv("FFPL_AUTHORITY_WALLET")
	hexseed := qrlHexseed()
	network := os.Getenv("QRL_NETWORK_MODE")
	if network == "" {
		network = "mainnet"
	}

	json.NewEncoder(w).Encode(map[string]interface{}{
		"configured":     wallet != "" && hexseed != "",
		"wallet_set":     wallet != "",
		"hexseed_set":    hexseed != "",
		"network_mode":   network,
		"explorer_api":   qrlExplorerAPI(),
		"wallet_address": wallet,
	})
}

// GET /api/qrl/balance — returns QRL balance for the authority wallet
// Requires Authority key (X-FFPL-Key or FFPL_AUTHORITY_KEY env var)
func handleQRLBalance(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	if r.Method != http.MethodGet {
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]string{"error": "GET required"})
		return
	}

	// Authority-only endpoint (admin key required)
	if err := requireAdmin(r); err != nil {
		writeAuthError(w, http.StatusUnauthorized, err.Error())
		return
	}

	// Get the authority wallet address from env var
	walletAddress := os.Getenv("FFPL_AUTHORITY_WALLET")
	if walletAddress == "" {
		w.WriteHeader(http.StatusServiceUnavailable)
		json.NewEncoder(w).Encode(map[string]string{"error": "FFPL_AUTHORITY_WALLET not configured"})
		return
	}

	// Call QRL Explorer API to get balance using public API
	// API endpoint: GET https://explorer.theqrl.org/api/a/{address}
	explorerAPI := qrlExplorerAPI()
	apiURL := fmt.Sprintf("%s%s", explorerAPI, walletAddress)

	log.Printf("[QRL] Querying balance from explorer: URL=%s, address=%s", apiURL, walletAddress)

	resp, err := http.Get(apiURL)
	if err != nil {
		log.Printf("[QRL] Failed to query balance from explorer: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": fmt.Sprintf("QRL explorer error: %v", err)})
		return
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	if resp.StatusCode != http.StatusOK {
		log.Printf("[QRL] Explorer returned %d: %s", resp.StatusCode, string(body))
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": fmt.Sprintf("QRL explorer error: %d - %s", resp.StatusCode, string(body))})
		return
	}

	log.Printf("[QRL] Explorer response: %s", string(body))

	// Parse the JSON response from explorer API
	var addressData struct {
		Balance string `json:"balance"`
		State   struct {
			Balance string `json:"balance"`
		} `json:"state"`
	}
	if err := json.Unmarshal(body, &addressData); err != nil {
		log.Printf("[QRL] Failed to decode explorer response: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Failed to decode explorer response"})
		return
	}

	// Get balance from either top-level or state.balance
	balanceStr := addressData.Balance
	if balanceStr == "" && addressData.State.Balance != "" {
		balanceStr = addressData.State.Balance
	}

	// Convert string balance to uint64
	var balance uint64
	if balanceStr != "" {
		fmt.Sscanf(balanceStr, "%d", &balance)
	}

	json.NewEncoder(w).Encode(map[string]interface{}{
		"address": walletAddress,
		"balance": balance,
	})
}

// POST /api/prize-pool/disburse — disburse rewards to claimed addresses
// Uses PocketBase internal ledger (no QRL node required)
// Requires Authority key
func handlePrizePoolDisburse(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]string{"error": "POST required"})
		return
	}

	// Authority-only endpoint (admin key required)
	if err := requireAdmin(r); err != nil {
		writeAuthError(w, http.StatusUnauthorized, err.Error())
		return
	}

	var req struct {
		EventID    string            `json:"event_id"`
		Recipients map[string]uint64 `json:"recipients"` // address -> amount in Shor
	}
	body, _ := io.ReadAll(io.LimitReader(r.Body, 4<<10))
	defer r.Body.Close()

	log.Printf("[QRL] Disbursement request body: %s", string(body))

	if err := json.Unmarshal(body, &req); err != nil {
		log.Printf("[QRL] Failed to parse disbursement request: %v", err)
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "invalid JSON"})
		return
	}

	if req.EventID == "" {
		log.Printf("[QRL] Missing event_id in request")
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "event_id required"})
		return
	}

	// PocketBase internal ledger disbursement
	// Get admin ID from request context
	adminID := r.Header.Get("X-FFPL-Admin-Key") // Simplified for now

	// Process disbursement using PocketBase ledger
	if err := processQRLDisbursement(req.EventID, req.Recipients, adminID); err != nil {
		log.Printf("[QRL] Disbursement failed: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Disbursement failed"})
		return
	}

	log.Printf("[QRL] PocketBase ledger disbursement for event %s to %d recipients", req.EventID, len(req.Recipients))

	json.NewEncoder(w).Encode(map[string]interface{}{
		"status":     "success",
		"event_id":   req.EventID,
		"recipients": len(req.Recipients),
	})
}

// GET /api/discord/test — sends a test Discord webhook notification
func handleDiscordTest(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	if r.Method != http.MethodGet {
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]string{"error": "GET required"})
		return
	}

	// Authority-only endpoint
	if err := requireAdmin(r); err != nil {
		writeAuthError(w, http.StatusUnauthorized, err.Error())
		return
	}

	backend.NotifyDiscordTest()
	json.NewEncoder(w).Encode(map[string]string{"status": "test notification sent"})
}

// GET /api/qrl/reconcile — reconciles PocketBase QRL ledger with explorer API
// Requires Authority key
func handleQRLReconcile(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	if r.Method != http.MethodGet {
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]string{"error": "GET required"})
		return
	}

	// Authority-only endpoint
	if err := requireAdmin(r); err != nil {
		writeAuthError(w, http.StatusUnauthorized, err.Error())
		return
	}

	log.Printf("[QRL] Starting balance reconciliation with explorer API")

	matched, mismatched, err := reconcileAllQRLBalances()
	if err != nil {
		log.Printf("[QRL] Reconciliation failed: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Reconciliation failed"})
		return
	}

	json.NewEncoder(w).Encode(map[string]interface{}{
		"status":     "success",
		"matched":    matched,
		"mismatched": mismatched,
	})
}
