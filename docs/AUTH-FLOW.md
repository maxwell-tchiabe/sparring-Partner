# Authentication Flow

This application uses Keycloak for identity, Auth.js for browser session management,
Next.js as a Backend-for-Frontend (BFF), and FastAPI for API authentication.

```mermaid
sequenceDiagram
    actor User
    participant Browser as Browser UI
    participant Next as Next.js / Auth.js
    participant KC as Keycloak
    participant Proxy as /api/proxy
    participant API as FastAPI

    User->>Browser: Open login page
    Browser->>Next: Click Continue with Keycloak
    Next->>KC: Redirect to authorization endpoint
    KC->>User: Show login or registration screen
    User->>KC: Enter credentials or account action
    KC->>Next: Redirect to /api/auth/callback/keycloak

    Next->>KC: Exchange authorization code for tokens
    KC-->>Next: Access token, refresh token, expiration
    Next->>Next: Store tokens in encrypted HttpOnly JWT session cookie

    Next-->>Browser: Authenticated session without public access token

    Browser->>Browser: User opens protected route or calls API
    Browser->>Next: Request protected route or /api/proxy/*
    Next->>Next: Check Auth.js session and refresh state

    alt No valid session or RefreshTokenError
        Next-->>Browser: Redirect to /login?redirectTo=...
    else Valid session
        Next->>Next: Refresh access token if less than 60 seconds remain
        Next->>Proxy: Internal /api/auth/session request
        Proxy->>Proxy: Read server-side access token
        Proxy->>API: Forward request with Authorization: Bearer token
        API->>API: AuthMiddleware checks public path and Bearer header
        API->>KC: Fetch and cache JWKS signing keys
        KC-->>API: RSA public keys
        API->>API: Verify RS256 signature, issuer, audience, and claims
        API->>API: Set request.state.user_id from JWT sub

        alt Public endpoint
            API-->>Proxy: Process without authentication
        else Valid token
            API-->>Proxy: Authenticated API response
            Proxy-->>Next: Copy refreshed session cookies
            Next-->>Browser: API response
        else Missing or invalid token
            API-->>Proxy: 401 authentication response
            Proxy-->>Browser: 401 response
            Browser->>Browser: Redirect to login and preserve current path
        end
    end
```

## Step-by-step flow

1. **The user opens the login page.**
   The login form calls Auth.js `signIn("keycloak")`.

2. **Next.js redirects to Keycloak.**
   The request is sent to the configured Keycloak OIDC authorization endpoint.
   Account creation, password reset, and Google login pass additional Keycloak actions or
   identity-provider hints.

3. **Keycloak authenticates the user.**
   Keycloak asks for credentials or executes the requested account action.

4. **Keycloak redirects back to the Next.js callback.**
   The callback is handled by `/api/auth/[...nextauth]`.

5. **Auth.js exchanges the authorization code.**
   Auth.js receives the access token, refresh token, and token expiration.

6. **The tokens are stored server-side.**
   Auth.js uses a JWT session and stores the tokens in an encrypted, HttpOnly session cookie.
   Browser JavaScript does not receive the access token.

7. **The route gate checks protected pages.**
   Next.js treats public routes such as `/login`, `/privacy`, and `/reset-password`
   differently from protected application routes.

8. **A protected API request is sent through the BFF.**
   The frontend calls `/api/proxy/<backend-path>` instead of contacting FastAPI directly.

9. **The proxy retrieves the server-side session.**
   The proxy calls `/api/auth/session` internally and confirms that an access token exists.
   If no valid session exists, it returns `401`.

10. **The access token is refreshed when necessary.**
    If fewer than 60 seconds remain, Auth.js calls the Keycloak refresh-token endpoint.
    A missing or failed refresh marks the session with `RefreshTokenError`.

11. **The proxy forwards the access token.**
    Next.js adds `Authorization: Bearer <access-token>` to the FastAPI request and removes
    the browser cookie headers.

12. **FastAPI checks the public-path allowlist.**
    `OPTIONS` and public paths such as `/api/health` bypass JWT validation.
    Protected paths require a valid Bearer token.

13. **FastAPI verifies the JWT signature and claims.**
    `verify_token()` downloads or caches the Keycloak JWKS keys and verifies:

    - the `RS256` signature
    - the configured issuer
    - audience `sparring-api`
    - standard JWT expiration and claims

14. **FastAPI establishes the user identity.**
    The JWT `sub` claim becomes the authenticated `user_id`.
    The middleware stores it in `request.state.user_id`.

15. **The API processes the request.**
    Route and session checks use the authenticated identity from `request.state.user_id`.

16. **Expired or invalid sessions are handled.**
    A missing Bearer token or invalid JWT returns `401`.
    Browser API helpers redirect to the login page and preserve the current path.
    Refresh failures sign the user out.

17. **Inactivity can sign the user out.**
    The frontend resets a 10-minute inactivity timer on pointer, keyboard, touch, wheel,
    and scroll activity. After inactivity, Auth.js calls `signOut`.
