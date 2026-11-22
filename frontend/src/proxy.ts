import { auth } from '@/auth'
import { NextResponse } from 'next/server'

const publicPaths = ['/', '/login', '/signup', '/contact', '/reset-password', '/terms', '/privacy', '/impressum']

export default auth((request) => {
  const pathname = request.nextUrl.pathname
  const isPublicPath = publicPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`))

  if (!request.auth && !isPublicPath) {
    const loginUrl = new URL('/login', request.nextUrl.origin)
    loginUrl.searchParams.set('redirectTo', pathname)
    return NextResponse.redirect(loginUrl)
  }

  if (request.auth && (pathname === '/login' || pathname === '/signup')) {
    return NextResponse.redirect(new URL('/dashboard', request.nextUrl.origin))
  }

  return NextResponse.next()
})

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|_vercel|.*\\.png|.*\\.jpg|.*\\.svg|.*\\.ico|.*\\.webp).*)'],
}
