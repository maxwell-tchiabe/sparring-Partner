/** @jest-environment node */

import { getChatSessions } from '@/services/api'

describe('API authentication failures', () => {
  const assign = jest.fn()

  beforeEach(() => {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        location: {
          origin: 'http://localhost:3000',
          pathname: '/dashboard',
          assign,
        },
      },
    })
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ detail: 'Authentication required' }),
    } as Response)
  })

  afterEach(() => {
    jest.restoreAllMocks()
    Reflect.deleteProperty(globalThis, 'window')
  })

  it('redirects to login and reports the unauthorized request', async () => {
    await expect(getChatSessions()).rejects.toThrow('Authentication required')

    expect(assign).toHaveBeenCalledTimes(1)
    const loginUrl = assign.mock.calls[0][0] as URL
    expect(loginUrl.pathname).toBe('/login')
    expect(loginUrl.searchParams.get('redirectTo')).toBe('/dashboard')
  })
})
