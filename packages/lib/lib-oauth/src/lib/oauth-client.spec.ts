import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { OAuthClient } from './oauth-client.js';

describe('OAuthClient', () => {
  const client = new OAuthClient();
  const config = {
    clientId: 'client-id',
    clientSecret: 'client-secret',
    redirectUri: 'https://example.com/callback',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('createAuthorizationURL should build URL with required query parameters', () => {
    const url = client.createAuthorizationURL(
      'https://accounts.example.com/oauth/authorize',
      config,
      'state-123',
      'challenge-123',
      ['profile', 'email'],
      ' '
    );

    expect(url.toString()).toContain('https://accounts.example.com/oauth/authorize');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('client_id')).toBe(config.clientId);
    expect(url.searchParams.get('redirect_uri')).toBe(config.redirectUri);
    expect(url.searchParams.get('state')).toBe('state-123');
    expect(url.searchParams.get('code_challenge')).toBe('challenge-123');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('scope')).toBe('profile email');
  });

  it('exchangeCode should post x-www-form-urlencoded payload and return tokens', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        access_token: 'access-token',
        token_type: 'Bearer',
        expires_in: 3600,
        refresh_token: 'refresh-token',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await client.exchangeCode(
      'https://accounts.example.com/oauth/token',
      config,
      'auth-code',
      'verifier-123'
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [endpoint, init] = fetchMock.mock.calls[0] as [
      string,
      {
        method: string;
        headers: Record<string, string>;
        body: string;
      },
    ];
    expect(endpoint).toBe('https://accounts.example.com/oauth/token');
    expect(init.method).toBe('POST');
    expect(init.headers['content-type']).toBe('application/x-www-form-urlencoded');

    const body = new URLSearchParams(init.body);
    expect(body.get('grant_type')).toBe('authorization_code');
    expect(body.get('client_id')).toBe(config.clientId);
    expect(body.get('client_secret')).toBe(config.clientSecret);
    expect(body.get('redirect_uri')).toBe(config.redirectUri);
    expect(body.get('code')).toBe('auth-code');
    expect(body.get('code_verifier')).toBe('verifier-123');

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.accessToken).toBe('access-token');
    expect(result.data.tokenType).toBe('Bearer');
    expect(result.data.expiresIn).toBe(3600);
    expect(result.data.refreshToken).toBe('refresh-token');
  });

  it('exchangeCode should return network error when fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

    const result = await client.exchangeCode(
      'https://accounts.example.com/oauth/token',
      config,
      'auth-code',
      'verifier-123'
    );

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.type).toBe('network');
  });

  it('exchangeCode should return provider_error for OAuth error response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: vi.fn().mockResolvedValue({
          error: 'invalid_grant',
          error_description: 'code is invalid',
        }),
      })
    );

    const result = await client.exchangeCode(
      'https://accounts.example.com/oauth/token',
      config,
      'bad-code',
      'verifier-123'
    );

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.type).toBe('provider_error');
    expect(result.error.status).toBe(400);
    expect(result.error.message).toContain('invalid_grant');
  });

  it('exchangeCode should return unexpected_response for non-OAuth error body', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: vi.fn().mockResolvedValue({
          message: 'internal server error',
        }),
      })
    );

    const result = await client.exchangeCode(
      'https://accounts.example.com/oauth/token',
      config,
      'bad-code',
      'verifier-123'
    );

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.type).toBe('unexpected_response');
    expect(result.error.status).toBe(500);
  });

  it('fetchUserProfile should return network error when fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

    const result = await client.fetchUserProfile(
      'https://api.example.com/userinfo',
      'access-token'
    );

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.type).toBe('network');
  });
});
