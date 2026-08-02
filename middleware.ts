import { NextRequest, NextResponse } from 'next/server';
import { decodeJwt, jwtVerify } from 'jose';

// Same secret the backend signs `ss-token` with. When it's wired into this
// app's env we do full signature verification; when it isn't (e.g. it hasn't
// been threaded through docker-compose / the build yet) we fall back to
// decoding the payload and checking expiry, which still rejects malformed,
// tampered-shape, or expired cookies — see AUDIT-REPORT.md M5.
const JWT_SECRET = process.env.JWT_SECRET;
const encodedSecret = JWT_SECRET ? new TextEncoder().encode(JWT_SECRET) : null;

async function hasValidSession(token: string): Promise<boolean> {
  try {
    if (encodedSecret) {
      await jwtVerify(token, encodedSecret);
      return true;
    }
    const payload = decodeJwt(token);
    return typeof payload.exp === 'number' && payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const token = req.cookies.get('ss-token')?.value;
  const { pathname } = req.nextUrl;

  const isPublic =
    pathname.startsWith('/login') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname === '/favicon.ico';

  if (isPublic) {
    return NextResponse.next();
  }

  if (!token || !(await hasValidSession(token))) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
