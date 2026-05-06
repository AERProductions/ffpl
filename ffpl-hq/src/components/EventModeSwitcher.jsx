import { useState } from 'react';

const MODES = [
  { value: 'standard',   label: 'STANDARD',   glyph: '⚔',  color: 'var(--c-light-silver)' },
  { value: 'koth',       label: 'KING OF THE HILL', glyph: '♛', color: '#ffd700' },
  { value: 'ctvip',      label: 'CAPTURE THE VIP',  glyph: '◎', color: 'var(--c-ice-blue)' },
  { value: 'siege',      label: 'SIEGE',        glyph: '⬡',  color: '#ff6b35' },
  { value: 'grand_prix', label: 'GRAND PRIX',   glyph: '◈',  color: 'var(--c-battery-blue)' },
];

export function EventModeSwitcher({ value, onChange, disabled }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
      <span style={{ fontSize: '0.45rem', letterSpacing: '3px', color: 'var(--c-dark-silver)' }}>
        EVENT MODE
      </span>
      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
        {MODES.map(m => {
          const active = value === m.value;
          return (
            <button
              key={m.value}
              type="button"
              disabled={disabled}
              onClick={() => onChange(m.value)}
              style={{
                background: active ? 'rgba(255,255,255,0.07)' : 'transparent',
                border: `1px solid ${active ? m.color : 'var(--c-slate-black)'}`,
                borderRadius: 3,
                color: active ? m.color : 'var(--c-dark-silver)',
                fontSize: '0.5rem',
                letterSpacing: '2px',
                padding: '0.3rem 0.6rem',
                cursor: disabled ? 'default' : 'pointer',
                transition: 'all 0.15s ease',
                whiteSpace: 'nowrap',
              }}
            >
              {m.glyph} {m.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export { MODES as EVENT_MODES };
