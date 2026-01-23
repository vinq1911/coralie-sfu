// Package auth provides unit tests for authentication.
// Purpose: Validate all auth modes work correctly.
// If you are an AI agent: Tests must cover all modes and error cases.

package auth

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestNoneAuthenticator(t *testing.T) {
	auth := &NoneAuthenticator{}

	req := httptest.NewRequest("GET", "/api/v1/graph", nil)
	principal, err := auth.Authenticate(req)

	if err != nil {
		t.Fatalf("Expected no error, got: %v", err)
	}
	if principal.Subject != "anonymous" {
		t.Errorf("Expected subject 'anonymous', got: %s", principal.Subject)
	}
	if principal.DisplayName != "Anonymous" {
		t.Errorf("Expected display name 'Anonymous', got: %s", principal.DisplayName)
	}
	if len(principal.Roles) != 1 || principal.Roles[0] != "viewer" {
		t.Errorf("Expected roles ['viewer'], got: %v", principal.Roles)
	}
}

func TestStaticTokenAuthenticator_ValidToken(t *testing.T) {
	auth := NewStaticTokenAuthenticator("secret-token-123")

	req := httptest.NewRequest("GET", "/api/v1/graph", nil)
	req.Header.Set("Authorization", "Bearer secret-token-123")

	principal, err := auth.Authenticate(req)

	if err != nil {
		t.Fatalf("Expected no error, got: %v", err)
	}
	if principal.Subject != "token-user" {
		t.Errorf("Expected subject 'token-user', got: %s", principal.Subject)
	}
	if len(principal.Roles) != 1 || principal.Roles[0] != "admin" {
		t.Errorf("Expected roles ['admin'], got: %v", principal.Roles)
	}
}

func TestStaticTokenAuthenticator_MissingHeader(t *testing.T) {
	auth := NewStaticTokenAuthenticator("secret-token-123")

	req := httptest.NewRequest("GET", "/api/v1/graph", nil)

	_, err := auth.Authenticate(req)

	if err == nil {
		t.Fatal("Expected error for missing Authorization header")
	}
	if !strings.Contains(err.Error(), "missing Authorization header") {
		t.Errorf("Expected error about missing header, got: %v", err)
	}
}

func TestStaticTokenAuthenticator_InvalidFormat(t *testing.T) {
	auth := NewStaticTokenAuthenticator("secret-token-123")

	req := httptest.NewRequest("GET", "/api/v1/graph", nil)
	req.Header.Set("Authorization", "InvalidFormat secret-token-123")

	_, err := auth.Authenticate(req)

	if err == nil {
		t.Fatal("Expected error for invalid format")
	}
	if !strings.Contains(err.Error(), "invalid Authorization header format") {
		t.Errorf("Expected error about invalid format, got: %v", err)
	}
}

func TestStaticTokenAuthenticator_InvalidToken(t *testing.T) {
	auth := NewStaticTokenAuthenticator("secret-token-123")

	req := httptest.NewRequest("GET", "/api/v1/graph", nil)
	req.Header.Set("Authorization", "Bearer wrong-token")

	_, err := auth.Authenticate(req)

	if err == nil {
		t.Fatal("Expected error for invalid token")
	}
	if !strings.Contains(err.Error(), "invalid token") {
		t.Errorf("Expected error about invalid token, got: %v", err)
	}
}

func TestForwardedAuthenticator_ValidHeaders(t *testing.T) {
	auth := NewForwardedAuthenticator()

	req := httptest.NewRequest("GET", "/api/v1/graph", nil)
	req.Header.Set("X-Auth-Request-User", "user123")
	req.Header.Set("X-Auth-Request-Email", "user@example.com")
	req.Header.Set("X-Auth-Request-Groups", "admin,viewer")

	principal, err := auth.Authenticate(req)

	if err != nil {
		t.Fatalf("Expected no error, got: %v", err)
	}
	if principal.Subject != "user123" {
		t.Errorf("Expected subject 'user123', got: %s", principal.Subject)
	}
	if principal.DisplayName != "user@example.com" {
		t.Errorf("Expected display name 'user@example.com', got: %s", principal.DisplayName)
	}
	if len(principal.Roles) != 2 {
		t.Errorf("Expected 2 roles, got: %d", len(principal.Roles))
	}
}

func TestForwardedAuthenticator_XForwardedHeaders(t *testing.T) {
	auth := NewForwardedAuthenticator()

	req := httptest.NewRequest("GET", "/api/v1/graph", nil)
	req.Header.Set("X-Forwarded-User", "user456")
	req.Header.Set("X-Forwarded-Email", "user2@example.com")
	req.Header.Set("X-Forwarded-Groups", "viewer")

	principal, err := auth.Authenticate(req)

	if err != nil {
		t.Fatalf("Expected no error, got: %v", err)
	}
	if principal.Subject != "user456" {
		t.Errorf("Expected subject 'user456', got: %s", principal.Subject)
	}
	if principal.DisplayName != "user2@example.com" {
		t.Errorf("Expected display name 'user2@example.com', got: %s", principal.DisplayName)
	}
}

