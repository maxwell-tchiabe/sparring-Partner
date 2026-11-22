import NextAuth from 'next-auth'
import Keycloak from 'next-auth/providers/keycloak'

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
        return token
      }

      if (typeof token.expiresAt === 'number' && Date.now() < token.expiresAt * 1000 - 60_000) {
        return token
      }

      if (!token.refreshToken || !process.env.AUTH_KEYCLOAK_ISSUER) return token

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
      if (!response.ok) return token

      const refreshed = await response.json()
      token.accessToken = refreshed.access_token
      token.refreshToken = refreshed.refresh_token ?? token.refreshToken
      token.expiresAt = Math.floor(Date.now() / 1000) + refreshed.expires_in
      return token
    },
    async session({ session, token }) {
      session.user = session.user ?? { name: null, email: null, image: null }
      session.user.id = typeof token.sub === 'string' ? token.sub : ''
      return { ...session, accessToken: token.accessToken as string | undefined }
    },
  },
})
