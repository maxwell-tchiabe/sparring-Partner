import { act, renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { AppProvider, useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { useNotification } from '@/contexts/NotificationContext';
import {
  createChatSession,
  getChatSessions,
  getMessages,
  sendMessage,
} from '@/services/api';
import { useRouter } from 'next/navigation';
import type { ChatSession, Message, User } from '@/types';

jest.mock('../../src/services/api', () => ({
  createChatSession: jest.fn(),
  getChatSessions: jest.fn(),
  getMessages: jest.fn(),
  sendMessage: jest.fn(),
}));

jest.mock('../../src/contexts/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../../src/contexts/NotificationContext', () => ({
  useNotification: jest.fn(),
}));
jest.mock('next/navigation', () => ({ useRouter: jest.fn() }));

const mockCreateChatSession = jest.mocked(createChatSession);
const mockGetChatSessions = jest.mocked(getChatSessions);
const mockGetMessages = jest.mocked(getMessages);
const mockSendMessage = jest.mocked(sendMessage);
const mockUseAuth = jest.mocked(useAuth);
const mockUseNotification = jest.mocked(useNotification);
const mockUseRouter = jest.mocked(useRouter);
const mockPush = jest.fn();
const mockShowNotification = jest.fn();

const user: User = {
  id: 'user-1',
  name: 'Test User',
  email: 'user@example.com',
  role: 'user',
};

function authState(
  overrides: Partial<ReturnType<typeof useAuth>> = {}
): ReturnType<typeof useAuth> {
  return {
    user,
    session: null,
    userRole: '',
    signIn: async () => undefined,
    signUp: async () => undefined,
    signOut: async () => undefined,
    signInWithGoogle: async () => undefined,
    resetPassword: async () => undefined,
    updatePassword: async () => undefined,
    loading: false,
    isAuthenticated: true,
    ...overrides,
  };
}

const session: ChatSession = {
  id: 'session-1',
  title: 'Test session',
  created_at: new Date('2024-01-01T00:00:00.000Z'),
};

const assistantMessage = {
  id: 'assistant-1',
  sessionId: session.id,
  sender: 'assistant',
  content: { type: 'conversation', text: 'Hello' },
  timestamp: new Date('2024-01-01T00:00:00.000Z'),
  audio: undefined,
  image: undefined,
  pdf: undefined,
} satisfies Message;

const wrapper = ({ children }: PropsWithChildren) => (
  <AppProvider>{children}</AppProvider>
);

function setPath(path: string) {
  window.history.replaceState({}, '', path);
}

describe('AppProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setPath('/');
    mockUseAuth.mockReturnValue(authState());
    mockUseNotification.mockReturnValue({
      showNotification: mockShowNotification,
    });
    mockUseRouter.mockReturnValue({
      push: mockPush,
      replace: jest.fn(),
      prefetch: jest.fn(),
      back: jest.fn(),
      forward: jest.fn(),
      refresh: jest.fn(),
      bfcacheId: '',
    });
    mockGetChatSessions.mockResolvedValue([]);
    mockGetMessages.mockResolvedValue([]);
    mockCreateChatSession.mockResolvedValue(session);
    mockSendMessage.mockResolvedValue(assistantMessage);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('loads the signed-in user, chat history, URL session, and its messages', async () => {
    setPath(`/chat/${session.id}`);
    mockGetChatSessions.mockResolvedValue([session]);
    mockGetMessages.mockResolvedValue([assistantMessage]);

    const { result } = renderHook(() => useApp(), { wrapper });

    await waitFor(() => {
      expect(result.current.messages).toEqual([assistantMessage]);
      expect(result.current.chatHistory).toEqual([session]);
    });
    expect(result.current.user).toEqual(user);
    expect(result.current.sessionId).toBe(session.id);
    expect(mockGetMessages).toHaveBeenCalledWith(session.id);
  });

  it('waits for auth loading and skips API loading when signed out', async () => {
    mockUseAuth.mockReturnValue(
      authState({ user: null, loading: true, isAuthenticated: false })
    );
    setPath(`/chat/${session.id}`);

    const { result, rerender } = renderHook(() => useApp(), { wrapper });

    expect(result.current.user).toBeNull();
    expect(result.current.sessionId).toBe(session.id);
    expect(mockGetChatSessions).not.toHaveBeenCalled();
    expect(mockGetMessages).not.toHaveBeenCalled();

    mockUseAuth.mockReturnValue(
      authState({ user: null, loading: false, isAuthenticated: false })
    );
    rerender();
    await act(async () => {});

    expect(mockGetChatSessions).not.toHaveBeenCalled();
    expect(mockGetMessages).not.toHaveBeenCalled();
  });

  it('logs chat-history errors without breaking the provider', async () => {
    mockGetChatSessions.mockRejectedValue(new Error('history unavailable'));

    renderHook(() => useApp(), { wrapper });

    await waitFor(() => {
      expect(console.error).toHaveBeenCalledWith(
        'Failed to fetch chat history:',
        expect.any(Error)
      );
    });
  });

  it('fetches messages and clears loading state after a failed request', async () => {
    const { result } = renderHook(() => useApp(), { wrapper });
    mockGetMessages.mockRejectedValueOnce(new Error('messages unavailable'));

    await act(async () => {
      await result.current.fetchMessages(session.id);
    });

    expect(result.current.messages).toEqual([]);
    expect(result.current.isLoading).toBe(false);
    expect(console.error).toHaveBeenCalledWith(
      'Failed to fetch messages:',
      expect.any(Error)
    );
  });

  it('starts a new session and clears previously displayed messages', async () => {
    const { result } = renderHook(() => useApp(), { wrapper });
    act(() => result.current.addMessage(assistantMessage));

    let newSessionId = '';
    await act(async () => {
      newSessionId = await result.current.startNewSession();
    });

    expect(newSessionId).toBe(session.id);
    expect(result.current.sessionId).toBe(session.id);
    expect(result.current.chatHistory).toEqual([session]);
    expect(result.current.messages).toEqual([]);
  });

  it('surfaces session-creation failures to the caller', async () => {
    mockCreateChatSession.mockRejectedValue(new Error('creation failed'));
    const { result } = renderHook(() => useApp(), { wrapper });

    await expect(result.current.startNewSession()).rejects.toThrow(
      'creation failed'
    );
    expect(console.error).toHaveBeenCalledWith(
      'Failed to create new session:',
      expect.any(Error)
    );
  });

  it('appends assistant messages without sending them to the API', () => {
    const { result } = renderHook(() => useApp(), { wrapper });

    act(() => result.current.addMessage(assistantMessage));

    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0]).toMatchObject({
      sender: 'assistant',
      content: assistantMessage.content,
    });
    expect(mockSendMessage).not.toHaveBeenCalled();
  });

  it('sends user messages, navigates to their session, and refreshes history', async () => {
    const { result } = renderHook(() => useApp(), { wrapper });
    mockGetChatSessions.mockResolvedValue([session]);

    act(() => {
      result.current.addMessage({
        sessionId: session.id,
        sender: 'user',
        content: { type: 'conversation', text: 'Hi there' },
      });
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(2);
      expect(result.current.isLoading).toBe(false);
      expect(result.current.chatHistory).toEqual([session]);
    });
    expect(mockPush).toHaveBeenCalledWith(`/chat/${session.id}`);
    expect(mockSendMessage).toHaveBeenCalledWith(
      session.id,
      'Hi there',
      undefined,
      undefined
    );
  });

  it('updates chat history with the generated session title', async () => {
    let resolveHistoryRefresh!: (sessions: ChatSession[]) => void;
    const historyRefresh = new Promise<ChatSession[]>((resolve) => {
      resolveHistoryRefresh = resolve;
    });
    const generatedTitle = 'Planning a first home purchase';

    mockGetChatSessions
      .mockResolvedValueOnce([session])
      .mockReturnValueOnce(historyRefresh);
    mockSendMessage.mockResolvedValueOnce({
      ...assistantMessage,
      sessionTitle: generatedTitle,
    });

    const { result } = renderHook(() => useApp(), { wrapper });
    await waitFor(() => {
      expect(result.current.chatHistory).toEqual([session]);
    });

    act(() => {
      result.current.addMessage({
        sessionId: session.id,
        sender: 'user',
        content: { type: 'conversation', text: 'I am planning to buy a home' },
      });
    });

    await waitFor(() => {
      expect(result.current.chatHistory).toEqual([
        { ...session, title: generatedTitle },
      ]);
    });

    await act(async () => {
      resolveHistoryRefresh([{ ...session, title: generatedTitle }]);
      await historyRefresh;
    });
  });

  it('does not navigate when the user is already viewing that session', async () => {
    setPath(`/chat/${session.id}`);
    const { result } = renderHook(() => useApp(), { wrapper });

    act(() => {
      result.current.addMessage({
        sessionId: session.id,
        sender: 'user',
        content: { type: 'conversation', text: 'Hi there' },
      });
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('sends an empty text value when the user message has no text', async () => {
    const audioFile = new Blob(['voice'], { type: 'audio/mpeg' }) as File;
    const { result } = renderHook(() => useApp(), { wrapper });

    act(() => {
      result.current.addMessage({
        sessionId: session.id,
        sender: 'user',
        content: { type: 'audio', audioFile },
      });
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockSendMessage).toHaveBeenCalledWith(
      session.id,
      '',
      audioFile,
      undefined
    );
  });

  it('shows a warning and enables upgrade for rate-limited messages', async () => {
    mockSendMessage.mockRejectedValue(
      new Error('Too many requests. Please wait.')
    );
    const { result } = renderHook(() => useApp(), { wrapper });

    act(() => {
      result.current.addMessage({
        sessionId: session.id,
        sender: 'user',
        content: { type: 'conversation', text: 'Hi there' },
      });
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.showUpgrade).toBe(true);
    expect(mockShowNotification).toHaveBeenCalledWith(
      'warning',
      'You are sending messages too fast! Please wait a moment.'
    );
  });

  it('shows a generic error notification for other message failures', async () => {
    mockSendMessage.mockRejectedValue(new Error('backend unavailable'));
    const { result } = renderHook(() => useApp(), { wrapper });

    act(() => {
      result.current.addMessage({
        sessionId: session.id,
        sender: 'user',
        content: { type: 'conversation', text: 'Hi there' },
      });
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.showUpgrade).toBe(false);
    expect(mockShowNotification).toHaveBeenCalledWith(
      'error',
      'backend unavailable'
    );
  });

  it('allows consumers to clear messages and set user/session state', () => {
    const { result } = renderHook(() => useApp(), { wrapper });

    act(() => {
      result.current.addMessage(assistantMessage);
      result.current.setUser(null);
      result.current.setSessionId('session-2');
      result.current.setChatHistory([session]);
    });

    expect(result.current.messages).toHaveLength(1);
    expect(result.current.user).toBeNull();
    expect(result.current.sessionId).toBe('session-2');
    expect(result.current.chatHistory).toEqual([session]);

    act(() => result.current.clearMessages());
    expect(result.current.messages).toEqual([]);
  });
});

it('throws when useApp is called outside AppProvider', () => {
  expect(() => renderHook(() => useApp())).toThrow(
    'useApp must be used within an AppProvider'
  );
});
