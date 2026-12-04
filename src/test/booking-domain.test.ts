import { describe, expect, it } from "vitest";

import {
  HOLD_DURATION_MS,
  calculateAvailableSeats,
  canHoldSeats,
  formatCountdown,
  isHoldExpired,
} from "@/lib/booking-domain";

describe("booking rules shown in the app", () => {
  it("subtracts active holds and confirmed bookings from capacity", () => {
    expect(calculateAvailableSeats(10, 2, 3)).toBe(5);
  });

  it("does not show a seat as available when the last seat is held", () => {
    expect(calculateAvailableSeats(1, 1, 0)).toBe(0);
    expect(canHoldSeats(1, 0)).toBe(false);
  });

  it("allows one seat when it is available and rejects zero or over-capacity requests", () => {
    expect(canHoldSeats(1, 1)).toBe(true);
    expect(canHoldSeats(0, 1)).toBe(false);
    expect(canHoldSeats(2, 1)).toBe(false);
  });

  it("shows a two-minute hold and expires it at the exact deadline", () => {
    const now = Date.parse("2026-01-01T00:00:00.000Z");
    const expiresAt = new Date(now + HOLD_DURATION_MS).toISOString();

    expect(formatCountdown(expiresAt, now)).toBe("2:00");
    expect(isHoldExpired(expiresAt, now + HOLD_DURATION_MS - 1)).toBe(false);
    expect(isHoldExpired(expiresAt, now + HOLD_DURATION_MS)).toBe(true);
  });
});