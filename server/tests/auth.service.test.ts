import { describe, expect, it } from 'vitest';
import {
  createSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from '../src/modules/auth/auth.service.js';

describe('Authentication helpers', () => {
  it('hashes passwords and rejects a different password', async () => {
    const password = 'correct horse battery staple';
    const storedHash = await hashPassword(password);

    expect(storedHash).not.toContain(password);
    await expect(verifyPassword(password, storedHash)).resolves.toBe(true);
    await expect(verifyPassword('incorrect password', storedHash)).resolves.toBe(false);
    await expect(verifyPassword(password, 'invalid-hash')).resolves.toBe(false);
  });

  it('verifies signed session tokens and rejects tampered or expired tokens', () => {
    const secret = 'a-test-secret-long-enough-for-hmac-signing';
    const token = createSessionToken('user-123', secret, '1h', 1_000);

    expect(verifySessionToken(token, secret, 1_001)?.sub).toBe('user-123');
    expect(verifySessionToken(token, secret, 4_600)).toBeNull();

    const [header, payload, signature] = token.split('.');
    expect(
      verifySessionToken(`${header}.${payload}.${signature?.slice(0, -1)}x`, secret, 1_001),
    ).toBeNull();
  });

  it('rejects zero-length session lifetimes', () => {
    expect(() => createSessionToken('user-123', 'test-secret', '0s')).toThrow(
      /must be a positive, safe duration/,
    );
  });
});
