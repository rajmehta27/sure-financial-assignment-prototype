'use client';
import { rupees } from '@/lib/format';
import { Slider } from './slider';

export function CashInput({
  valuePaise,
  maxPaise,
  onChange,
}: {
  valuePaise: number;
  maxPaise: number;
  onChange: (paise: number) => void;
}) {
  return (
    <Slider
      label="Cash you can put towards cards"
      value={valuePaise / 100}
      display={rupees(valuePaise)}
      max={Math.ceil(maxPaise / 1000_00) * 1000}
      step={1000}
      onChange={(value) => onChange(value * 100)}
    />
  );
}
