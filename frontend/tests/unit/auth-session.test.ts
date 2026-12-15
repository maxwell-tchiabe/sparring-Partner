/** @jest-environment node */

import { NextRequest } from 'next/server'
import { handlers } from '../../src/auth'
import { GET as getAuthSession, POST as postAuthSession } from '@/app/api/auth/[...nextauth]/route'
import { GET as proxyGet } from '@/app/api/proxy/[...path]/route'

jest.mock('../../src/auth', () => ({
  handlers: {
    GET: jest.fn(),
    POST: jest.fn(),
  },
}))

const mockGetHandler = jest.mocked(handlers.GET)
const mockPostHandler = jest.mocked(handlers.POST)

function makeSessionResponse(payload: unknown) {
  const headers = new Headers()
  headers.append('set-cookie', '__Secure-authjs.session-token.0=chunk-one; Path=/; HttpOnly')
  headers.append('set-cookie', '__Secure-authjs.session-token.1=chunk-two; Path=/; HttpOnly')
  return new Response(JSON.stringify(payload), { headers })
}

describe('Auth.js session token boundary', () => {
  afterEach(() => {
    jest.clearAllMocks()
    jest.restoreAllMocks()
  })

  it.each([
    ['GET', getAuthSession, mockGetHandler],
    ['POST', postAuthSession, mockPostHandler],
  ] as const)('%s session response hides the access token but preserves cookies', async (method, route, handler) => {
    handler.mockResolvedValue(
      makeSessionResponse({
        accessToken: 'server-only-token',
        user: { id: 'user-1' },
        expires: '2030-01-01T00:00:00.000Z',
      }),
    )

    const request = new NextRequest('https://app.example.test/api/auth/session', {
      method,
    })
    const response = await route(request)
    const session = await response.json()

    expect(session).toEqual({
      user: { id: 'user-1' },
      expires: '2030-01-01T00:00:00.000Z',
    })
    expect(JSON.stringify(session)).not.toContain('server-only-token')
    expect(response.headers.getSetCookie()).toEqual([
      '__Secure-authjs.session-token.0=chunk-one; Path=/; HttpOnly',
      '__Secure-authjs.session-token.1=chunk-two; Path=/; HttpOnly',
    ])
  })

  it('forwards a refreshed server-side token without forwarding browser cookies to the API', async () => {
    mockGetHandler.mockResolvedValue(
      makeSessionResponse({ accessToken: 'server-only-token' }),
    )
    const backendFetch = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('backend response'))
    const previousBackendUrl = process.env.BACKEND_URL
    process.env.BACKEND_URL = 'https://api.example.test'

    try {
      const request = new NextRequest('https://app.example.test/api/proxy/api/chat', {
        headers: { cookie: '__Secure-authjs.session-token=browser-cookie' },
      })
      const response = await proxyGet(request, {
        params: Promise.resolve({ path: ['api', 'chat'] }),
      })
      const [, init] = backendFetch.mock.calls[0]
      const forwardedHeaders = new Headers(init?.headers)

      expect(response.status).toBe(200)
      expect(await response.text()).toBe('backend response')
      expect(forwardedHeaders.get('authorization')).toBe('Bearer server-only-token')
      expect(forwardedHeaders.has('cookie')).toBe(false)
      expect(response.headers.getSetCookie()).toHaveLength(2)
    } finally {
      if (previousBackendUrl === undefined) {
        delete process.env.BACKEND_URL
      } else {
        process.env.BACKEND_URL = previousBackendUrl
      }
    }
  })

  it('rejects a failed session refresh without calling the backend', async () => {
    mockGetHandler.mockResolvedValue(
      makeSessionResponse({ error: 'RefreshTokenError' }),
    )
    const backendFetch = jest.spyOn(globalThis, 'fetch')

    const response = await proxyGet(
      new NextRequest('https://app.example.test/api/proxy/api/chat'),
      { params: Promise.resolve({ path: ['api', 'chat'] }) },
    )

    expect(response.status).toBe(401)
    expect(backendFetch).not.toHaveBeenCalled()
  })
})
