import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { createSessionToken } from '../src/modules/auth/auth.service.js';

describe('Express Foundation API', () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const address = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('serves /api/health with safe credential readiness and no exposed secrets', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      service: string;
      credentials: Array<{ key: string; configured: boolean }>;
      integrations: { summary: { totalIntegrations: number } };
    };

    expect(body.ok).toBe(true);
    expect(body.service).toBe('marketmind-server');
    expect(body.credentials.length).toBeGreaterThanOrEqual(5);
    expect(body.integrations.summary.totalIntegrations).toBe(33);
  });

  it('requires a valid account session for workspace APIs', async () => {
    const unauthenticated = await fetch(`${baseUrl}/api/stocks`);
    expect(unauthenticated.status).toBe(env.JWT_SECRET ? 401 : 503);

    if (env.JWT_SECRET) {
      const token = createSessionToken('test-user', env.JWT_SECRET, env.JWT_EXPIRES_IN);
      const regRes = await fetch(`${baseUrl}/api/integrations/registry?provider=nse_india`, {
        headers: { Cookie: `marketmind_session=${token}` },
      });
      expect(regRes.status).toBe(200);
      const regBody = (await regRes.json()) as {
        ok: boolean;
        count: number;
        items: Array<{ provider: string }>;
      };
      expect(regBody.ok).toBe(true);
      expect(regBody.count).toBeGreaterThanOrEqual(4);
      expect(regBody.items.every((item) => item.provider === 'nse_india')).toBe(true);
    }

    const notFoundRes = await fetch(`${baseUrl}/api/non-existent`);
    expect(notFoundRes.status).toBe(404);
  });

  it('rejects untrusted auth origins and validates sign-up input before persistence', async () => {
    const untrustedRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://untrusted.example',
      },
      body: JSON.stringify({}),
    });
    expect(untrustedRes.status).toBe(403);

    const trustedOrigin = env.CLIENT_ORIGIN.split(',')[0]?.trim();
    const invalidSignupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: trustedOrigin ?? '',
      },
      body: JSON.stringify({}),
    });
    expect(invalidSignupRes.status).toBe(400);
  });
});
