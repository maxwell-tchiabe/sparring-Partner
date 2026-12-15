import { handlers } from '@/auth'
import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function hasAccessToken(value: unknown): value is { accessToken: string; error?: unknown } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'accessToken' in value &&
    typeof value.accessToken === 'string' &&
    value.accessToken.length > 0 &&
    !('error' in value && value.error)
  )
}

function copyAuthCookies(source: Response, target: NextResponse) {
  for (const cookie of source.headers.getSetCookie()) {
    target.headers.append('set-cookie', cookie)
  }
}

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const sessionRequest = new NextRequest(new URL('/api/auth/session', request.url), {
    headers: request.headers,
  })
  const sessionResponse = await handlers.GET(sessionRequest)
  const session: unknown = await sessionResponse.json()
  if (!sessionResponse.ok || !hasAccessToken(session)) {
    const unauthorized = NextResponse.json(
      { detail: 'Authentication required' },
      { status: 401 },
    )
    copyAuthCookies(sessionResponse, unauthorized)
    return unauthorized
  }

  const { path } = await context.params
  const backendUrl = process.env.BACKEND_URL || 'http://localhost:8080'
  const search = request.nextUrl.search
  const url = `${backendUrl}/${path.join('/')}${search}`
  const headers = new Headers(request.headers)
  headers.set('Authorization', `Bearer ${session.accessToken}`)
  headers.delete('cookie')
  headers.delete('host')

  const method = request.method
  const body = method === 'GET' || method === 'HEAD' ? undefined : await request.arrayBuffer()
  const response = await fetch(url, {
    method,
    headers,
    body,
    redirect: 'manual',
  })

  const proxied = new NextResponse(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  })
  copyAuthCookies(sessionResponse, proxied)
  return proxied
}

export { proxy as GET, proxy as POST, proxy as PATCH, proxy as PUT, proxy as DELETE }
