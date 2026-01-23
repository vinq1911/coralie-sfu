# Admin API Authentication

**Purpose**: Documents authentication modes for the admin API and explains why UI never stores secrets beyond a token.

**Scope**: Authentication architecture, modes, security considerations, and UI integration guidelines.

**If you are an AI agent**: Never implement authentication that stores secrets in the UI. Tokens are acceptable if stored in memory only. Always use the pluggable auth system; do not bypass it.

## Overview

The admin API supports multiple authentication modes to balance security and development friction:

1. **`none`**: No authentication (default for local dev)
2. **`static_token`**: Bearer token authentication
3. **`forwarded`**: Trust forwarded headers from reverse proxy

All modes are easily replaceable and do not require code changes to switch between them.

## Authentication Modes

### Mode: `none`

**Use case**: Local development, testing

**Configuration**:
```bash
export ADMIN_AUTH_MODE=none
# Or omit (none is default)
```

**Behavior**:
- No authentication required
- All requests are allowed
- Principal is set to `anonymous` with role `viewer`

**Security**: ⚠️ **Never use in production**. This mode allows unrestricted access.

### Mode: `static_token`

**Use case**: Simple token-based authentication for small deployments or staging

**Configuration**:
```bash
export ADMIN_AUTH_MODE=static_token
export ADMIN_AUTH_TOKEN=your-secret-token-here
```

**Behavior**:
- Requires `Authorization: Bearer <token>` header
- Token must match `ADMIN_AUTH_TOKEN` environment variable
- Principal is set to `token-user` with role `admin`

**Usage**:
```bash
curl -H "Authorization: Bearer your-secret-token-here" \
  http://localhost:8090/api/v1/graph
```

**Security considerations**:
- Token is a shared secret (all users with token have admin access)
- Rotate token regularly
- Use HTTPS in production
- Consider `forwarded` mode for better security

### Mode: `forwarded`

**Use case**: Production deployments behind a reverse proxy with authentication

**Configuration**:
```bash
export ADMIN_AUTH_MODE=forwarded
```

**Behavior**:
- Trusts headers from reverse proxy (OAuth2 proxy, nginx auth, etc.)
- Reads user identity from forwarded headers
- Extracts roles from groups header

**Expected headers** (tried in order):

1. **User identifier**:
   - `X-Auth-Request-User` (preferred, common in OAuth2 proxy)
   - `X-Forwarded-User` (fallback)

2. **Email** (optional):
   - `X-Auth-Request-Email` (preferred)
   - `X-Forwarded-Email` (fallback)
   - Falls back to user identifier if missing

3. **Roles/Groups** (optional):
   - `X-Auth-Request-Groups` (preferred)
   - `X-Forwarded-Groups` (fallback)
   - Defaults to `["viewer"]` if missing

**Example nginx configuration**:
```nginx
location /api/ {
    # Authenticate via nginx auth module
    auth_request /auth;
    
    proxy_pass http://admin-api:8090;
    proxy_set_header X-Auth-Request-User $remote_user;
    proxy_set_header X-Auth-Request-Email $remote_user_email;
    proxy_set_header X-Auth-Request-Groups "admin,viewer";
}
```

**Example OAuth2 proxy configuration**:
```yaml
# oauth2-proxy config
pass_host_header: true
set_xauthrequest: true
set_authorization_header: false  # Don't forward Authorization to backend
```

**Security considerations**:
- ⚠️ **Only use behind a trusted reverse proxy**
- Ensure proxy validates authentication before forwarding
- Use HTTPS to prevent header spoofing
- Consider network-level isolation (admin API not directly exposed)

## Principal Structure

All authentication modes return a `Principal` object:

```go
type Principal struct {
    Subject     string   // Unique identifier (user ID, email, etc.)
    DisplayName string   // Human-readable name
    Roles       []string // User roles (e.g., "admin", "viewer")
}
```

**Access in handlers**:
```go
import "github.com/coralie-sfu/coralie-sfu-admin-api/internal/auth"

func handler(w http.ResponseWriter, r *http.Request) {
    principal, ok := auth.PrincipalFromContext(r.Context())
    if !ok {
        // No principal (should not happen if middleware is used)
        return
    }
    
    // Use principal.Subject, principal.DisplayName, principal.Roles
}
```

