const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export function getVietnamToday(nowMs: number = Date.now()): string {
  return new Date(nowMs + VN_OFFSET_MS).toISOString().slice(0, 10);
}
