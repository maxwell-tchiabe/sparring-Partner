import { handlers } from '@/auth'
import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'

async function handleAuthRequest(
  request: NextRequest,
  handler: (request: NextRequest) => Promise<Response>,
) {
  const response = await handler(request)
  if (!request.nextUrl.pathname.endsWith('/session')) {
    return response
  }

  const session: unknown = await response.json()
  const publicSession =
    typeof session === 'object' && session !== null && !Array.isArray(session)
      ? Object.fromEntries(
          Object.entries(session).filter(([key]) => key !== 'accessToken'),
        )
      : session
  const headers = new Headers(response.headers)
  headers.delete('content-length')
  headers.delete('set-cookie')
  for (const cookie of response.headers.getSetCookie()) {
    headers.append('set-cookie', cookie)
  }
  return new NextResponse(JSON.stringify(publicSession), {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

export const GET = (request: NextRequest) => handleAuthRequest(request, handlers.GET)
export const POST = (request: NextRequest) => handleAuthRequest(request, handlers.POST)
