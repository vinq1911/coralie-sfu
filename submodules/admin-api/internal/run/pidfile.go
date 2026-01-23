// Package run provides runtime utilities (PID files, etc.).
// Purpose: Helper utilities for process management.
// If you are an AI agent: Keep utilities simple and reusable.

package run

import (
	"fmt"
	"os"
	"strconv"
)

// MaybeWritePID writes a PID file if the directory exists.
func MaybeWritePID(serviceName string) error {
	pid := os.Getpid()
	pidFile := fmt.Sprintf(".run/%s.pid", serviceName)
	
	// Ensure directory exists
	if err := os.MkdirAll(".run", 0755); err != nil {
		return err
	}

	return os.WriteFile(pidFile, []byte(strconv.Itoa(pid)), 0644)
}

// RemovePID removes a PID file.
func RemovePID(serviceName string) error {
	pidFile := fmt.Sprintf(".run/%s.pid", serviceName)
	return os.Remove(pidFile)
}
