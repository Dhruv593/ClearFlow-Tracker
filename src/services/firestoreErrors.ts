export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

function toFriendlyErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();

  if (lower.includes('the client is offline')) {
    return 'You appear to be offline. Please check your internet connection and try again.';
  }
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return 'You do not have permission to perform this action.';
  }
  if (lower.includes('unauthenticated')) {
    return 'Please sign in again to continue.';
  }
  if (lower.includes('unavailable') || lower.includes('deadline-exceeded')) {
    return 'Service is temporarily unavailable. Please try again in a moment.';
  }
  if (lower.includes('resource-exhausted')) {
    return 'Too many requests right now. Please wait a moment and try again.';
  }

  return 'Unable to complete this request right now. Please try again.';
}

/**
 * Normalize backend errors without leaking user emails, account IDs, provider
 * metadata, or internal storage paths to browser logs or UI messages.
 */
export function handleFirestoreError(
  error: unknown,
  _operationType: OperationType,
  _path: string | null
): never {
  throw new Error(toFriendlyErrorMessage(error));
}
