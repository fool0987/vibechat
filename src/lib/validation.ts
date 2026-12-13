export const LIMITS = {
  USERNAME_MIN: 3,
  USERNAME_MAX: 24,
  DISPLAY_NAME_MAX: 40,
  BIO_MAX: 160,
  MESSAGE_MAX: 2000,
  STORY_TEXT_MAX: 280,
  SERVER_NAME_MAX: 50,
  CHANNEL_NAME_MAX: 32,
  REPORT_MAX: 500,
  CAPTION_MAX: 300,
} as const;

export function sanitizePlainText(input: string, maxLen: number): string {
  // Strip control characters except newlines/tabs and clamp length
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .slice(0, maxLen);
}

export function normalizeUsername(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, LIMITS.USERNAME_MAX);
}

export function normalizeChannelName(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, LIMITS.CHANNEL_NAME_MAX);
}

export function isSafeMediaUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/') || url.startsWith('blob:') || url.startsWith('data:image/')) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatTimeClock(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}
