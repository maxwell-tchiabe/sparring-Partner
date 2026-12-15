import NextAuth from 'next-auth'
import Keycloak from 'next-auth/providers/keycloak'
import type { JWT } from 'next-auth/jwt'

type RefreshedTokens = {
  access_token: string
  expires_in: number
  refresh_token?: string
}

function isRefreshedTokens(value: unknown): value is RefreshedTokens {
  if (typeof value !== 'object' || value === null) return false
  return (
    'access_token' in value &&
    typeof value.access_token === 'string' &&
    'expires_in' in value &&
    typeof value.expires_in === 'number' &&
    Number.isFinite(value.expires_in) &&
    value.expires_in > 0 &&
    (!('refresh_token' in value) || typeof value.refresh_token === 'string')
  )
}

function markRefreshFailed(token: JWT) {
  delete token.accessToken
  token.error = 'RefreshTokenError'
  return token
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Keycloak({
      clientId: process.env.AUTH_KEYCLOAK_ID,
      clientSecret: process.env.AUTH_KEYCLOAK_SECRET,
      issuer: process.env.AUTH_KEYCLOAK_ISSUER,
      client: { token_endpoint_auth_method: 'none' },
    }),
  ],
  session: { strategy: 'jwt' },
  callbacks: {
    async jwt({ token, account }) {
      if (account) {
        token.accessToken = account.access_token
        token.refreshToken = account.refresh_token
        token.expiresAt = account.expires_at
        token.sub = token.sub
        delete token.error
        return token
      }

      if (typeof token.expiresAt === 'number' && Date.now() < token.expiresAt * 1000 - 60_000) {
        return token
      }

      if (!token.refreshToken || !process.env.AUTH_KEYCLOAK_ISSUER) {
        return markRefreshFailed(token)
      }

      let refreshed: unknown
      try {
        const response = await fetch(`${process.env.AUTH_KEYCLOAK_ISSUER}/protocol/openid-connect/token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'refresh_token',
            client_id: process.env.AUTH_KEYCLOAK_ID ?? '',
            client_secret: process.env.AUTH_KEYCLOAK_SECRET ?? '',
            refresh_token: String(token.refreshToken),
          }),
        })
        if (!response.ok) return markRefreshFailed(token)
        refreshed = await response.json()
      } catch {
        return markRefreshFailed(token)
      }

      if (!isRefreshedTokens(refreshed)) return markRefreshFailed(token)
      token.accessToken = refreshed.access_token
      token.refreshToken = refreshed.refresh_token ?? token.refreshToken
      token.expiresAt = Math.floor(Date.now() / 1000) + refreshed.expires_in
      delete token.error
      return token
    },
    async session({ session, token }) {
      session.user = session.user ?? { name: null, email: null, image: null }
      session.user.id = typeof token.sub === 'string' ? token.sub : ''
      return {
        ...session,
        accessToken: token.error ? undefined : token.accessToken,
        error: token.error,
      }
    },
  },
})
