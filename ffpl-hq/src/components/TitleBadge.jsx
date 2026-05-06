// TitleBadge — inline rank chip displayed next to a pilot handle.
// Accepts a season_titles record (or just { rank, title_label }).

const RANK_STYLE = {
  S:          { bg: 'rgba(255,215,0,0.15)',  border: '#ffd700',              color: '#ffd700' },
  A:          { bg: 'rgba(100,180,255,0.12)', border: 'var(--c-ice-blue)',  color: 'var(--c-ice-blue)' },
  B:          { bg: 'rgba(180,180,180,0.1)',  border: 'var(--c-dark-silver)', color: 'var(--c-light-silver)' },
  historical: { bg: 'rgba(255,107,53,0.1)',   border: '#ff6b35',             color: '#ff6b35' },
};

export function TitleBadge({ rank, label, small }) {
  const s = RANK_STYLE[rank] ?? RANK_STYLE.B;
  const fs = small ? '0.38rem' : '0.45rem';

  return (
    <span
      title={label || rank}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.25rem',
        background: s.bg,
        border: `1px solid ${s.border}`,
        borderRadius: 3,
        color: s.color,
        fontSize: fs,
        letterSpacing: '2px',
        padding: '0.1rem 0.35rem',
        whiteSpace: 'nowrap',
        cursor: label ? 'help' : 'default',
        userSelect: 'none',
      }}
    >
      {rank === 'S' && <span style={{ fontSize: fs }}>★</span>}
      {rank === 'A' && <span style={{ fontSize: fs }}>◆</span>}
      {rank === 'B' && <span style={{ fontSize: fs }}>◇</span>}
      {rank === 'historical' && <span style={{ fontSize: fs }}>⊛</span>}
      {rank}
    </span>
  );
}

// TitleList — renders a row of TitleBadge chips from an array of title records.
export function TitleList({ titles, small }) {
  if (!titles || titles.length === 0) return null;
  return (
    <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', alignItems: 'center' }}>
      {titles.map((t, i) => (
        <TitleBadge
          key={t.id ?? i}
          rank={t.rank}
          label={t.title_label || t.title_key}
          small={small}
        />
      ))}
    </div>
  );
}
