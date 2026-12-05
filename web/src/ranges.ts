import type { Range } from '@dash/shared';

export const RANGES = ['6h', '24h', '7d', '30d'] as const satisfies readonly Range[];
export const isRange = (v: string): v is Range => (RANGES as readonly string[]).includes(v);
