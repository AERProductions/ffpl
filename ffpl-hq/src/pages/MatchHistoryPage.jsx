import { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { pb } from '../lib/pb.js';

const STATUS_COLOR = {
  queued:     '#ff9800',
  running:    '#2196f3',
  completed:  '#4caf50',
  failed:     '#f44336',
  cancelled:  '#9e9e9e',
};

const STATUS_LABEL = {
  queued:     'QUEUED',
  running:    'IN PROGRESS',
  completed:  'COMPLETED',
  failed:     'FAILED',
  cancelled:  'CANCELLED',
};

export function MatchHistoryPage() {
  const { user } = useOutletContext();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all, completed, pending
  const [sortBy, setSortBy] = useState('date'); // date, opponent, result

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    loadMatches();
  }, [user]);

  async function loadMatches() {
    try {
      setLoading(true);
      
      // Get user's loadouts
      const loadouts = await pb.collection('ac_loadouts').getFullList({
        filter: `owner_id = '${user.id}'`,
        fields: 'id,ac_name',
        requestKey: null,
      });
      
      if (loadouts.length === 0) {
        setMatches([]);
        setLoading(false);
        return;
      }

      const loadoutIds = loadouts.map(l => l.id);
      const loadoutMap = Object.fromEntries(loadouts.map(l => [l.id, l.ac_name]));

      // Get all matches involving this user's loadouts
      const allMatches = await pb.collection('matches').getFullList({
        filter: `challenger_loadout ~ "${loadoutIds.join(',')}" || defender_loadout ~ "${loadoutIds.join(',')}"`,
        sort: '-created',
        requestKey: null,
      });

      // Enrich matches with opponent names and result
      const enriched = allMatches.map(m => {
        const isChallenger = loadoutIds.includes(m.challenger_loadout);
        const myLoadoutId = isChallenger ? m.challenger_loadout : m.defender_loadout;
        const opponentLoadoutId = isChallenger ? m.defender_loadout : m.challenger_loadout;
        
        return {
          ...m,
          my_loadout: loadoutMap[myLoadoutId] || myLoadoutId,
          opponent_loadout: loadoutMap[opponentLoadoutId] || opponentLoadoutId,
          is_challenger: isChallenger,
          result: m.status === 'completed' 
            ? (m.winner === myLoadoutId ? 'WIN' : m.winner === 'draw' ? 'DRAW' : 'LOSS')
            : null,
        };
      });

      setMatches(enriched);
    } catch (err) {
      console.error('[MatchHistoryPage] load error:', err);
    } finally {
      setLoading(false);
    }
  }

  // Filter matches
  const filtered = matches.filter(m => {
    if (filter === 'all') return true;
    if (filter === 'completed') return m.status === 'completed';
    if (filter === 'pending') return ['queued', 'running'].includes(m.status);
    return true;
  });

  // Sort matches
  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'date') {
      return new Date(b.created || b.date) - new Date(a.created || a.date);
    }
    if (sortBy === 'opponent') {
      return a.opponent_loadout.localeCompare(b.opponent_loadout);
    }
    if (sortBy === 'result') {
      const resultOrder = { WIN: 0, DRAW: 1, LOSS: 2 };
      const ra = resultOrder[a.result] ?? 3;
      const rb = resultOrder[b.result] ?? 3;
      return ra - rb;
    }
    return 0;
  });

  // Statistics
  const stats = {
    total: matches.filter(m => m.status === 'completed').length,
    wins: matches.filter(m => m.result === 'WIN').length,
    losses: matches.filter(m => m.result === 'LOSS').length,
    draws: matches.filter(m => m.result === 'DRAW').length,
    winRate: matches.filter(m => m.status === 'completed').length > 0
      ? Math.round((matches.filter(m => m.result === 'WIN').length / matches.filter(m => m.status === 'completed').length) * 100)
      : 0,
  };

  if (loading) {
    return (
      <section className="glass-panel" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'var(--c-dark-silver)', fontSize: '0.7rem', letterSpacing: '2px' }}>LOADING MATCH HISTORY...</p>
      </section>
    );
  }

  return (
    <section className="glass-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflowY: 'auto', gap: '1.5rem' }}>
      <h2 className="title-header" style={{ color: 'var(--c-cyan-accent)', border: 'none', margin: 0 }}>
        MATCH HISTORY
      </h2>

      {/* Statistics */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
        gap: '1rem',
        padding: '1rem',
        background: 'rgba(0,0,0,0.3)',
        border: '1px solid var(--c-slate-black)',
        borderRadius: '4px',
      }}>
        <div>
          <div style={{ fontSize: '0.5rem', letterSpacing: '2px', color: 'var(--c-steel-blue)' }}>TOTAL MATCHES</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--c-off-white)' }}>{stats.total}</div>
        </div>
        <div>
          <div style={{ fontSize: '0.5rem', letterSpacing: '2px', color: 'var(--c-steel-blue)' }}>WINS</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#4caf50' }}>{stats.wins}</div>
        </div>
        <div>
          <div style={{ fontSize: '0.5rem', letterSpacing: '2px', color: 'var(--c-steel-blue)' }}>LOSSES</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#f44336' }}>{stats.losses}</div>
        </div>
        <div>
          <div style={{ fontSize: '0.5rem', letterSpacing: '2px', color: 'var(--c-steel-blue)' }}>DRAWS</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#ff9800' }}>{stats.draws}</div>
        </div>
        <div>
          <div style={{ fontSize: '0.5rem', letterSpacing: '2px', color: 'var(--c-steel-blue)' }}>WIN RATE</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--c-battery-blue)' }}>{stats.winRate}%</div>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            onClick={() => setFilter('all')}
            className={`btn-quantum ${filter === 'all' ? 'active' : ''}`}
            style={{
              fontSize: '0.55rem',
              padding: '0.3rem 0.6rem',
              borderColor: filter === 'all' ? 'var(--c-battery-blue)' : 'var(--c-slate-black)',
              color: filter === 'all' ? 'var(--c-battery-blue)' : 'var(--c-dark-silver)',
            }}
          >
            ALL
          </button>
          <button
            onClick={() => setFilter('completed')}
            className={`btn-quantum ${filter === 'completed' ? 'active' : ''}`}
            style={{
              fontSize: '0.55rem',
              padding: '0.3rem 0.6rem',
              borderColor: filter === 'completed' ? 'var(--c-battery-blue)' : 'var(--c-slate-black)',
              color: filter === 'completed' ? 'var(--c-battery-blue)' : 'var(--c-dark-silver)',
            }}
          >
            COMPLETED
          </button>
          <button
            onClick={() => setFilter('pending')}
            className={`btn-quantum ${filter === 'pending' ? 'active' : ''}`}
            style={{
              fontSize: '0.55rem',
              padding: '0.3rem 0.6rem',
              borderColor: filter === 'pending' ? 'var(--c-battery-blue)' : 'var(--c-slate-black)',
              color: filter === 'pending' ? 'var(--c-battery-blue)' : 'var(--c-dark-silver)',
            }}
          >
            PENDING
          </button>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', marginLeft: 'auto' }}>
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value)}
            style={{
              fontSize: '0.55rem',
              padding: '0.3rem 0.6rem',
              background: 'var(--c-black)',
              color: 'var(--c-dark-silver)',
              border: '1px solid var(--c-slate-black)',
              letterSpacing: '1px',
            }}
          >
            <option value="date">SORT: DATE</option>
            <option value="opponent">SORT: OPPONENT</option>
            <option value="result">SORT: RESULT</option>
          </select>
        </div>
      </div>

      {/* Match List */}
      {sorted.length === 0 ? (
        <p style={{ color: 'var(--c-steel-blue)', fontSize: '0.65rem', letterSpacing: '1px' }}>
          No matches found.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {sorted.map(m => (
            <MatchCard key={m.id} match={m} />
          ))}
        </div>
      )}
    </section>
  );
}

