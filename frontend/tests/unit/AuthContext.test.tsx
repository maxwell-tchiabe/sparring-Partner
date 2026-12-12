import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import { signIn, signOut, useSession } from 'next-auth/react';
import type { Session } from 'next-auth';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';

jest.mock('next-auth/react', () => ({
  signIn: jest.fn(),
  signOut: jest.fn(),
  useSession: jest.fn(),
}));

const mockUseSession = jest.mocked(useSession);
const mockSignIn = jest.mocked(signIn);
const mockSignOut = jest.mocked(signOut);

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
  };

  return {
    data: session,
    status: 'authenticated',
    update: jest.fn(),
  } as ReturnType<typeof useSession>;
}

function AuthActions() {
  const auth = useAuth();
  return (
    <>
      <button onClick={() => void auth.signIn('email', 'password')}>
        Sign in
      </button>
      <button onClick={() => void auth.signUp('email', 'password')}>
        Sign up
      </button>
      <button onClick={() => void auth.signOut()}>Sign out</button>
      <button onClick={() => void auth.signInWithGoogle()}>Google</button>
      <button onClick={() => void auth.resetPassword('email')}>
        Reset password
      </button>
      <button onClick={() => void auth.updatePassword('password')}>
        Update password
      </button>
      <span data-testid="auth-state">
        {auth.isAuthenticated ? 'authenticated' : 'unauthenticated'}
        {auth.user?.id ?? 'no-user'}
        {auth.session ? 'has-session' : 'no-session'}
      </span>
    </>
  );
}

describe('AuthProvider session behavior', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockUseSession.mockReturnValue(authenticatedSession());
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('signs out after ten minutes without activity', () => {
    render(
      <AuthProvider>
        <p>Authenticated content</p>
      </AuthProvider>
    );

    expect(screen.getByText('Authenticated content')).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(10 * 60 * 1000);
    });

    expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: '/login' });
  });

  it('resets the idle timeout when the user interacts', () => {
    render(
      <AuthProvider>
        <p>Authenticated content</p>
      </AuthProvider>
    );

    act(() => {
      jest.advanceTimersByTime(9 * 60 * 1000);
      fireEvent.pointerDown(window);
      jest.advanceTimersByTime(9 * 60 * 1000);
    });

    expect(mockSignOut).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(60 * 1000);
    });

    expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: '/login' });
  });

  it('throttles pointer-move activity while accepting other pointer activity', () => {
    jest.setSystemTime(new Date('2024-01-01T00:00:00.000Z'));
    render(
      <AuthProvider>
        <p>Authenticated content</p>
      </AuthProvider>
    );

    act(() => {
      jest.advanceTimersByTime(9 * 60 * 1000);
      fireEvent.pointerMove(window);
      jest.advanceTimersByTime(500);
      fireEvent.pointerMove(window);
      jest.advanceTimersByTime(9.5 * 60 * 1000);
    });

    expect(mockSignOut).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(30 * 1000);
    });
    expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: '/login' });
  });

  it('signs out when token refresh has failed', () => {
    mockUseSession.mockReturnValue(authenticatedSession('RefreshTokenError'));

    render(
      <AuthProvider>
        <p>Authenticated content</p>
      </AuthProvider>
    );

    expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: '/login' });
    expect(screen.getByText('Authenticated content')).toBeInTheDocument();
  });

  it('renders the loading UI until the session check finishes', () => {
    mockUseSession.mockReturnValue({
      data: null,
      status: 'loading',
      update: jest.fn(),
    });

    const { container } = render(
      <AuthProvider>
        <p>Authenticated content</p>
      </AuthProvider>
    );

    expect(container.querySelector('.loader')).toBeInTheDocument();
    expect(screen.queryByText('Authenticated content')).not.toBeInTheDocument();
  });

  it('exposes an unauthenticated state and does not start an idle timer', () => {
    mockUseSession.mockReturnValue({
      data: null,
      status: 'unauthenticated',
      update: jest.fn(),
    });

    render(
      <AuthProvider>
        <AuthActions />
      </AuthProvider>
    );

    expect(screen.getByTestId('auth-state')).toHaveTextContent(
      'unauthenticatedno-userno-session'
    );
    act(() => jest.advanceTimersByTime(10 * 60 * 1000));
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('routes each authentication action to the corresponding Keycloak flow', () => {
    render(
      <AuthProvider>
        <AuthActions />
      </AuthProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));
    fireEvent.click(screen.getByRole('button', { name: 'Google' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset password' }));
    fireEvent.click(screen.getByRole('button', { name: 'Update password' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(mockSignIn).toHaveBeenNthCalledWith(
      1,
      'keycloak',
      undefined,
      undefined
    );
    expect(mockSignIn).toHaveBeenNthCalledWith(2, 'keycloak', undefined, {
      kc_action: 'register',
    });
    expect(mockSignIn).toHaveBeenNthCalledWith(3, 'keycloak', undefined, {
      kc_idp_hint: 'google',
    });
    expect(mockSignIn).toHaveBeenNthCalledWith(4, 'keycloak', undefined, {
      kc_action: 'UPDATE_PASSWORD',
    });
    expect(mockSignIn).toHaveBeenNthCalledWith(5, 'keycloak', undefined, {
      kc_action: 'UPDATE_PASSWORD',
    });
    expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: '/login' });
  });

  it('throws when useAuth is called outside AuthProvider', () => {
    expect(() => renderHook(() => useAuth())).toThrow(
      'useAuth must be used within an AuthProvider'
    );
  });
});
