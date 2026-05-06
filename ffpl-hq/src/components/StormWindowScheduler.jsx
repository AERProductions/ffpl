// StormWindowScheduler — JSON builder for the storm_windows field on events.
// Each window: { label, start_utc, end_utc }
// Controlled: caller owns the `windows` array and `onChange` callback.

import { useState } from 'react';

const EMPTY_WIN = () => ({ label: '', start_utc: '', end_utc: '' });

export function StormWindowScheduler({ windows = [], onChange, disabled }) {
  const [draft, setDraft] = useState(EMPTY_WIN());
  const [error, setError] = useState('');

  function updateDraft(field, val) {
    setDraft(d => ({ ...d, [field]: val }));
    setError('');
  }

  function addWindow() {
    if (!draft.start_utc || !draft.end_utc) {
      setError('Start and end UTC required');
      return;
    }
    if (new Date(draft.end_utc) <= new Date(draft.start_utc)) {
      setError('End must be after start');
      return;
    }
    onChange([...windows, { ...draft }]);
    setDraft(EMPTY_WIN());
    setError('');
  }

  function removeWindow(idx) {
    onChange(windows.filter((_, i) => i !== idx));
  }

  const rowStyle = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    fontSize: '0.45rem',
    letterSpacing: '1px',
    padding: '0.3rem 0.5rem',
    borderBottom: '1px solid var(--c-slate-black)',
    color: 'var(--c-light-silver)',
  };

  const inputStyle = {
    background: 'transparent',
    border: '1px solid var(--c-slate-black)',
    borderRadius: 2,
    color: 'var(--c-light-silver)',
    fontSize: '0.45rem',
    padding: '0.2rem 0.3rem',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <span style={{ fontSize: '0.45rem', letterSpacing: '3px', color: 'var(--c-dark-silver)' }}>
        STORM WINDOWS
      </span>

      {windows.length > 0 && (
        <div style={{ border: '1px solid var(--c-slate-black)', borderRadius: 3 }}>
          {/* header */}
          <div style={{ ...rowStyle, color: 'var(--c-dark-silver)', background: 'rgba(255,255,255,0.02)' }}>
            <span style={{ flex: '0 0 100px' }}>LABEL</span>
            <span style={{ flex: 1 }}>START UTC</span>
            <span style={{ flex: 1 }}>END UTC</span>
            <span style={{ flex: '0 0 24px' }} />
          </div>
          {windows.map((w, i) => (
            <div key={i} style={rowStyle}>
              <span style={{ flex: '0 0 100px', color: 'var(--c-ice-blue)' }}>{w.label || '—'}</span>
              <span style={{ flex: 1 }}>{w.start_utc}</span>
              <span style={{ flex: 1 }}>{w.end_utc}</span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => removeWindow(i)}
                  style={{ background: 'none', border: 'none', color: 'var(--c-cherry-red)', cursor: 'pointer', fontSize: '0.5rem', flex: '0 0 24px' }}
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {!disabled && (
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.4rem', flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            <span style={{ fontSize: '0.4rem', color: 'var(--c-dark-silver)', letterSpacing: '2px' }}>LABEL</span>
            <input
              style={{ ...inputStyle, width: '80px' }}
              value={draft.label}
              onChange={e => updateDraft('label', e.target.value)}
              placeholder="optional"
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            <span style={{ fontSize: '0.4rem', color: 'var(--c-dark-silver)', letterSpacing: '2px' }}>START UTC</span>
            <input
              type="datetime-local"
              style={{ ...inputStyle, width: '160px' }}
              value={draft.start_utc}
              onChange={e => updateDraft('start_utc', e.target.value)}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            <span style={{ fontSize: '0.4rem', color: 'var(--c-dark-silver)', letterSpacing: '2px' }}>END UTC</span>
            <input
              type="datetime-local"
              style={{ ...inputStyle, width: '160px' }}
              value={draft.end_utc}
              onChange={e => updateDraft('end_utc', e.target.value)}
            />
          </label>
          <button
            type="button"
            onClick={addWindow}
            style={{
              background: 'transparent',
              border: '1px solid var(--c-ice-blue)',
              borderRadius: 3,
              color: 'var(--c-ice-blue)',
              fontSize: '0.45rem',
              letterSpacing: '2px',
              padding: '0.25rem 0.6rem',
              cursor: 'pointer',
            }}
          >
            + ADD
          </button>
        </div>
      )}

      {error && (
        <span style={{ fontSize: '0.45rem', color: 'var(--c-cherry-red)', letterSpacing: '1px' }}>
          {error}
        </span>
      )}
    </div>
  );
}
