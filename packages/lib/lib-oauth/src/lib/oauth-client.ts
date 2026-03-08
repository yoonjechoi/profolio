import { err, ok, type Result } from './result.js';
import type { OAuthConfig, OAuthError, OAuthTokens, OAuthUserProfile } from './types.js';

/** OAuth 2.0 + PKCE 공통 클라이언트 */
export class OAuthClient {
  /**
   * Authorization Endpoint URL을 생성한다.
   */
  createAuthorizationURL(
    endpoint: string,
    config: OAuthConfig,
    state: string,
    codeChallenge: string,
    scopes: string[] = [],
    scopeDelimiter = ' '
  ): URL {
    const url = new URL(endpoint);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('client_id', config.clientId);
    url.searchParams.set('redirect_uri', config.redirectUri);
    url.searchParams.set('state', state);
    url.searchParams.set('code_challenge', codeChallenge);
    url.searchParams.set('code_challenge_method', 'S256');
    if (scopes.length > 0) {
      url.searchParams.set('scope', scopes.join(scopeDelimiter));
    }

    return url;
  }

  /**
   * Authorization Code를 토큰으로 교환한다.
   */
  async exchangeCode(
    endpoint: string,
    config: OAuthConfig,
    code: string,
    codeVerifier: string
  ): Promise<Result<OAuthTokens, OAuthError>> {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      code,
      code_verifier: codeVerifier,
    });

    const response = await this.safeFetch(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });

    if (!response.success) {
      return response;
    }

    const httpResponse = response.data;
    const parsed = await this.parseJSON(httpResponse);
    if (!httpResponse.ok) {
      return err(this.toOAuthError(parsed, httpResponse.status));
    }
    if (!isObject(parsed)) {
      return err({
        type: 'unexpected_response',
        message: 'OAuth token response is not an object.',
        status: httpResponse.status,
      });
    }

    const tokens = this.normalizeTokens(parsed);
    if (!tokens.success) {
      return tokens;
    }

    return ok(tokens.data);
  }

  /**
   * Access Token으로 사용자 프로필을 조회한다.
   */
  async fetchUserProfile(
    endpoint: string,
    accessToken: string
  ): Promise<Result<OAuthUserProfile, OAuthError>> {
    const response = await this.safeFetch(endpoint, {
      method: 'GET',
      headers: {
        authorization: `Bearer ${accessToken}`,
        accept: 'application/json',
      },
    });

    if (!response.success) {
      return response;
    }

    const httpResponse = response.data;
    const parsed = await this.parseJSON(httpResponse);
    if (!httpResponse.ok) {
      return err(this.toOAuthError(parsed, httpResponse.status));
    }
    if (!isObject(parsed)) {
      return err({
        type: 'unexpected_response',
        message: 'OAuth user profile response is not an object.',
        status: httpResponse.status,
      });
    }

    const profile = this.normalizeUserProfile(parsed);
    if (!profile.success) {
      return profile;
    }

    return ok(profile.data);
  }

  private async safeFetch(
    input: string,
    init: RequestInit
  ): Promise<Result<Response, OAuthError>> {
    try {
      const response = await fetch(input, init);
      return ok(response);
    } catch (cause) {
      return err({
        type: 'network',
        message: 'OAuth network request failed.',
        cause,
      });
    }
  }

  private async parseJSON(response: Response): Promise<unknown> {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }

  private toOAuthError(payload: unknown, status: number): OAuthError {
    if (isOAuthProviderError(payload)) {
      const detail = asOptionalString(payload.error_description) ?? asOptionalString(payload.error_message);
      const message = detail ? `${payload.error}: ${detail}` : payload.error;
      return {
        type: 'provider_error',
        message,
        status,
        cause: payload,
      };
    }

    return {
      type: 'unexpected_response',
      message: `OAuth request failed with status ${status}.`,
      status,
      cause: payload,
    };
  }

  private normalizeTokens(payload: Record<string, unknown>): Result<OAuthTokens, OAuthError> {
    const accessToken = asString(payload.access_token);
    const tokenType = asString(payload.token_type);
    const expiresIn = asNumber(payload.expires_in);

    if (!accessToken || !tokenType || expiresIn === undefined) {
      return err({
        type: 'unexpected_response',
        message: 'OAuth token response is missing required fields.',
        cause: payload,
      });
    }

    return ok({
      accessToken,
      tokenType,
      expiresIn,
      refreshToken: asOptionalString(payload.refresh_token),
      refreshTokenExpiresIn: asOptionalNumber(payload.refresh_token_expires_in),
      scope: asOptionalString(payload.scope),
      idToken: asOptionalString(payload.id_token),
      raw: payload,
    });
  }

  private normalizeUserProfile(
    payload: Record<string, unknown>
  ): Result<OAuthUserProfile, OAuthError> {
    const profileId = asOptionalString(payload.id) ?? asOptionalString(payload.sub);
    if (!profileId) {
      return err({
        type: 'unexpected_response',
        message: 'OAuth user profile response is missing id.',
        cause: payload,
      });
    }

    return ok({
      id: profileId,
      email: asOptionalString(payload.email),
      name: asOptionalString(payload.name),
      nickname: asOptionalString(payload.nickname),
      profileImageUrl:
        asOptionalString(payload.profile_image_url) ??
        asOptionalString(payload.profile_image) ??
        asOptionalString(payload.picture) ??
        asOptionalString(payload.avatar_url),
      raw: payload,
    });
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isOAuthProviderError(
  payload: unknown
): payload is Record<'error', string> & Record<string, unknown> {
  return isObject(payload) && typeof payload.error === 'string';
}

function asString(value: unknown): string | undefined {
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }

  return undefined;
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return undefined;
}

function asOptionalNumber(value: unknown): number | undefined {
  return asNumber(value);
}
