export const BOOKING_CLEANUP_AGE_OPTIONS = [7, 15, 30, 60, 90, 120, 150, 180];

export const isValidBookingCleanupAge = (days) =>
  Number.isInteger(Number(days)) &&
  BOOKING_CLEANUP_AGE_OPTIONS.includes(Number(days));
