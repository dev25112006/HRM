import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {

    // Actually, let's parse the token from the query parameters
    const searchParams = await request.nextUrl.searchParams;
    const verificationToken = searchParams.get('token');

    if (!verificationToken) {
      return NextResponse.json(
        { error: 'Missing verification token' },
        { status: 400 }
      );
    }

    // Import the auth service - we need to use the injected instance
    // In Next.js, we'll call the NestJS backend directly
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/verify-email?token=${verificationToken}`, {
      credentials: 'include',
    });

    const data = await res.json();

    if (!res.ok) {
      return NextResponse.json(
        { error: data.message || 'Verification failed' },
        { status: res.status || 400 }
      );
    }

    // Redirect to login with success message
    return NextResponse.redirect(new URL('/login?verified=true', process.env.NEXT_PUBLIC_URL || 'http://localhost:3000'));
  } catch (error) {
    console.error('Email verification API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}