## UI Integration Guidelines

### Critical Rule: Never Store Secrets in UI

**Why**: Browser storage (localStorage, cookies, sessionStorage) is accessible to JavaScript and can be compromised by XSS attacks.

**What is acceptable**:
- ✅ **Token in memory only**: Store bearer token in React state or component memory
- ✅ **Token from environment variable**: Read token from build-time env (e.g., `VITE_ADMIN_AUTH_TOKEN`)
- ✅ **Token from user input**: Prompt user for token on startup (not persisted)

**What is NOT acceptable**:
- ❌ **Token in localStorage**: Vulnerable to XSS
- ❌ **Token in cookies**: Vulnerable to XSS (unless HttpOnly, but then JS can't read it)
- ❌ **Secrets in code**: Never commit secrets to version control

### Implementation Example

```typescript
// ✅ GOOD: Token in memory only
const [authToken, setAuthToken] = useState<string | null>(null);

useEffect(() => {
  // Read from env at build time (safe)
  const token = import.meta.env.VITE_ADMIN_AUTH_TOKEN;
  if (token) {
    setAuthToken(token);
  } else {
    // Prompt user (not persisted)
    const userToken = prompt("Enter admin API token:");
    if (userToken) {
      setAuthToken(userToken);
    }
  }
}, []);

// Use token in requests
fetch('/api/v1/graph', {
  headers: {
    'Authorization': `Bearer ${authToken}`
  }
});
```

```typescript
// ❌ BAD: Token in localStorage
localStorage.setItem('auth_token', token);  // Vulnerable to XSS
```

### Token Lifecycle

1. **Acquisition**: Token obtained from:
   - Environment variable (build-time)
   - User input (runtime, not persisted)
   - OAuth2 flow (if using OAuth2 proxy, token handled by proxy)

2. **Storage**: Token stored in:
   - React state (memory only)
   - Component state (memory only)
   - **Never** in localStorage, cookies, or sessionStorage

3. **Usage**: Token sent in `Authorization: Bearer <token>` header

4. **Expiry**: If token expires:
   - UI should prompt for new token
   - Or redirect to auth provider (if using OAuth2 proxy)

## Security Best Practices

### Production Deployment

1. **Use `forwarded` mode**:
   - Deploy behind a reverse proxy with authentication
   - Proxy validates auth before forwarding requests
   - Admin API trusts proxy headers

2. **Network isolation**:
   - Admin API should not be directly exposed to internet
   - Use VPN or private network for admin access
   - Consider IP allowlisting

3. **HTTPS only**:
   - Always use HTTPS in production
   - Prevents token interception
   - Prevents header spoofing (for `forwarded` mode)

4. **Token rotation**:
   - Rotate `ADMIN_AUTH_TOKEN` regularly (if using `static_token`)
   - Use short-lived tokens when possible

5. **Audit logging**:
   - Log all admin API access
   - Include principal information in logs
   - Monitor for unauthorized access attempts

### Development

1. **Use `none` mode** for local dev (low friction)
2. **Use `static_token` mode** for staging/testing
3. **Never commit tokens** to version control
4. **Use environment variables** for tokens

## Troubleshooting

### 401 Unauthorized

**Symptoms**: Requests return 401 status

**Causes**:
- Missing `Authorization` header (for `static_token` mode)
- Invalid token (for `static_token` mode)
- Missing forwarded headers (for `forwarded` mode)

**Solutions**:
- Verify `ADMIN_AUTH_MODE` matches your setup
- Check token matches `ADMIN_AUTH_TOKEN` (for `static_token`)
- Verify reverse proxy forwards headers (for `forwarded`)

### Principal Not in Context

**Symptoms**: `PrincipalFromContext` returns `false`

**Causes**:
- Handler called without auth middleware
- Middleware not applied correctly

**Solutions**:
- Ensure middleware wraps all handlers
- Check `/healthz` endpoint bypasses auth (by design)

## Related Documentation

- **[Admin API README](../../submodules/admin-api/README.md)** - Service documentation
- **[Control Plane README](./README.md)** - Control plane architecture
