// PrizePoolWidget — QRL address, template, totals, sponsor badge tiers.
// Reads prize_pools and sponsor_badges for a given event_id.

import { useState, useEffect } from 'react';
import { pb } from '../lib/pb.js';
import { formatShors, shorToQRL } from '../lib/shors.js';

const TIER_COLOR = {
  bronze:   '#cd7f32',
  silver:   'var(--c-light-silver)',
  gold:     '#ffd700',
  platinum: 'var(--c-ice-blue)',
};

const TEMPLATE_LABEL = {
  competitive:        'COMPETITIVE',
  participatory:      'PARTICIPATORY',
  lottery:            'LOTTERY',
  winner_takes_all:   'WINNER TAKES ALL',
  decay_split:        'DECAY SPLIT',
};

const STATUS_COLOR = {
  open:        '#4caf50',
  locked:      '#ff9800',
  distributed: 'var(--c-ice-blue)',
  cancelled:   'var(--c-cherry-red)',
};

export function PrizePoolWidget({ eventId }) {
  const [pool,    setPool]    = useState(null);
  const [badges,  setBadges]  = useState([]);
  const [loading, setLoading] = useState(true);

  async function fetchData() {
    if (!eventId) { setLoading(false); return; }
    try {
      const [poolList, badgeList] = await Promise.all([
        pb.collection('prize_pools').getFullList({
          filter: `event_id = '${eventId}'`,
          requestKey: null,
        }),
        pb.collection('sponsor_badges').getFullList({
          filter: `event_id = '${eventId}'`,
          sort:   '-amount_quanta',
          requestKey: null,
        }),
      ]);
      setPool(poolList[0] ?? null);
      setBadges(badgeList);
    } catch (err) {
      if (!err.isAbort) console.error('[PrizePoolWidget]', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    fetchData();
    pb.collection('prize_pools').subscribe('*', fetchData);
    pb.collection('sponsor_badges').subscribe('*', fetchData);
    return () => {
      pb.collection('prize_pools').unsubscribe('*');
      pb.collection('sponsor_badges').unsubscribe('*');
    };
  }, [eventId]);

  if (!eventId) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <span style={{ fontSize: '0.45rem', letterSpacing: '3px', color: '#ffd700' }}>
        ◈ PRIZE POOL
      </span>

      {loading ? (
        <span style={{ fontSize: '0.45rem', color: 'var(--c-dark-silver)' }}>loading…</span>
      ) : !pool ? (
        <span style={{ fontSize: '0.45rem', color: 'var(--c-dark-silver)' }}>No prize pool configured</span>
      ) : (
        <>
          {/* Main info row */}
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '1.2rem',
            border: '1px solid var(--c-slate-black)',
            borderRadius: 4,
            padding: '0.6rem 0.9rem',
            background: 'rgba(255,215,0,0.03)',
          }}>
            <Stat label="STATUS" value={(pool.status || 'open').toUpperCase()} color={STATUS_COLOR[pool.status] || '#4caf50'} />
            <Stat label="TEMPLATE" value={TEMPLATE_LABEL[pool.template] || pool.template?.toUpperCase() || '—'} />
            <Stat label="TOTAL DONATED" value={formatShors(pool.total_donated ?? 0)} color="#ffd700" />
            <Stat label="DISTRIBUTED" value={formatShors(pool.distributed ?? 0)} color={pool.distributed > 0 ? 'var(--c-ice-blue)' : 'var(--c-dark-silver)'} />
            {pool.distribution_mode && (
              <Stat label="DIST MODE" value={TEMPLATE_LABEL[pool.distribution_mode] || pool.distribution_mode.toUpperCase()} color="var(--c-battery-blue)" />
            )}
            {pool.qrl_address && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                <span style={{ fontSize: '0.38rem', letterSpacing: '2px', color: 'var(--c-dark-silver)' }}>QRL ADDRESS</span>
                <span style={{ fontSize: '0.4rem', color: 'var(--c-battery-blue)', fontFamily: 'monospace', wordBreak: 'break-all', maxWidth: '220px' }}>
                  {pool.qrl_address}
                </span>
              </div>
            )}
          </div>

          {/* Sponsor badges */}
          {badges.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <span style={{ fontSize: '0.4rem', letterSpacing: '3px', color: 'var(--c-dark-silver)' }}>SPONSORS</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                {badges.map(b => (
                  <div key={b.id} style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    border: `1px solid ${TIER_COLOR[b.tier] || 'var(--c-slate-black)'}`,
                    borderRadius: 3,
                    padding: '0.2rem 0.5rem',
                    background: `${TIER_COLOR[b.tier] || '#888'}11`,
                  }}>
                    <span style={{ fontSize: '0.38rem', color: TIER_COLOR[b.tier] || 'var(--c-dark-silver)', letterSpacing: '2px', fontWeight: 700 }}>
                      {b.tier.toUpperCase()}
                    </span>
                    <span style={{ fontSize: '0.4rem', color: 'var(--c-light-silver)', letterSpacing: '1px' }}>
                      {b.donor_handle || 'ANON'}
                    </span>
                    <span style={{ fontSize: '0.38rem', color: 'var(--c-dark-silver)' }} title={shorToQRL(b.amount_quanta)}>
                      {formatShors(b.amount_quanta)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Stat({ label, value, color }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
      <span style={{ fontSize: '0.38rem', letterSpacing: '2px', color: 'var(--c-dark-silver)' }}>{label}</span>
      <span style={{ fontSize: '0.55rem', letterSpacing: '1px', color: color || 'var(--c-light-silver)', fontWeight: 600 }}>{value}</span>
    </div>
  );
}
