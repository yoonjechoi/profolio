import { OAuthClient } from '../oauth-client.js';
import { generateCodeChallenge } from '../pkce.js';
import { err, ok, type Result } from '../result.js';
import type {
  OAuthConfig,
  OAuthError,
  OAuthProvider,
  OAuthTokens,
  OAuthUserProfile,
} from '../types.js';

const AUTHORIZATION_ENDPOINT = 'https://nid.naver.com/oauth2.0/authorize';
const TOKEN_ENDPOINT = 'https://nid.naver.com/oauth2.0/token';
const USERINFO_ENDPOINT = 'https://openapi.naver.com/v1/nid/me';

/** Naver OAuth 2.0 provider 구현체 */
export class NaverProvider implements OAuthProvider {
  readonly name = 'naver';

  private readonly client: OAuthClient;

  /**
   * Naver OAuth provider 인스턴스를 생성한다.
   * @param config - OAuth 클라이언트 설정
   */
  constructor(private readonly config: OAuthConfig) {
    this.client = new OAuthClient();
  }

  /**
   * Naver Authorization URL을 생성한다.
   * @param state - CSRF 방지를 위한 state 값
   * @param codeVerifier - PKCE code_verifier
   * @returns Naver authorization endpoint URL
   */
  createAuthorizationURL(state: string, codeVerifier: string): URL {
    const codeChallenge = generateCodeChallenge(codeVerifier);

    return this.client.createAuthorizationURL(
      AUTHORIZATION_ENDPOINT,
      this.config,
      state,
      codeChallenge,
      []
    );
  }

  /**
   * Authorization Code를 Naver token endpoint로 교환한다.
   * @param code - Authorization code
   * @param codeVerifier - PKCE code_verifier
   * @returns OAuth token 교환 결과
   */
  validateAuthorizationCode(
    code: string,
    codeVerifier: string
  ): Promise<Result<OAuthTokens, OAuthError>> {
    return this.client.exchangeCode(TOKEN_ENDPOINT, this.config, code, codeVerifier);
  }

  /**
   * Access token으로 Naver 사용자 프로필을 조회하고 정규화한다.
   * @param accessToken - OAuth access token
   * @returns 정규화된 사용자 프로필 결과
   */
  async getUserProfile(accessToken: string): Promise<Result<OAuthUserProfile, OAuthError>> {
    let response: Response;
    try {
      response = await fetch(USERINFO_ENDPOINT, {
        method: 'GET',
        headers: {
          authorization: `Bearer ${accessToken}`,
          accept: 'application/json',
        },
      });
    } catch (cause) {
      return err({
        type: 'network',
        message: 'OAuth network request failed.',
        cause,
      });
    }

    const payload = await parseJSON(response);
    if (!response.ok) {
      return err(toOAuthError(payload, response.status));
    }

    if (!isObject(payload)) {
      return err({
        type: 'unexpected_response',
        message: 'OAuth user profile response is not an object.',
        status: response.status,
      });
    }

    const resultCode = asOptionalString(payload.resultcode);
    if (resultCode !== '00') {
      const message = asOptionalString(payload.message);
      const detail = message ? `${resultCode ?? 'unknown'}: ${message}` : `Naver returned ${resultCode ?? 'unknown'}.`;
      return err({
        type: 'provider_error',
        message: detail,
        status: response.status,
        cause: payload,
      });
    }

    const profile = asObject(payload.response);
    if (!profile) {
      return err({
        type: 'unexpected_response',
        message: 'OAuth user profile response is missing response object.',
        status: response.status,
        cause: payload,
      });
    }

    const profileId = asString(profile.id);
    if (!profileId) {
      return err({
        type: 'unexpected_response',
        message: 'OAuth user profile response is missing id.',
        cause: payload,
      });
    }

    return ok({
      id: profileId,
      email: asOptionalString(profile.email),
      name: asOptionalString(profile.name),
      nickname: asOptionalString(profile.nickname),
      profileImageUrl: asOptionalString(profile.profile_image),
      raw: payload,
    });
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asObject(value: unknown): Record<string, unknown> | undefined {
  return isObject(value) ? value : undefined;
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function asString(value: unknown): string | undefined {
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }

  return undefined;
}

async function parseJSON(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function toOAuthError(payload: unknown, status: number): OAuthError {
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

function isOAuthProviderError(
  payload: unknown
): payload is Record<'error', string> & Record<string, unknown> {
  return isObject(payload) && typeof payload.error === 'string';
}
