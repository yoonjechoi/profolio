import { createHash, randomBytes } from 'node:crypto';

/**
 * OAuth state 값을 생성한다.
 * @returns URL-safe random 문자열
 */
export function generateState(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * RFC 7636 규격의 code_verifier를 생성한다.
 * @returns 길이 43~128 범위의 verifier 문자열
 */
export function generateCodeVerifier(): string {
  return randomBytes(96).toString('base64url');
}

/**
 * code_verifier로부터 SHA-256 기반 code_challenge를 생성한다.
 * @param verifier - PKCE code_verifier
 * @returns base64url 인코딩된 code_challenge
 */
export function generateCodeChallenge(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}