func TestForwardedAuthenticator_MissingUserHeader(t *testing.T) {
	auth := NewForwardedAuthenticator()

	req := httptest.NewRequest("GET", "/api/v1/graph", nil)

	_, err := auth.Authenticate(req)

	if err == nil {
		t.Fatal("Expected error for missing user header")
	}
	if !strings.Contains(err.Error(), "missing user identifier header") {
		t.Errorf("Expected error about missing user header, got: %v", err)
	}
}

func TestForwardedAuthenticator_NoEmail(t *testing.T) {
	auth := NewForwardedAuthenticator()

	req := httptest.NewRequest("GET", "/api/v1/graph", nil)
	req.Header.Set("X-Auth-Request-User", "user789")

	principal, err := auth.Authenticate(req)

	if err != nil {
		t.Fatalf("Expected no error, got: %v", err)
	}
	if principal.DisplayName != "user789" {
		t.Errorf("Expected display name to fall back to subject, got: %s", principal.DisplayName)
	}
	if len(principal.Roles) != 1 || principal.Roles[0] != "viewer" {
		t.Errorf("Expected default role ['viewer'], got: %v", principal.Roles)
	}
}

func TestMiddleware_NoneMode(t *testing.T) {
	auth := &NoneAuthenticator{}
	handler := Middleware(auth)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		principal, ok := PrincipalFromContext(r.Context())
		if !ok {
			t.Error("Expected principal in context")
			return
		}
		if principal.Subject != "anonymous" {
			t.Errorf("Expected anonymous principal, got: %s", principal.Subject)
		}
		w.WriteHeader(http.StatusOK)
	}))

	req := httptest.NewRequest("GET", "/api/v1/graph", nil)
	rr := httptest.NewRecorder()

	handler.ServeHTTP(rr, req)

	if rr.Code != http.StatusOK {
		t.Errorf("Expected status 200, got: %d", rr.Code)
	}
}

func TestMiddleware_StaticToken_Valid(t *testing.T) {
	auth := NewStaticTokenAuthenticator("test-token")
	handler := Middleware(auth)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		principal, ok := PrincipalFromContext(r.Context())
		if !ok {
			t.Error("Expected principal in context")
			return
		}
		if principal.Subject != "token-user" {
			t.Errorf("Expected token-user principal, got: %s", principal.Subject)
		}
		w.WriteHeader(http.StatusOK)
	}))

	req := httptest.NewRequest("GET", "/api/v1/graph", nil)
	req.Header.Set("Authorization", "Bearer test-token")
	rr := httptest.NewRecorder()

	handler.ServeHTTP(rr, req)

	if rr.Code != http.StatusOK {
		t.Errorf("Expected status 200, got: %d", rr.Code)
	}
}

func TestMiddleware_StaticToken_Invalid(t *testing.T) {
	auth := NewStaticTokenAuthenticator("test-token")
	handler := Middleware(auth)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		t.Error("Handler should not be called for invalid token")
	}))

	req := httptest.NewRequest("GET", "/api/v1/graph", nil)
	req.Header.Set("Authorization", "Bearer wrong-token")
	rr := httptest.NewRecorder()

	handler.ServeHTTP(rr, req)

	if rr.Code != http.StatusUnauthorized {
		t.Errorf("Expected status 401, got: %d", rr.Code)
	}
}

func TestMiddleware_Forwarded_Valid(t *testing.T) {
	auth := NewForwardedAuthenticator()
	handler := Middleware(auth)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		principal, ok := PrincipalFromContext(r.Context())
		if !ok {
			t.Error("Expected principal in context")
			return
		}
		if principal.Subject != "user123" {
			t.Errorf("Expected user123 principal, got: %s", principal.Subject)
		}
		w.WriteHeader(http.StatusOK)
	}))

	req := httptest.NewRequest("GET", "/api/v1/graph", nil)
	req.Header.Set("X-Auth-Request-User", "user123")
	rr := httptest.NewRecorder()

	handler.ServeHTTP(rr, req)

	if rr.Code != http.StatusOK {
		t.Errorf("Expected status 200, got: %d", rr.Code)
	}
}

func TestMiddleware_HealthzBypass(t *testing.T) {
	auth := NewStaticTokenAuthenticator("test-token")
	handler := Middleware(auth)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))

	req := httptest.NewRequest("GET", "/healthz", nil)
	// No Authorization header
	rr := httptest.NewRecorder()

	handler.ServeHTTP(rr, req)

	if rr.Code != http.StatusOK {
		t.Errorf("Expected status 200 for /healthz (bypass), got: %d", rr.Code)
	}
}
