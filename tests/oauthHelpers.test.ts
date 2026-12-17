import { describe, expect, it } from 'vitest';
import {
  consumeOAuthState,
  createOAuthState,
  deleteSessionToken,
  getSessionToken,
  renderOAuthCallbackHtml,
  saveSessionToken,
} from '../server/oauthHelpers.ts';

describe('oauthHelpers', () => {
  it('enforces single-use browser-bound OAuth state and nonce verification', () => {
    const { state, nonce } = createOAuthState();
    expect(consumeOAuthState(state, 'wrong-nonce')).toBe(false);
    // State was consumed on first lookup attempt.
    expect(consumeOAuthState(state, nonce)).toBe(false);

    const fresh = createOAuthState();
    expect(consumeOAuthState(fresh.state, fresh.nonce)).toBe(true);
    // Replay must fail.
    expect(consumeOAuthState(fresh.state, fresh.nonce)).toBe(false);
  });

  it('stores and deletes session tokens cleanly', () => {
    saveSessionToken('sid-123', 'gho_example_token');
    expect(getSessionToken('sid-123')).toBe('gho_example_token');
    deleteSessionToken('sid-123');
    expect(getSessionToken('sid-123')).toBeNull();
  });

  it('escapes HTML script tags inside OAuth callback payload', () => {
    const html = renderOAuthCallbackHtml(false, '</script><script>alert(1)</script>');
    expect(html).not.toContain('</script><script>');
    expect(html).toContain('\\u003c/script>');
  });
});
