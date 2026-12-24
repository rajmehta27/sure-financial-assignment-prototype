import type { Range } from '@scorepath/engine';

export const rupees = (paise: number) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
export const points = (r: Range) =>
  r.low === r.high ? `${signed(r.low)} points` : `${signed(r.low)} to ${signed(r.high)} points`;
export const span = (r: Range) => (r.low === r.high ? `${r.low}` : `${r.low} to ${r.high}`);
export const date = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: iso.length === 10 ? 'UTC' : 'Asia/Kolkata',
  });
export const percent = (n: number) => `${Math.round(n * 100)}%`;
