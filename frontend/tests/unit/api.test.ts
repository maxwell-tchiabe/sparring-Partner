/** @jest-environment node */

import {
  createChatSession,
  deleteChatSession,
  getAIInsights,
  getChatSessions,
  getDashboardStats,
  getLearningErrors,
  getMessages,
  getUserBadges,
  sendMessage,
  sendWebrtcOffer,
  updateChatSession,
} from '@/services/api';

const mockAssign = jest.fn();

function installWindow() {
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      location: {
        origin: 'http://localhost:3000',
        pathname: '/dashboard',
        assign: mockAssign,
      },
    },
  });
}

function response(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: jest.fn().mockResolvedValue(body),
  } as unknown as Response;
}

describe('API service', () => {
  let mockFetch: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    installWindow();
    mockFetch = jest.spyOn(global, 'fetch');
  });

  afterEach(() => {
    jest.restoreAllMocks();
    Reflect.deleteProperty(globalThis, 'window');
  });

  it('creates, lists, updates, and deletes chat sessions', async () => {
    const session = { id: 's-1', title: 'Session' };
    mockFetch
      .mockResolvedValueOnce(response(201, session))
      .mockResolvedValueOnce(response(200, [session]))
      .mockResolvedValueOnce(response(200, {}))
      .mockResolvedValueOnce(response(204, {}));

    await expect(createChatSession()).resolves.toEqual(session);
    await expect(getChatSessions('ignored-user-id')).resolves.toEqual([
      session,
    ]);
    await expect(
      updateChatSession('s-1', { title: 'Updated' })
    ).resolves.toBeUndefined();
    await expect(deleteChatSession('s-1')).resolves.toBeUndefined();

    expect(mockFetch.mock.calls.map(([url]) => url)).toEqual([
      '/api/proxy/api/chat-sessions',
      '/api/proxy/api/chat-sessions',
      '/api/proxy/api/chat-sessions/s-1',
      '/api/proxy/api/chat-sessions/s-1',
    ]);
    expect(mockFetch.mock.calls[0][1]).toEqual({ method: 'POST' });
    expect(mockFetch.mock.calls[2][1]).toMatchObject({
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Updated' }),
    });
    expect(mockFetch.mock.calls[3][1]).toEqual({ method: 'DELETE' });
  });

  it('loads messages and dashboard resources from their user-scoped endpoints', async () => {
    mockFetch
      .mockResolvedValueOnce(response(200, [{ id: 'm-1' }]))
      .mockResolvedValueOnce(response(200, { vocabulary: { learned: 1 } }))
      .mockResolvedValueOnce(response(200, [{ id: 'i-1' }]))
      .mockResolvedValueOnce(response(200, [{ id: 'b-1' }]))
      .mockResolvedValueOnce(response(200, [{ id: 'e-1' }]));

    await expect(getMessages('s-1')).resolves.toEqual([{ id: 'm-1' }]);
    await expect(getDashboardStats('u-1')).resolves.toMatchObject({
      vocabulary: { learned: 1 },
    });
    await expect(getAIInsights('u-1')).resolves.toEqual([{ id: 'i-1' }]);
    await expect(getUserBadges('u-1')).resolves.toEqual([{ id: 'b-1' }]);
    await expect(getLearningErrors('u-1')).resolves.toEqual([{ id: 'e-1' }]);

    expect(mockFetch.mock.calls.map(([url]) => url)).toEqual([
      '/api/proxy/api/messages/s-1',
      '/api/proxy/api/dashboard/stats/u-1',
      '/api/proxy/api/dashboard/insights/u-1',
      '/api/proxy/api/dashboard/badges/u-1',
      '/api/proxy/api/dashboard/errors/u-1',
    ]);
  });

  it('sends a text-free message and maps nullable response attachments', async () => {
    mockFetch.mockResolvedValueOnce(
      response(200, {
        _id: 'm-1',
        session_id: 's-1',
        sender: 'assistant',
        content: { type: 'conversation', text: 'Hello' },
        timestamp: '2024-01-02T03:04:05.000Z',
        audio: null,
        image: null,
        pdf: null,
        session_title: 'Generated chat title',
      })
    );

    const result = await sendMessage('s-1');
    const [, init] = mockFetch.mock.calls[0];
    const body = init.body as FormData;

    expect(mockFetch.mock.calls[0][0]).toBe('/api/proxy/api/chat');
    expect(init.method).toBe('POST');
    expect(body.get('session_id')).toBe('s-1');
    expect(body.has('message')).toBe(false);
    expect(body.has('audio')).toBe(false);
    expect(body.has('image')).toBe(false);
    expect(result).toMatchObject({
      id: 'm-1',
      sessionId: 's-1',
      sender: 'assistant',
      content: { type: 'conversation', text: 'Hello' },
      audio: undefined,
      image: undefined,
      pdf: undefined,
      sessionTitle: 'Generated chat title',
    });
    expect(result.timestamp).toEqual(new Date('2024-01-02T03:04:05.000Z'));
  });

  it('sends text with an audio file and returns populated attachments', async () => {
    const audio = new Blob(['voice'], { type: 'audio/mpeg' }) as File;
    mockFetch.mockResolvedValueOnce(
      response(200, {
        _id: 'm-2',
        session_id: 's-2',
        sender: 'user',
        content: { type: 'conversation', text: 'Describe this' },
        timestamp: '2024-02-03T04:05:06.000Z',
        audio: 'audio-url',
        image: 'image-url',
        pdf: 'pdf-url',
      })
    );

    const result = await sendMessage('s-2', 'Describe this', audio);
    const body = mockFetch.mock.calls[0][1].body as FormData;

    expect(body.get('message')).toBe('Describe this');
    expect(body.get('audio')).toBeInstanceOf(Blob);
    expect(body.has('image')).toBe(false);
    expect(result).toMatchObject({
      audio: 'audio-url',
      image: 'image-url',
      pdf: 'pdf-url',
    });
  });

  it('rejects messages that combine audio and image attachments', async () => {
    const audio = new Blob(['voice'], { type: 'audio/mpeg' }) as File;
    const image = new Blob(['image'], { type: 'image/png' }) as File;

    await expect(sendMessage('s-2', 'Describe this', audio, image)).rejects.toThrow(
      'Send one audio or image attachment at a time.'
    );
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('rejects oversized text and attachments before making a request', async () => {
    const oversizedText = 'a'.repeat(10_001);
    const oversizedFile = new Blob([new Uint8Array(10 * 1024 * 1024 + 1)]) as File;

    await expect(sendMessage('s-1', oversizedText)).rejects.toThrow(
      'Text must be 10000 characters or fewer.'
    );
    await expect(sendMessage('s-1', '', oversizedFile)).rejects.toThrow(
      'Attachments must be 10 MiB or smaller.'
    );
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('rejects unsupported image MIME types before making a request', async () => {
    const gif = new Blob(['image'], { type: 'image/gif' }) as File;

    await expect(sendMessage('s-1', '', null, gif)).rejects.toThrow(
      'Only JPEG, PNG, or WebP images are supported.'
    );
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('submits WebRTC offers as JSON', async () => {
    mockFetch.mockResolvedValueOnce(response(200, { answer: 'ok' }));

    await expect(
      sendWebrtcOffer({ sdp: 'offer-sdp', type: 'offer' })
    ).resolves.toEqual({ answer: 'ok' });

    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('/api/proxy/webrtc/offer');
    expect(init).toMatchObject({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: expect.any(String),
    });
    expect(JSON.parse(init.body)).toMatchObject({
      sdp: 'offer-sdp',
      type: 'offer',
    });
    expect(JSON.parse(init.body).webrtc_id).toEqual(expect.any(String));
  });

  it('redirects unauthorized requests to login with a return path', async () => {
    mockFetch.mockResolvedValueOnce(
      response(401, { detail: 'Authentication required' })
    );

    await expect(getChatSessions()).rejects.toThrow('Authentication required');

    expect(mockAssign).toHaveBeenCalledTimes(1);
    const loginUrl = mockAssign.mock.calls[0][0] as URL;
    expect(loginUrl.pathname).toBe('/login');
    expect(loginUrl.searchParams.get('redirectTo')).toBe('/dashboard');
  });

  it('handles unauthorized responses during server rendering without a window', async () => {
    Reflect.deleteProperty(globalThis, 'window');
    mockFetch.mockResolvedValueOnce(response(401, {}));

    await expect(getChatSessions()).rejects.toThrow(
      'Request failed with status 401'
    );
    expect(mockAssign).not.toHaveBeenCalled();
  });

  it('uses API error details and falls back when error JSON cannot be read', async () => {
    mockFetch
      .mockResolvedValueOnce(response(500, { detail: 'Server unavailable' }))
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: jest.fn().mockRejectedValue(new Error('invalid JSON')),
      });

    await expect(getChatSessions()).rejects.toThrow('Server unavailable');
    await expect(getChatSessions()).rejects.toThrow(
      'Request failed with status 503'
    );
  });

  it('handles send-message authorization, rate-limit, and general errors', async () => {
    mockFetch
      .mockResolvedValueOnce(response(401, { detail: 'Sign in required' }))
      .mockResolvedValueOnce(response(429, { detail: 'Rate limited' }))
      .mockResolvedValueOnce(response(500, { detail: 'Chat failed' }))
      .mockResolvedValueOnce({
        ok: false,
        status: 502,
        json: jest.fn().mockRejectedValue(new Error('invalid JSON')),
      });

    await expect(sendMessage('s-1', 'hello')).rejects.toThrow(
      'Sign in required'
    );
    await expect(sendMessage('s-1', 'hello')).rejects.toThrow(
      'Too many requests. Please wait before sending more messages.'
    );
    await expect(sendMessage('s-1', 'hello')).rejects.toThrow('Chat failed');
    await expect(sendMessage('s-1', 'hello')).rejects.toThrow(
      'Request failed with status 502'
    );

    expect(mockAssign).toHaveBeenCalledTimes(1);
  });
});
