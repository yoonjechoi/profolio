import { OAuthClient } from '../oauth-client.js';
import { generateCodeChallenge } from '../pkce.js';
import type { Result } from '../result.js';
import type {
  OAuthConfig,
  OAuthError,
  OAuthProvider,
  OAuthTokens,
  OAuthUserProfile,
} from '../types.js';

const AUTHORIZATION_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const USERINFO_ENDPOINT = 'https://www.googleapis.com/oauth2/v3/userinfo';
const DEFAULT_SCOPES = ['openid', 'profile', 'email'];

/** Google OAuth 2.0 provider 구현체 */
export class GoogleProvider implements OAuthProvider {
  readonly name = 'google';

  private readonly client: OAuthClient;

  /**
   * Google OAuth provider 인스턴스를 생성한다.
   * @param config - OAuth 클라이언트 설정
   */
  constructor(private readonly config: OAuthConfig) {
    this.client = new OAuthClient();
  }

  /**
   * Google Authorization URL을 생성한다.
   * @param state - CSRF 방지를 위한 state 값
   * @param codeVerifier - PKCE code_verifier
   * @param scopes - 요청 scope 목록
   * @returns Google authorization endpoint URL
   */
  createAuthorizationURL(state: string, codeVerifier: string, scopes: string[] = DEFAULT_SCOPES): URL {
    const codeChallenge = generateCodeChallenge(codeVerifier);
    const url = this.client.createAuthorizationURL(
      AUTHORIZATION_ENDPOINT,
      this.config,
      state,
      codeChallenge,
      scopes,
      ' '
    );
    url.searchParams.set('access_type', 'offline');

    return url;
  }

  /**
   * Authorization Code를 Google token endpoint로 교환한다.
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
   * Access token으로 Google 사용자 프로필을 조회한다.
   * @param accessToken - OAuth access token
   * @returns 정규화된 사용자 프로필 결과
   */
  getUserProfile(accessToken: string): Promise<Result<OAuthUserProfile, OAuthError>> {
    return this.client.fetchUserProfile(USERINFO_ENDPOINT, accessToken);
  }
}