function MatchCard({ match }) {
  const statusColor = STATUS_COLOR[match.status] || '#9e9e9e';
  const statusLabel = STATUS_LABEL[match.status] || match.status.toUpperCase();
  
  const resultColor = match.result === 'WIN' ? '#4caf50' : match.result === 'LOSS' ? '#f44336' : match.result === 'DRAW' ? '#ff9800' : 'var(--c-dark-silver)';

  return (
    <div style={{
      padding: '0.75rem 1rem',
      background: 'rgba(255,255,255,0.03)',
      border: '1px solid var(--c-slate-black)',
      borderRadius: '3px',
      display: 'flex',
      flexDirection: 'column',
      gap: '0.5rem',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{
            fontSize: '0.4rem',
            letterSpacing: '2px',
            padding: '0.15rem 0.4rem',
            background: `${statusColor}20`,
            color: statusColor,
            border: `1px solid ${statusColor}`,
            borderRadius: '2px',
          }}>
            {statusLabel}
          </span>
          {match.result && (
            <span style={{
              fontSize: '0.55rem',
              fontWeight: 700,
              color: resultColor,
              letterSpacing: '1px',
            }}>
              {match.result}
            </span>
          )}
          <span style={{ fontSize: '0.5rem', color: 'var(--c-steel-blue)' }}>
            {match.created || match.date ? new Date(match.created || match.date).toLocaleDateString() : '—'}
          </span>
        </div>
        {match.replay_url && (
          <a
            href={match.replay_url}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              fontSize: '0.4rem',
              letterSpacing: '2px',
              color: 'var(--c-battery-blue)',
              textDecoration: 'none',
            }}
          >
            ▶ WATCH REPLAY
          </a>
        )}
      </div>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--c-off-white)', fontWeight: 500 }}>
            {match.my_loadout?.toUpperCase() || 'UNKNOWN'}
          </span>
          <span style={{ fontSize: '0.65rem', color: 'var(--c-steel-blue)' }}>
            {match.is_challenger ? 'CHALLENGED' : 'DEFENDED AGAINST'}
          </span>
          <span style={{ fontSize: '0.7rem', color: 'var(--c-off-white)', fontWeight: 500 }}>
            {match.opponent_loadout?.toUpperCase() || 'UNKNOWN'}
          </span>
        </div>
        {match.bracket_round && (
          <span style={{
            fontSize: '0.45rem',
            letterSpacing: '1px',
            color: 'var(--c-steel-blue)',
          }}>
            ROUND {match.bracket_round}
          </span>
        )}
      </div>

      {match.error_msg && (
        <div style={{
          fontSize: '0.4rem',
          color: 'var(--c-cherry-red)',
          letterSpacing: '1px',
        }}>
          ERROR: {match.error_msg}
        </div>
      )}
    </div>
  );
}
