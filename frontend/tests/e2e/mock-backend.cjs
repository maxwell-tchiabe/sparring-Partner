const http = require('node:http')

const server = http.createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost')

  if (url.pathname === '/health') {
    response.writeHead(200).end('ok')
    return
  }

  if (request.headers.authorization !== 'Bearer e2e-access-token') {
    response.writeHead(401, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ detail: 'Authentication required' }))
    return
  }

  const sendJson = (status, data) => {
    response.writeHead(status, { 'content-type': 'application/json' })
    response.end(JSON.stringify(data))
  }

  if (url.pathname === '/api/chat-sessions' && request.method === 'GET') {
    sendJson(200, [])
    return
  }

  if (url.pathname === '/api/chat-sessions' && request.method === 'POST') {
    sendJson(201, {
      id: 'e2e-session-1',
      title: 'New Chat Session',
      created_at: new Date().toISOString(),
    })
    return
  }

  if (url.pathname.startsWith('/api/messages/') && request.method === 'GET') {
    sendJson(200, [])
    return
  }

  if (url.pathname === '/api/chat' && request.method === 'POST') {
    sendJson(200, {
      _id: 'e2e-assistant-message',
      session_id: 'e2e-session-1',
      sender: 'assistant',
      content: { type: 'conversation', text: 'Mocked assistant response' },
      timestamp: new Date().toISOString(),
    })
    return
  }

  if (url.pathname === '/api/dashboard/stats/test-user') {
    sendJson(200, {
      vocabulary: { learned: 12, total: 40 },
      conversations: { completed: 3, total: 8 },
      grammarScore: { current: 85, total: 100 },
      weeklyProgress: { daysActive: 2, daysTotal: 7 },
    })
    return
  }

  if (url.pathname === '/api/dashboard/insights/test-user') {
    sendJson(200, [])
    return
  }

  if (url.pathname === '/api/dashboard/badges/test-user') {
    sendJson(200, [])
    return
  }

  if (url.pathname === '/api/dashboard/errors/test-user') {
    sendJson(200, [])
    return
  }

  sendJson(404, { detail: 'Not found' })
})

server.listen(18081, '127.0.0.1')
