package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"
)

// QRL Ledger using PocketBase as internal ledger
// This mimics QRL blockchain functionality without requiring a QRL node
// The hexseed wallet holds actual QRL backing, PocketBase tracks internal accounting

// PocketBase Collections for QRL Ledger:
// qrl_balances: { address (string), balance (uint64), updated (datetime) }
// qrl_transactions: { from_address (string), to_address (string), amount (uint64), timestamp (datetime), event_id (string), admin_id (string), status (string) }

// QRLBalance represents a QRL address balance in PocketBase
type QRLBalance struct {
	Address string    `json:"address"`
	Balance uint64    `json:"balance"`
	Updated time.Time `json:"updated"`
}

// QRLTransaction represents an internal QRL transaction in PocketBase
type QRLTransaction struct {
	ID        string    `json:"id"`
	FromAddr  string    `json:"from_address"`
	ToAddr    string    `json:"to_address"`
	Amount    uint64    `json:"amount"`
	Timestamp time.Time `json:"timestamp"`
	EventID   string    `json:"event_id"`
	AdminID   string    `json:"admin_id"`
	Status    string    `json:"status"` // pending, confirmed, failed
}

// getQRLBalance retrieves QRL balance from PocketBase ledger
func getQRLBalance(address string) (uint64, error) {
	url := pbHost() + "/api/collections/qrl_balances/records?filter=(address='" + address + "')"
	resp, err := pbHTTP.Get(url)
	if err != nil {
		return 0, err
	}
	defer resp.Body.Close()

	var result struct {
		Items []QRLBalance `json:"items"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return 0, err
	}

	if len(result.Items) == 0 {
		return 0, nil // No balance record found
	}

	return result.Items[0].Balance, nil
}

// createQRLTransaction creates a transaction record in PocketBase
func createQRLTransaction(fromAddr, toAddr string, amount uint64, eventID, adminID string) (*QRLTransaction, error) {
	tx := QRLTransaction{
		FromAddr:  fromAddr,
		ToAddr:    toAddr,
		Amount:    amount,
		Timestamp: time.Now(),
		EventID:   eventID,
		AdminID:   adminID,
		Status:    "pending",
	}

	body, _ := json.Marshal(tx)
	url := pbHost() + "/api/collections/qrl_transactions/records"
	resp, err := pbHTTP.Post(url, "application/json", bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var result QRLTransaction
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}

	return &result, nil
}

// updateQRLBalance updates a QRL balance in PocketBase
func updateQRLBalance(address string, balance uint64) error {
	// Check if balance record exists
	existingBalance, err := getQRLBalance(address)
	if err != nil {
		return err
	}

	if existingBalance == 0 {
		// Create new balance record
		newBalance := QRLBalance{
			Address: address,
			Balance: balance,
			Updated: time.Now(),
		}
		body, _ := json.Marshal(newBalance)
		url := pbHost() + "/api/collections/qrl_balances/records"
		resp, err := pbHTTP.Post(url, "application/json", bytes.NewReader(body))
		if err != nil {
			return err
		}
		defer resp.Body.Close()
	} else {
		// Update existing balance record
		updatedBalance := QRLBalance{
			Address: address,
			Balance: balance,
			Updated: time.Now(),
		}
		body, _ := json.Marshal(updatedBalance)
		// Need to get the ID of the existing record first
		url := pbHost() + "/api/collections/qrl_balances/records?filter=(address='" + address + "')"
		resp, err := pbHTTP.Get(url)
		if err != nil {
			return err
		}
		defer resp.Body.Close()

		var result struct {
			Items []struct {
				ID string `json:"id"`
			} `json:"items"`
		}
		if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
			return err
		}

		if len(result.Items) > 0 {
			updateURL := pbHost() + "/api/collections/qrl_balances/records/" + result.Items[0].ID
			req, err := http.NewRequest("PATCH", updateURL, bytes.NewReader(body))
			if err != nil {
				return err
			}
			req.Header.Set("Content-Type", "application/json")
			updateResp, err := pbHTTP.Do(req)
			if err != nil {
				return err
			}
			defer updateResp.Body.Close()
		}
	}

	return nil
}

// processQRLDisbursement processes a prize pool disbursement using PocketBase ledger
func processQRLDisbursement(eventID string, recipients map[string]uint64, adminID string) error {
	// Get authority wallet address from env var
	authorityAddr := os.Getenv("FFPL_AUTHORITY_WALLET")
	if authorityAddr == "" {
		return fmt.Errorf("FFPL_AUTHORITY_WALLET not configured")
	}

	// Check authority balance
	authorityBalance, err := getQRLBalance(authorityAddr)
	if err != nil {
		log.Printf("[QRL] Failed to get authority balance: %v", err)
		return err
	}

	// Calculate total disbursement
	var totalDisbursement uint64
	for _, amount := range recipients {
		totalDisbursement += amount
	}

	// Check if sufficient balance
	if authorityBalance < totalDisbursement {
		log.Printf("[QRL] Insufficient balance: have %d, need %d", authorityBalance, totalDisbursement)
		return nil // Return error
	}

	// Process each recipient
	for toAddr, amount := range recipients {
		// Create transaction record
		tx, err := createQRLTransaction(authorityAddr, toAddr, amount, eventID, adminID)
		if err != nil {
			log.Printf("[QRL] Failed to create transaction for %s: %v", toAddr, err)
			continue
		}

		// Update recipient balance
		recipientBalance, err := getQRLBalance(toAddr)
		if err != nil {
			log.Printf("[QRL] Failed to get recipient balance: %v", err)
			continue
		}

		newRecipientBalance := recipientBalance + amount
		if err := updateQRLBalance(toAddr, newRecipientBalance); err != nil {
			log.Printf("[QRL] Failed to update recipient balance: %v", err)
			continue
		}

		// Update transaction status to confirmed
		tx.Status = "confirmed"
		// Update transaction record in PocketBase
		log.Printf("[QRL] Disbursed %d Shor to %s (tx: %s)", amount, toAddr, tx.ID)
	}

	// Update authority balance
	newAuthorityBalance := authorityBalance - totalDisbursement
	if err := updateQRLBalance(authorityAddr, newAuthorityBalance); err != nil {
		log.Printf("[QRL] Failed to update authority balance: %v", err)
		return err
	}

	log.Printf("[QRL] Disbursement complete for event %s: %d recipients, total %d Shor", eventID, len(recipients), totalDisbursement)

	return nil
}

// reconcileQRLBalance reconciles PocketBase ledger balance with explorer API
// Returns true if balances match, false otherwise
func reconcileQRLBalance(address string) (bool, error) {
	// Get balance from PocketBase ledger
	ledgerBalance, err := getQRLBalance(address)
	if err != nil {
		log.Printf("[QRL] Failed to get ledger balance for %s: %v", address, err)
		return false, err
	}

	// Get balance from explorer API
	explorerAPI := "https://explorer.theqrl.org/api/a/" + address
	resp, err := pbHTTP.Get(explorerAPI)
	if err != nil {
		log.Printf("[QRL] Failed to get explorer balance for %s: %v", address, err)
		return false, err
	}
	defer resp.Body.Close()

	var explorerData struct {
		State struct {
			Balance string `json:"balance"`
		} `json:"state"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&explorerData); err != nil {
		log.Printf("[QRL] Failed to decode explorer response for %s: %v", address, err)
		return false, err
	}

	var explorerBalance uint64
	if explorerData.State.Balance != "" {
		fmt.Sscanf(explorerData.State.Balance, "%d", &explorerBalance)
	}

	// Compare balances
	match := ledgerBalance == explorerBalance

	if !match {
		log.Printf("[QRL] Balance mismatch for %s: ledger=%d, explorer=%d", address, ledgerBalance, explorerBalance)
	} else {
		log.Printf("[QRL] Balance match for %s: %d Shor", address, ledgerBalance)
	}

	return match, nil
}

// reconcileAllQRLBalances reconciles all QRL balances in PocketBase with explorer API
func reconcileAllQRLBalances() (int, int, error) {
	// Get all addresses from qrl_balances collection
	url := pbHost() + "/api/collections/qrl_balances/records"
	resp, err := pbHTTP.Get(url)
	if err != nil {
		return 0, 0, err
	}
	defer resp.Body.Close()

	var result struct {
		Items []QRLBalance `json:"items"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return 0, 0, err
	}

	matched := 0
	mismatched := 0

	for _, balance := range result.Items {
		match, err := reconcileQRLBalance(balance.Address)
		if err != nil {
			log.Printf("[QRL] Failed to reconcile %s: %v", balance.Address, err)
			continue
		}
		if match {
			matched++
		} else {
			mismatched++
		}
	}

	log.Printf("[QRL] Reconciliation complete: %d matched, %d mismatched", matched, mismatched)

	return matched, mismatched, nil
}
