import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateCodeChallenge } from '../pkce.js';
import { KakaoProvider } from './kakao.js';

describe('KakaoProvider', () => {
  const config = {
    clientId: 'kakao-client-id',
    clientSecret: 'kakao-client-secret',
    redirectUri: 'https://example.com/oauth/kakao/callback',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('createAuthorizationURL should include Kakao authorization params', () => {
    const provider = new KakaoProvider(config);
    const codeVerifier = 'kakao-code-verifier';

    const url = provider.createAuthorizationURL('state-123', codeVerifier);

    expect(url.origin + url.pathname).toBe('https://kauth.kakao.com/oauth/authorize');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('client_id')).toBe(config.clientId);
    expect(url.searchParams.get('redirect_uri')).toBe(config.redirectUri);
    expect(url.searchParams.get('state')).toBe('state-123');
    expect(url.searchParams.get('code_challenge')).toBe(generateCodeChallenge(codeVerifier));
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('scope')).toBe('profile_nickname,profile_image,account_email');
  });

  it('createAuthorizationURL should reflect custom scopes', () => {
    const provider = new KakaoProvider(config);

    const url = provider.createAuthorizationURL('state-456', 'verifier-456', [
      'profile_nickname',
      'friends',
    ]);

    expect(url.searchParams.get('scope')).toBe('profile_nickname,friends');
  });

  it('validateAuthorizationCode should call Kakao token endpoint and return tokens', async () => {
    const provider = new KakaoProvider(config);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        access_token: 'kakao-access-token',
        token_type: 'Bearer',
        expires_in: 21599,
        refresh_token: 'kakao-refresh-token',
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
    expect(endpoint).toBe('https://kauth.kakao.com/oauth/token');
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
    expect(result.data.accessToken).toBe('kakao-access-token');
    expect(result.data.refreshToken).toBe('kakao-refresh-token');
  });

  it('validateAuthorizationCode should return OAuthError on failure', async () => {
    const provider = new KakaoProvider(config);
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

  it('getUserProfile should normalize Kakao nested profile response', async () => {
    const provider = new KakaoProvider(config);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        id: 123456789,
        kakao_account: {
          email: 'user@example.com',
          profile: {
            nickname: '홍길동',
            profile_image_url: 'https://example.com/avatar.png',
          },
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await provider.getUserProfile('kakao-access-token');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [endpoint, init] = fetchMock.mock.calls[0] as [
      string,
      {
        method: string;
        headers: Record<string, string>;
      },
    ];
    expect(endpoint).toBe('https://kapi.kakao.com/v2/user/me');
    expect(init.method).toBe('GET');
    expect(init.headers.authorization).toBe('Bearer kakao-access-token');
    expect(init.headers.accept).toBe('application/json');

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.id).toBe('123456789');
    expect(result.data.email).toBe('user@example.com');
    expect(result.data.nickname).toBe('홍길동');
    expect(result.data.profileImageUrl).toBe('https://example.com/avatar.png');
  });

  it('getUserProfile should return network error when request fails', async () => {
    const provider = new KakaoProvider(config);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network down')));

    const result = await provider.getUserProfile('kakao-access-token');

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.type).toBe('network');
  });
});
