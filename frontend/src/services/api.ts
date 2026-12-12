import type { Message, ChatSession, DashboardStats, AIInsight, Badge, LearningError } from '@/types'
import { validateChatSubmission } from '@/lib/guardrails'

const API_BASE_URL = '/api/proxy'

function redirectToLogin() {
  if (typeof window === 'undefined') return
  const loginUrl = new URL('/login', window.location.origin)
  loginUrl.searchParams.set('redirectTo', window.location.pathname)
  window.location.assign(loginUrl)
}

type ChatMessageResponse = Pick<Message, 'sender' | 'content'> & {
  _id: string
  session_id: string
  timestamp: string
  audio?: string | null
  image?: string | null
  pdf?: string | null
  session_title?: string | null
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, init)
  if (!response.ok) {
    if (response.status === 401) redirectToLogin()
    const error = await response.json().catch(() => ({})) as { detail?: string }
    throw new Error(error.detail || `Request failed with status ${response.status}`)
  }
  return response.json() as Promise<T>
}

export const createChatSession = () => requestJson<ChatSession>('/api/chat-sessions', { method: 'POST' })

export const getChatSessions = (_userId?: string) => requestJson<ChatSession[]>('/api/chat-sessions')

export const updateChatSession = (sessionId: string, updateData: { title?: string }) =>
  requestJson<Record<string, string>>(`/api/chat-sessions/${sessionId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updateData),
  }).then(() => undefined)

export const deleteChatSession = (sessionId: string) =>
  requestJson<Record<string, string>>(`/api/chat-sessions/${sessionId}`, { method: 'DELETE' }).then(() => undefined)

export const getMessages = (sessionId: string) =>
  requestJson<Message[]>(`/api/messages/${sessionId}`)

export const sendMessage = async (sessionId: string, text = '', audioFile: File | null = null, imageFile: File | null = null) => {
  validateChatSubmission(text, audioFile, imageFile)
  const formData = new FormData()
  formData.append('session_id', sessionId)
  if (text) formData.append('message', text)
  if (audioFile) formData.append('audio', audioFile)
  if (imageFile) formData.append('image', imageFile)

  const response = await fetch(`${API_BASE_URL}/api/chat`, { method: 'POST', body: formData })
  if (!response.ok) {
    if (response.status === 401) redirectToLogin()
    const error = await response.json().catch(() => ({})) as { detail?: string }
    if (response.status === 429) throw new Error('Too many requests. Please wait before sending more messages.')
    throw new Error(error.detail || `Request failed with status ${response.status}`)
  }
  const message = await response.json() as ChatMessageResponse
  return {
    id: message._id,
    sessionId: message.session_id,
    sender: message.sender,
    content: message.content,
    timestamp: new Date(message.timestamp),
    audio: message.audio ?? undefined,
    image: message.image ?? undefined,
    pdf: message.pdf ?? undefined,
    ...(message.session_title ? { sessionTitle: message.session_title } : {}),
  }
}

export const sendWebrtcOffer = (offer: RTCSessionDescriptionInit) =>
  requestJson<unknown>('/webrtc/offer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ sdp: offer.sdp, type: offer.type, webrtc_id: Math.random().toString(36).substring(7) }),
  })

export const getDashboardStats = (userId: string) =>
  requestJson<DashboardStats>(`/api/dashboard/stats/${userId}`)

export const getAIInsights = (userId: string) =>
  requestJson<AIInsight[]>(`/api/dashboard/insights/${userId}`)

export const getUserBadges = (userId: string) =>
  requestJson<Badge[]>(`/api/dashboard/badges/${userId}`)

export const getLearningErrors = (userId: string) =>
  requestJson<LearningError[]>(`/api/dashboard/errors/${userId}`)
