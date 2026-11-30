import { createHmac, randomBytes, scrypt as nodeScrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(nodeScrypt);
const SCRYPT_KEY_LENGTH = 64;

interface SessionClaims {
  sub: string;
  iat: number;
  exp: number;
}

function durationInSeconds(duration: string): number {
  const match = /^(\d+)([smhd])$/i.exec(duration);
  if (!match) {
    throw new Error('JWT_EXPIRES_IN must be a duration such as 15m, 12h, or 7d');
  }

  const amount = Number(match[1]);
  const unit = match[2]?.toLowerCase();
  const multiplier = unit === 's' ? 1 : unit === 'm' ? 60 : unit === 'h' ? 3600 : 86400;
  const seconds = amount * multiplier;
  if (!Number.isSafeInteger(seconds) || seconds < 1) {
    throw new Error('JWT_EXPIRES_IN must be a positive, safe duration');
  }
  return seconds;
}

export function sessionLifetimeMs(duration: string): number {
  return durationInSeconds(duration) * 1000;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derivedKey = (await scrypt(password, salt, SCRYPT_KEY_LENGTH)) as Buffer;
  return `${salt.toString('hex')}:${derivedKey.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [saltHex, keyHex] = storedHash.split(':');
  if (!saltHex || !keyHex || !/^[a-f0-9]{32}$/i.test(saltHex) || !/^[a-f0-9]{128}$/i.test(keyHex)) {
    return false;
  }

  const expectedKey = Buffer.from(keyHex, 'hex');
  const actualKey = (await scrypt(password, Buffer.from(saltHex, 'hex'), SCRYPT_KEY_LENGTH)) as Buffer;
  return timingSafeEqual(actualKey, expectedKey);
}

export function createSessionToken(
  userId: string,
  secret: string,
  duration: string,
  issuedAtSeconds = Math.floor(Date.now() / 1000),
): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      iat: issuedAtSeconds,
      exp: issuedAtSeconds + durationInSeconds(duration),
    } satisfies SessionClaims),
  ).toString('base64url');
  const unsignedToken = `${header}.${payload}`;
  const signature = createHmac('sha256', secret).update(unsignedToken).digest('base64url');
  return `${unsignedToken}.${signature}`;
}

export function verifySessionToken(
  token: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): SessionClaims | null {
  try {
    const [headerPart, payloadPart, signaturePart, extraPart] = token.split('.');
    if (!headerPart || !payloadPart || !signaturePart || extraPart !== undefined) return null;

    const header = JSON.parse(Buffer.from(headerPart, 'base64url').toString('utf8')) as {
      alg?: unknown;
      typ?: unknown;
    };
    if (header.alg !== 'HS256' || header.typ !== 'JWT') return null;

    const unsignedToken = `${headerPart}.${payloadPart}`;
    const expectedSignature = createHmac('sha256', secret).update(unsignedToken).digest();
    const receivedSignature = Buffer.from(signaturePart, 'base64url');
    if (
      receivedSignature.length !== expectedSignature.length ||
      !timingSafeEqual(receivedSignature, expectedSignature)
    ) {
      return null;
    }

    const claims = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8')) as Partial<SessionClaims>;
    if (
      typeof claims.sub !== 'string' ||
      !claims.sub ||
      typeof claims.iat !== 'number' ||
      typeof claims.exp !== 'number' ||
      claims.exp <= nowSeconds ||
      claims.iat > nowSeconds + 60
    ) {
      return null;
    }

    return claims as SessionClaims;
  } catch {
    return null;
  }
}
