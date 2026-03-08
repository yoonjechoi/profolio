import type { Result } from './result.js';

/** OAuth 프로바이더 설정 */
export interface OAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

/** OAuth 토큰 응답 (정규화됨) */
export interface OAuthTokens {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  refreshToken?: string;
  refreshTokenExpiresIn?: number;
  scope?: string;
  idToken?: string;
  raw: Record<string, unknown>;
}

/** 정규화된 사용자 프로필 */
export interface OAuthUserProfile {
  id: string;
  email?: string;
  name?: string;
  nickname?: string;
  profileImageUrl?: string;
  raw: Record<string, unknown>;
}

/** OAuth 에러 타입 */
export type OAuthErrorType =
  | 'network'
  | 'invalid_code'
  | 'invalid_token'
  | 'provider_error'
  | 'unexpected_response';

/** OAuth 에러 정보 */
export interface OAuthError {
  type: OAuthErrorType;
  message: string;
  status?: number;
  cause?: unknown;
}

/** OAuth 프로바이더 인터페이스 */
export interface OAuthProvider {
  readonly name: string;
  createAuthorizationURL(state: string, codeVerifier: string, scopes?: string[]): URL;
  validateAuthorizationCode(
    code: string,
    codeVerifier: string
  ): Promise<Result<OAuthTokens, OAuthError>>;
  getUserProfile(accessToken: string): Promise<Result<OAuthUserProfile, OAuthError>>;
}
