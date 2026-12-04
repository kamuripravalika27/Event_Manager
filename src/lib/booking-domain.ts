export const HOLD_DURATION_MS = 2 * 60 * 1000;

export function calculateAvailableSeats(capacity: number, heldSeats: number, bookedSeats: number) {
  return Math.max(0, capacity - heldSeats - bookedSeats);
}

export function canHoldSeats(seatCount: number, availableSeats: number) {
  return Number.isInteger(seatCount) && seatCount >= 1 && seatCount <= availableSeats;
}

export function isHoldExpired(expiresAt: string, now = Date.now()) {
  const expiryTime = new Date(expiresAt).getTime();
  return Number.isFinite(expiryTime) && expiryTime <= now;
}

export function formatEventDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function formatCountdown(expiresAt: string, now = Date.now()) {
  const remainingMs = Math.max(0, new Date(expiresAt).getTime() - now);
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}