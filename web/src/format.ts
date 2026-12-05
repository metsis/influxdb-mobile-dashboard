export interface FieldMeta {
  label: string;
  short: string;
  unit: string;
  digits: number;
}

const KNOWN: Record<string, FieldMeta> = {
  temperature: { label: 'Temperature', short: 'Temp', unit: '°C', digits: 1 },
  humidity: { label: 'Humidity', short: 'Humidity', unit: '%', digits: 0 },
  pressure: { label: 'Pressure', short: 'Pressure', unit: 'hPa', digits: 0 },
};

export function fieldMeta(field: string): FieldMeta {
  const label = field.charAt(0).toUpperCase() + field.slice(1);
  return KNOWN[field] ?? { label, short: label, unit: '', digits: 1 };
}

export function fmt(v: number | null | undefined, digits: number): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '–';
  return v.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function fmtWithUnit(v: number | null | undefined, field: string): string {
  const m = fieldMeta(field);
  if (v === null || v === undefined) return '–';
  const sep = m.unit === '%' || m.unit.startsWith('°') ? '' : ' ';
  return `${fmt(v, m.digits)}${sep}${m.unit}`;
}

export function ago(fromSec: number | null, nowMs: number): string {
  if (fromSec === null) return 'no data';
  const s = Math.max(0, Math.round(nowMs / 1000 - fromSec));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}

export function fmtTime(sec: number): string {
  return new Date(sec * 1000).toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
}
