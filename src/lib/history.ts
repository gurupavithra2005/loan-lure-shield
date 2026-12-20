export interface RecentHistoryScan {
  message: string;
  savedAt: number;
}

export function isRecentDuplicateScan(
  message: string,
  previous: RecentHistoryScan | null,
  now: number,
): boolean {
  return previous !== null
    && previous.message === message
    && now >= previous.savedAt
    && now - previous.savedAt < 3000;
}