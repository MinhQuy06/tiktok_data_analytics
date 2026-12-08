import type { Context } from 'hono';
import { DomainError, type EnvBindings } from '../env';

/**
 * Extracts caller identity.
 * In MVP local/dev mode, accepts `x-user-id` header.
 * TODO: Replace with verified Google OAuth JWT/session cookie validation.
 */
export function getOptionalUserId(c: Context<{ Bindings: EnvBindings }>): string | undefined {
  const header = c.req.header('x-user-id')?.trim();
  return header || undefined;
}

export function requireUserId(c: Context<{ Bindings: EnvBindings }>): string {
  const userId = getOptionalUserId(c);
  if (!userId) {
    throw new DomainError('UNAUTHORIZED', 'Vui lòng đăng nhập để thực hiện thao tác này.', 401);
  }
  return userId;
}
