//go:build darwin

package backend

import (
	"fmt"
	"time"
)

// sendStartKey sends a keypress to the PPSSPP window.
// macOS does not support the PPSSPP headless automation pipeline.
func sendStartKey(pid int) error {
	return fmt.Errorf("sendStartKey: macOS is not supported for automated PPSSPP match execution")
}

// MonitorMatch is the legacy RAM-polling monitor.
// macOS does not support automated PPSSPP match execution.
func MonitorMatch(pid uint32) error {
	return fmt.Errorf("MonitorMatch: macOS is not supported for automated PPSSPP match execution")
}

// WaitForBattleEnd scans process memory for the battle-end signal.
// macOS does not support automated PPSSPP match execution.
func WaitForBattleEnd(pid uint32, timeout time.Duration) error {
	return fmt.Errorf("WaitForBattleEnd: macOS is not supported for automated PPSSPP match execution")
}
