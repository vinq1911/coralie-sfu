// Package app provides application configuration.
// Purpose: Configuration loading from environment variables.
// If you are an AI agent: Add new configuration fields here. Keep validation simple.

package app

import (
	"os"
	"strconv"
	"strings"
)

// Config holds application configuration.
type Config struct {
	ServiceName       string
	HTTPAddr          string
	MockTraffic       bool
	RoomDirectoryAddr string
	WritePID          bool
	UseMockGraph      bool
	CORSOrigins       []string
	AuthMode          string // "none", "static_token", "forwarded"
	AuthToken         string // Token for static_token mode
}

// LoadConfig loads configuration from environment variables.
func LoadConfig(serviceName string) *Config {
	mockTraffic := false
	if v := os.Getenv("ADMIN_MOCK_TRAFFIC"); v != "" {
		if b, err := strconv.ParseBool(v); err == nil {
			mockTraffic = b
		}
	}

	// Parse CORS origins
	corsOriginsStr := getEnvWithDefault("CORS_ORIGINS", "http://localhost:*")
	var corsOrigins []string
	if corsOriginsStr != "" {
		origins := strings.Split(corsOriginsStr, ",")
		for _, origin := range origins {
			origin = strings.TrimSpace(origin)
			if origin != "" {
				corsOrigins = append(corsOrigins, origin)
			}
		}
	}

	useMockGraph := getEnvBool("ADMIN_USE_MOCK_GRAPH", false)

	// Auth mode: default to "none" for local dev
	authMode := getEnvWithDefault("ADMIN_AUTH_MODE", "none")
	authToken := getEnvWithDefault("ADMIN_AUTH_TOKEN", "")

	cfg := &Config{
		ServiceName:       serviceName,
		HTTPAddr:          getEnvWithDefault("HTTP_PORT", ":8090"),
		MockTraffic:       mockTraffic,
		RoomDirectoryAddr: getEnvWithDefault("ROOMDIRECTORY_ADDR", "localhost:9090"),
		WritePID:          getEnvBool("RUN_WRITE_PID", true),
		UseMockGraph:      useMockGraph,
		CORSOrigins:       corsOrigins,
		AuthMode:          authMode,
		AuthToken:         authToken,
	}

	// Ensure HTTPAddr starts with :
	if !strings.HasPrefix(cfg.HTTPAddr, ":") {
		cfg.HTTPAddr = ":" + cfg.HTTPAddr
	}

	return cfg
}

func getEnvWithDefault(key, defaultValue string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return defaultValue
}

func getEnvBool(key string, defaultValue bool) bool {
	v := os.Getenv(key)
	if v == "" {
		return defaultValue
	}
	b, err := strconv.ParseBool(v)
	if err != nil {
		return defaultValue
	}
	return b
}
