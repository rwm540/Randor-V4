/**
 * Sanitizes a user-provided display username to prevent unsafe characters.
 */
export function sanitizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .replace(/[<>"'`&/\\;]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 24);
}

export function isValidUsername(cleanUsername: string): boolean {
  return cleanUsername.length >= 2 && cleanUsername.length <= 24;
}

export const COMMANDER_USERNAME_STORAGE_KEY = 'randor_commander_username';

export function getSavedCommanderUsername(): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = window.localStorage.getItem(COMMANDER_USERNAME_STORAGE_KEY);
    const clean = sanitizeUsername(raw);
    return isValidUsername(clean) ? clean : '';
  } catch {
    return '';
  }
}

export function saveCommanderUsername(raw: unknown): string {
  const clean = sanitizeUsername(raw);
  if (!isValidUsername(clean)) return '';
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(COMMANDER_USERNAME_STORAGE_KEY, clean);
    } catch {
      // ignore storage errors
    }
  }
  return clean;
}
