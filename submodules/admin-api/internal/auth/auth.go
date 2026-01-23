// Package auth provides pluggable authentication for admin API.
// Purpose: Supports multiple auth modes (none, static_token, forwarded) with minimal dev friction.
// If you are an AI agent: Keep auth modes easily replaceable. Never store secrets in UI beyond a token.
//   Principal is set in request context for handlers to access.

package auth

import (
	"context"
	"errors"
	"net/http"
	"strings"
)

// Principal represents an authenticated user.
type Principal struct {
	Subject     string   // Unique identifier (user ID, email, etc.)
	DisplayName string   // Human-readable name
	Roles       []string // User roles (e.g., "admin", "viewer")
}

// Authenticator authenticates HTTP requests and returns a Principal.
type Authenticator interface {
	Authenticate(r *http.Request) (*Principal, error)
}

// contextKey is a private type for context keys.
type contextKey string

const principalKey contextKey = "principal"

// PrincipalFromContext extracts the Principal from request context.
func PrincipalFromContext(ctx context.Context) (*Principal, bool) {
	p, ok := ctx.Value(principalKey).(*Principal)
	return p, ok
}

// WithPrincipal adds Principal to context.
func WithPrincipal(ctx context.Context, p *Principal) context.Context {
	return context.WithValue(ctx, principalKey, p)
}

// NoneAuthenticator allows all requests (no authentication).
type NoneAuthenticator struct{}

// Authenticate always returns a default principal.
func (a *NoneAuthenticator) Authenticate(r *http.Request) (*Principal, error) {
	return &Principal{
		Subject:     "anonymous",
		DisplayName: "Anonymous",
		Roles:       []string{"viewer"},
	}, nil
}

// StaticTokenAuthenticator authenticates using a static bearer token.
type StaticTokenAuthenticator struct {
	token string
}

// NewStaticTokenAuthenticator creates a new static token authenticator.
func NewStaticTokenAuthenticator(token string) *StaticTokenAuthenticator {
	return &StaticTokenAuthenticator{token: token}
}

// Authenticate validates the Authorization header.
func (a *StaticTokenAuthenticator) Authenticate(r *http.Request) (*Principal, error) {
	authHeader := r.Header.Get("Authorization")
	if authHeader == "" {
		return nil, errors.New("missing Authorization header")
	}

	// Parse "Bearer <token>"
	parts := strings.SplitN(authHeader, " ", 2)
	if len(parts) != 2 || parts[0] != "Bearer" {
		return nil, errors.New("invalid Authorization header format")
	}

	token := strings.TrimSpace(parts[1])
	if token != a.token {
		return nil, errors.New("invalid token")
	}

	return &Principal{
		Subject:     "token-user",
		DisplayName: "Token Authenticated User",
		Roles:       []string{"admin"},
	}, nil
}

// ForwardedAuthenticator authenticates using forwarded headers (from reverse proxy).
type ForwardedAuthenticator struct{}

// NewForwardedAuthenticator creates a new forwarded authenticator.
func NewForwardedAuthenticator() *ForwardedAuthenticator {
	return &ForwardedAuthenticator{}
}

// Authenticate reads forwarded headers.
// Expected headers:
//   - X-Forwarded-User (or X-Auth-Request-User): user identifier
//   - X-Forwarded-Email (or X-Auth-Request-Email): user email
//   - X-Forwarded-Groups (or X-Auth-Request-Groups): comma-separated groups/roles
func (a *ForwardedAuthenticator) Authenticate(r *http.Request) (*Principal, error) {
	// Try X-Auth-Request-* first (common in OAuth2 proxy), then X-Forwarded-*
	subject := r.Header.Get("X-Auth-Request-User")
	if subject == "" {
		subject = r.Header.Get("X-Forwarded-User")
	}
	if subject == "" {
		return nil, errors.New("missing user identifier header (X-Auth-Request-User or X-Forwarded-User)")
	}

	email := r.Header.Get("X-Auth-Request-Email")
	if email == "" {
		email = r.Header.Get("X-Forwarded-Email")
	}

	displayName := email
	if displayName == "" {
		displayName = subject
	}

	// Parse roles/groups
	groupsHeader := r.Header.Get("X-Auth-Request-Groups")
	if groupsHeader == "" {
		groupsHeader = r.Header.Get("X-Forwarded-Groups")
	}

	var roles []string
	if groupsHeader != "" {
		groups := strings.Split(groupsHeader, ",")
		for _, g := range groups {
			g = strings.TrimSpace(g)
			if g != "" {
				roles = append(roles, g)
			}
		}
	}
	if len(roles) == 0 {
		roles = []string{"viewer"} // Default role
	}

	return &Principal{
		Subject:     subject,
		DisplayName: displayName,
		Roles:       roles,
	}, nil
}

// Middleware wraps an HTTP handler with authentication.
func Middleware(authenticator Authenticator) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			// Skip auth for healthz endpoint
			if r.URL.Path == "/healthz" {
				next.ServeHTTP(w, r)
				return
			}

			principal, err := authenticator.Authenticate(r)
			if err != nil {
				http.Error(w, "Unauthorized: "+err.Error(), http.StatusUnauthorized)
				return
			}

			// Add principal to context
			ctx := WithPrincipal(r.Context(), principal)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}
