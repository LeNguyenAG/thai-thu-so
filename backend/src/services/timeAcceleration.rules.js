export const HOUR_MS = 3_600_000;

export function shiftDateBack(date, hours) {
  return new Date(new Date(date).getTime() - hours * HOUR_MS);
}

export function fullWorldDays(hours) {
  return Math.floor(Math.max(0, hours) / 24);
}
