import { auth } from '@/auth'
import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const session = await auth()
  if (!session?.accessToken) {
    return NextResponse.json({ detail: 'Authentication required' }, { status: 401 })
  }

  const { path } = await context.params
  const backendUrl = process.env.BACKEND_URL || 'http://localhost:8080'
  const search = request.nextUrl.search
  const url = `${backendUrl}/${path.join('/')}${search}`
  const headers = new Headers(request.headers)
  headers.set('Authorization', `Bearer ${session.accessToken}`)
  headers.delete('host')

  const method = request.method
  const body = method === 'GET' || method === 'HEAD' ? undefined : await request.arrayBuffer()
  const response = await fetch(url, {
    method,
    headers,
    body,
    redirect: 'manual',
  })

  return new NextResponse(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  })
}

export { proxy as GET, proxy as POST, proxy as PATCH, proxy as PUT, proxy as DELETE }
