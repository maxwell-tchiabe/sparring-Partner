import { act, fireEvent, render, screen } from '@testing-library/react'
import { signOut, useSession } from 'next-auth/react'
import type { Session } from 'next-auth'
import { AuthProvider } from '@/contexts/AuthContext'

jest.mock('next-auth/react', () => ({
  signIn: jest.fn(),
  signOut: jest.fn(),
  useSession: jest.fn(),
}))

const mockUseSession = jest.mocked(useSession)
const mockSignOut = jest.mocked(signOut)

function authenticatedSession(error?: 'RefreshTokenError') {
  const session: Session = {
    expires: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    accessToken: 'test-access-token',
    error,
    user: {
      id: 'test-user',
      name: 'Test User',
      email: 'test@example.com',
      image: null,
    },
  }

  return {
    data: session,
    status: 'authenticated',
    update: jest.fn(),
  } as ReturnType<typeof useSession>
}

describe('AuthProvider session behavior', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    mockUseSession.mockReturnValue(authenticatedSession())
  })

  afterEach(() => {
    jest.clearAllTimers()
    jest.useRealTimers()
  })

  it('signs out after ten minutes without activity', () => {
    render(
      <AuthProvider>
        <p>Authenticated content</p>
      </AuthProvider>,
    )

    expect(screen.getByText('Authenticated content')).toBeInTheDocument()

    act(() => {
      jest.advanceTimersByTime(10 * 60 * 1000)
    })

    expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: '/login' })
  })

  it('resets the idle timeout when the user interacts', () => {
    render(
      <AuthProvider>
        <p>Authenticated content</p>
      </AuthProvider>,
    )

    act(() => {
      jest.advanceTimersByTime(9 * 60 * 1000)
      fireEvent.pointerDown(window)
      jest.advanceTimersByTime(9 * 60 * 1000)
    })

    expect(mockSignOut).not.toHaveBeenCalled()

    act(() => {
      jest.advanceTimersByTime(60 * 1000)
    })

    expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: '/login' })
  })

  it('signs out when token refresh has failed', () => {
    mockUseSession.mockReturnValue(authenticatedSession('RefreshTokenError'))

    render(
      <AuthProvider>
        <p>Authenticated content</p>
      </AuthProvider>,
    )

    expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: '/login' })
  })
})
