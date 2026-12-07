export type DistanceUnit = 'mi' | 'km';

const METERS_PER_MILE = 1609.344;

export function parseDistanceUnit(value: unknown): DistanceUnit {
  return value === 'km' ? 'km' : 'mi';
}

export function milesToDisplayValue(miles: number, unit: DistanceUnit): number {
  if (!Number.isFinite(miles)) {
    return 0;
  }

  if (unit === 'km') {
    return (miles * METERS_PER_MILE) / 1000;
  }

  return miles;
}

export function formatDistanceValue(miles: number, unit: DistanceUnit): string {
  const value = Math.round(milesToDisplayValue(miles, unit) * 10) / 10;

  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function formatFinishDistance(miles: number, unit: DistanceUnit): string {
  const suffix = unit === 'km' ? 'km' : 'mi';
  return `${formatDistanceValue(miles, unit)} ${suffix}`;
}
