// EventModifierPanel — bool toggles for all event_modifiers fields.
// Controlled: caller owns the state object and onChange handler.
//
// Props:
//   modifiers: { iron_man, attrition, storm_windows_active, ecm_active, oracle_duel, hidden_ball, ecm_threshold }
//   onChange(field, value): called when a toggle or field changes
//   disabled: bool

const TOGGLES = [
  {
    key:   'iron_man',
    label: 'IRON MAN',
    desc:  'No repair between rounds — AP carries over',
    color: '#ff6b35',
  },
  {
    key:   'attrition',
    label: 'ATTRITION',
    desc:  'Eliminated ACs banned for the rest of the event',
    color: 'var(--c-cherry-red)',
  },
  {
    key:   'storm_windows_active',
    label: 'STORM WINDOWS',
    desc:  'Scheduled periods where an additional modifier activates',
    color: 'var(--c-ice-blue)',
  },
  {
    key:   'ecm_active',
    label: 'ECM ACTIVE',
    desc:  'CTVIP ECM-charge mechanic is live — advisory only',
    color: 'var(--c-battery-blue)',
  },
  {
    key:   'oracle_duel',
    label: 'ORACLE DUEL',
    desc:  'Pre-match stage selection hidden from both pilots',
    color: '#b39ddb',
  },
  {
    key:   'hidden_ball',
    label: 'HIDDEN BALL',
    desc:  'CTVIP ball carrier not shown on public leaderboard',
    color: 'var(--c-dark-silver)',
  },
];

export function EventModifierPanel({ modifiers = {}, onChange, disabled }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
      <span style={{ fontSize: '0.45rem', letterSpacing: '3px', color: 'var(--c-dark-silver)' }}>
        EVENT MODIFIERS
      </span>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
        {TOGGLES.map(t => {
          const active = !!modifiers[t.key];
          return (
            <button
              key={t.key}
              type="button"
              disabled={disabled}
              title={t.desc}
              onClick={() => onChange(t.key, !active)}
              style={{
                background: active ? `${t.color}22` : 'transparent',
                border: `1px solid ${active ? t.color : 'var(--c-slate-black)'}`,
                borderRadius: 3,
                color: active ? t.color : 'var(--c-dark-silver)',
                fontSize: '0.45rem',
                letterSpacing: '2px',
                padding: '0.25rem 0.55rem',
                cursor: disabled ? 'default' : 'pointer',
                transition: 'all 0.15s ease',
                userSelect: 'none',
                whiteSpace: 'nowrap',
              }}
            >
              {active ? '■' : '□'} {t.label}
            </button>
          );
        })}
      </div>

      {/* ECM threshold — only shown when ECM is active */}
      {modifiers.ecm_active && (
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.5rem', color: 'var(--c-light-silver)' }}>
          <span style={{ letterSpacing: '2px', whiteSpace: 'nowrap', color: 'var(--c-battery-blue)' }}>
            ECM THRESHOLD
          </span>
          <input
            type="number"
            min={0}
            max={9999}
            disabled={disabled}
            value={modifiers.ecm_threshold ?? ''}
            onChange={e => onChange('ecm_threshold', e.target.value === '' ? null : parseInt(e.target.value, 10))}
            placeholder="0"
            style={{
              background: 'transparent',
              border: '1px solid var(--c-slate-black)',
              borderRadius: 2,
              color: 'var(--c-battery-blue)',
              fontSize: '0.5rem',
              padding: '0.2rem 0.4rem',
              width: '70px',
            }}
          />
          <span style={{ color: 'var(--c-dark-silver)', fontSize: '0.4rem' }}>
            advisory — never gates entry
          </span>
        </label>
      )}
    </div>
  );
}
