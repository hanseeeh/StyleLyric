import 'server-only';

import type { NextRequest } from 'next/server';

export const ACCESS_COOKIE = 'stylelyric_access';
export const ACCESS_MAX_AGE_S = 60 * 60 * 24 * 365;

const TOKEN_MESSAGE = 'stylelyric-access-v1';
const encoder = new TextEncoder();

export const sitePassword = (): string | undefined => process.env.SITE_PASSWORD || undefined;

export const gateDisabled = (): boolean => !sitePassword() && process.env.NODE_ENV !== 'production';

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function createAccessToken(password: string): Promise<string> {
  return hmacHex(password, TOKEN_MESSAGE);
}

export async function isPasswordCorrect(input: string): Promise<boolean> {
  const password = sitePassword();
  if (!password) return false;

  return safeEqual(await createAccessToken(input), await createAccessToken(password));
}

export async function hasAccess(request: NextRequest): Promise<boolean> {
  if (gateDisabled()) return true;
  const password = sitePassword();
  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  if (!password || !token) return false;
  return safeEqual(token, await createAccessToken(password));
}

export function safeNextPath(value: string | null | undefined): string {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : '/';
}
