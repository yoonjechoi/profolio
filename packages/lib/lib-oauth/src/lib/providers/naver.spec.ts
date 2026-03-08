import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateCodeChallenge } from '../pkce.js';
import { NaverProvider } from './naver.js';

describe('NaverProvider', () => {
  const config = {
    clientId: 'naver-client-id',
    clientSecret: 'naver-client-secret',
    redirectUri: 'https://example.com/oauth/naver/callback',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('createAuthorizationURL should include Naver authorization params without scope', () => {
    const provider = new NaverProvider(config);
    const codeVerifier = 'naver-code-verifier';

    const url = provider.createAuthorizationURL('state-123', codeVerifier);

    expect(url.origin + url.pathname).toBe('https://nid.naver.com/oauth2.0/authorize');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('client_id')).toBe(config.clientId);
    expect(url.searchParams.get('redirect_uri')).toBe(config.redirectUri);
    expect(url.searchParams.get('state')).toBe('state-123');
    expect(url.searchParams.get('code_challenge')).toBe(generateCodeChallenge(codeVerifier));
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('scope')).toBeNull();
  });

  it('validateAuthorizationCode should normalize string expires_in from Naver token response', async () => {
    const provider = new NaverProvider(config);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        access_token: 'naver-access-token',
        token_type: 'Bearer',
        expires_in: '3600',
        refresh_token: 'naver-refresh-token',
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
    expect(endpoint).toBe('https://nid.naver.com/oauth2.0/token');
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
    expect(result.data.accessToken).toBe('naver-access-token');
    expect(result.data.refreshToken).toBe('naver-refresh-token');
    expect(result.data.expiresIn).toBe(3600);
  });

  it('validateAuthorizationCode should return OAuthError on failure', async () => {
    const provider = new NaverProvider(config);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: vi.fn().mockResolvedValue({
          error: 'invalid_grant',
          error_description: 'invalid code',
        }),
      })
    );

    const result = await provider.validateAuthorizationCode('invalid-code', 'verifier');

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.type).toBe('provider_error');
    expect(result.error.status).toBe(401);
  });

  it('getUserProfile should normalize Naver wrapped response', async () => {
    const provider = new NaverProvider(config);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({
        resultcode: '00',
        message: 'success',
        response: {
          id: '32742776',
          nickname: 'OpenAPI',
          name: '홍길동',
          email: 'naver@naver.com',
          profile_image: 'https://ssl.pstatic.net/naver-profile.png',
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await provider.getUserProfile('naver-access-token');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [endpoint, init] = fetchMock.mock.calls[0] as [
      string,
      {
        method: string;
        headers: Record<string, string>;
      },
    ];
    expect(endpoint).toBe('https://openapi.naver.com/v1/nid/me');
    expect(init.method).toBe('GET');
    expect(init.headers.authorization).toBe('Bearer naver-access-token');
    expect(init.headers.accept).toBe('application/json');

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.id).toBe('32742776');
    expect(result.data.email).toBe('naver@naver.com');
    expect(result.data.name).toBe('홍길동');
    expect(result.data.nickname).toBe('OpenAPI');
    expect(result.data.profileImageUrl).toBe('https://ssl.pstatic.net/naver-profile.png');
  });

  it('getUserProfile should return provider error when resultcode is not 00', async () => {
    const provider = new NaverProvider(config);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: vi.fn().mockResolvedValue({
          resultcode: '024',
          message: 'Authentication failed',
          response: null,
        }),
      })
    );

    const result = await provider.getUserProfile('naver-access-token');

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.type).toBe('provider_error');
    expect(result.error.message).toContain('024');
  });

  it('getUserProfile should return network error when request fails', async () => {
    const provider = new NaverProvider(config);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network down')));

    const result = await provider.getUserProfile('naver-access-token');

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.type).toBe('network');
  });
});
