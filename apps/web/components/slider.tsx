'use client';
import { useId } from 'react';

/**
 * The label uses htmlFor because <output> is itself a labelable element. Wrapping both in a
 * <label> would name the output and leave the slider without an accessible name.
 */
export function Slider({
  label,
  value,
  display,
  max,
  step = 1,
  help,
  onChange,
}: {
  label: string;
  value: number;
  display: string;
  max: number;
  step?: number;
  help?: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 font-semibold">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className="text-xl tabular-nums">
          {display}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        aria-describedby={help ? `${id}-help` : undefined}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {help ? (
        <p id={`${id}-help`} className="text-base text-muted">
          {help}
        </p>
      ) : null}
    </div>
  );
}
