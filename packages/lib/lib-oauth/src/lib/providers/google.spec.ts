import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateCodeChallenge } from '../pkce.js';
import { GoogleProvider } from './google.js';

describe('GoogleProvider', () => {
  const config = {
    clientId: 'google-client-id',
    clientSecret: 'google-client-secret',
    redirectUri: 'https://example.com/oauth/google/callback',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('createAuthorizationURL should include Google authorization params', () => {
    const provider = new GoogleProvider(config);
    const codeVerifier = 'google-code-verifier';

    const url = provider.createAuthorizationURL('state-123', codeVerifier);

    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('client_id')).toBe(config.clientId);
    expect(url.searchParams.get('redirect_uri')).toBe(config.redirectUri);
    expect(url.searchParams.get('state')).toBe('state-123');
    expect(url.searchParams.get('code_challenge')).toBe(generateCodeChallenge(codeVerifier));
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('scope')).toBe('openid profile email');
    expect(url.searchParams.get('access_type')).toBe('offline');
  });

  it('createAuthorizationURL should reflect custom scopes', () => {
    const provider = new GoogleProvider(config);

    const url = provider.createAuthorizationURL('state-456', 'verifier-456', [
      'openid',
      'https://www.googleapis.com/auth/calendar.readonly',
    ]);

    expect(url.searchParams.get('scope')).toBe(
      'openid https://www.googleapis.com/auth/calendar.readonly'
    );
  });

  it('validateAuthorizationCode should call Google token endpoint and return tokens', async () => {
    const provider = new GoogleProvider(config);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        access_token: 'google-access-token',
        token_type: 'Bearer',
        expires_in: 3600,
        refresh_token: 'google-refresh-token',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await provider.validateAuthorizationCode('valid-code', 'valid-verifier');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [endpoint, init] = fetchMock.mock.calls[0] as [
      string,
      {
        method: string;
        headers: Record<string, string>;
        body: string;
      },
    ];
    expect(endpoint).toBe('https://oauth2.googleapis.com/token');
    expect(init.method).toBe('POST');
    expect(init.headers['content-type']).toBe('application/x-www-form-urlencoded');

    const body = new URLSearchParams(init.body);
    expect(body.get('grant_type')).toBe('authorization_code');
    expect(body.get('client_id')).toBe(config.clientId);
    expect(body.get('client_secret')).toBe(config.clientSecret);
    expect(body.get('redirect_uri')).toBe(config.redirectUri);
    expect(body.get('code')).toBe('valid-code');
    expect(body.get('code_verifier')).toBe('valid-verifier');

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.accessToken).toBe('google-access-token');
    expect(result.data.refreshToken).toBe('google-refresh-token');
  });

  it('validateAuthorizationCode should return OAuthError on failure', async () => {
    const provider = new GoogleProvider(config);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: vi.fn().mockResolvedValue({
          error: 'invalid_grant',
          error_description: 'Bad Request',
        }),
      })
    );

    const result = await provider.validateAuthorizationCode('invalid-code', 'verifier');

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.type).toBe('provider_error');
    expect(result.error.status).toBe(400);
  });

  it('getUserProfile should call Google userinfo endpoint and return profile', async () => {
    const provider = new GoogleProvider(config);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        sub: 'google-user-1',
        name: 'Google User',
        email: 'user@example.com',
        picture: 'https://example.com/avatar.png',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await provider.getUserProfile('google-access-token');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [endpoint, init] = fetchMock.mock.calls[0] as [
      string,
      {
        method: string;
        headers: Record<string, string>;
      },
    ];
    expect(endpoint).toBe('https://www.googleapis.com/oauth2/v3/userinfo');
    expect(init.method).toBe('GET');
    expect(init.headers.authorization).toBe('Bearer google-access-token');
    expect(init.headers.accept).toBe('application/json');

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.name).toBe('Google User');
    expect(result.data.email).toBe('user@example.com');
    expect(result.data.profileImageUrl).toBe('https://example.com/avatar.png');
  });

  it('getUserProfile should normalize Google sub field as id', async () => {
    const provider = new GoogleProvider(config);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({
          sub: 'google-sub-id',
        }),
      })
    );

    const result = await provider.getUserProfile('google-access-token');

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.id).toBe('google-sub-id');
  });
});
