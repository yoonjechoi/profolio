import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  generateCodeChallenge,
  generateCodeVerifier,
  generateState,
} from './pkce.js';

describe('PKCE utilities', () => {
  it('generateState should create URL-safe random string', () => {
    const state = generateState();

    expect(state).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(state.length).toBeGreaterThan(0);
  });

  it('generateCodeVerifier should satisfy RFC 7636 length and charset constraints', () => {
    const verifier = generateCodeVerifier();

    expect(verifier.length).toBeGreaterThanOrEqual(43);
    expect(verifier.length).toBeLessThanOrEqual(128);
    expect(verifier).toMatch(/^[A-Za-z0-9._~-]+$/);
  });

  it('generateCodeChallenge should return SHA-256 base64url string', () => {
    const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
    const expected = createHash('sha256')
      .update(verifier)
      .digest('base64url');

    expect(generateCodeChallenge(verifier)).toBe(expected);
    expect(generateCodeChallenge(verifier)).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'
    );
  });
});
