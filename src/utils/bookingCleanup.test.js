import { describe, expect, it } from "vitest";
import {
  BOOKING_CLEANUP_AGE_OPTIONS,
  isValidBookingCleanupAge,
} from "./bookingCleanup";

describe("booking cleanup age options", () => {
  it("exposes the supported age thresholds", () => {
    expect(BOOKING_CLEANUP_AGE_OPTIONS).toEqual([7, 15, 30, 60, 90, 120, 150, 180]);
  });

  it("accepts only supported whole-day thresholds", () => {
    for (const days of [7, 15, 30, 60, 90, 120, 150, 180, "30", "180"]) {
      expect(isValidBookingCleanupAge(days)).toBe(true);
    }

    for (const days of [0, -7, 14, 31, 7.5, 181, "invalid", null]) {
      expect(isValidBookingCleanupAge(days)).toBe(false);
    }
  });
});
