// KothQueuePanel — live koth_queue table for a given event_id.
// Shows: position, ac name (via ac_loadouts expand), status, attempts, locked_until.

import { useState, useEffect } from 'react';
import { pb } from '../lib/pb.js';

const STATUS_COLOR = {
  waiting:     'var(--c-light-silver)',
  active:      '#ffd700',
  eliminated:  'var(--c-dark-silver)',
  locked_out:  'var(--c-cherry-red)',
  champion:    '#4caf50',
};

export function KothQueuePanel({ eventId }) {
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);

  async function fetchQueue() {
    if (!eventId) { setLoading(false); return; }
    try {
      const records = await pb.collection('koth_queue').getFullList({
        filter: `event_id = '${eventId}'`,
        sort:   'position',
        expand: 'loadout_id',
        requestKey: null,
      });
      setQueue(records);
    } catch (err) {
      if (!err.isAbort) console.error('[KothQueuePanel]', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    fetchQueue();
    pb.collection('koth_queue').subscribe('*', fetchQueue);
    return () => pb.collection('koth_queue').unsubscribe('*');
  }, [eventId]);

  if (!eventId) return null;

  const cellStyle = {
    fontSize: '0.45rem',
    letterSpacing: '1px',
    padding: '0.3rem 0.5rem',
    color: 'var(--c-light-silver)',
  };

  const headerStyle = {
    ...cellStyle,
    color: 'var(--c-dark-silver)',
    fontSize: '0.4rem',
    letterSpacing: '2px',
    background: 'rgba(255,255,255,0.02)',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <span style={{ fontSize: '0.45rem', letterSpacing: '3px', color: '#ffd700' }}>
        ♛ KING OF THE HILL QUEUE
      </span>

      {loading ? (
        <span style={{ fontSize: '0.45rem', color: 'var(--c-dark-silver)' }}>loading…</span>
      ) : queue.length === 0 ? (
        <span style={{ fontSize: '0.45rem', color: 'var(--c-dark-silver)' }}>No entries</span>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid var(--c-slate-black)', borderRadius: 3 }}>
          <thead>
            <tr>
              <th style={{ ...headerStyle, textAlign: 'left' }}>POS</th>
              <th style={{ ...headerStyle, textAlign: 'left' }}>AC NAME</th>
              <th style={{ ...headerStyle, textAlign: 'left' }}>STATUS</th>
              <th style={{ ...headerStyle, textAlign: 'right' }}>ATTEMPTS</th>
              <th style={{ ...headerStyle, textAlign: 'left' }}>LOCKED UNTIL</th>
            </tr>
          </thead>
          <tbody>
            {queue.map(entry => {
              const acName = entry.expand?.loadout_id?.ac_name || entry.loadout_id;
              const color = STATUS_COLOR[entry.status] || 'var(--c-light-silver)';
              const lockedUntil = entry.locked_until
                ? new Date(entry.locked_until).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })
                : '—';
              return (
                <tr key={entry.id} style={{ borderTop: '1px solid var(--c-slate-black)' }}>
                  <td style={{ ...cellStyle, color: 'var(--c-dark-silver)', textAlign: 'left' }}>
                    {entry.position ?? '—'}
                  </td>
                  <td style={{ ...cellStyle, color: entry.status === 'active' ? '#ffd700' : 'var(--c-light-silver)', textAlign: 'left', fontWeight: entry.status === 'active' ? 700 : 400 }}>
                    {entry.status === 'active' && <span style={{ marginRight: '0.3rem' }}>♛</span>}
                    {acName.toUpperCase()}
                  </td>
                  <td style={{ ...cellStyle, color, textAlign: 'left', letterSpacing: '2px' }}>
                    {entry.status.toUpperCase().replace('_', ' ')}
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    {entry.attempts_used ?? 0}
                  </td>
                  <td style={{ ...cellStyle, color: entry.status === 'locked_out' ? 'var(--c-cherry-red)' : 'var(--c-dark-silver)', textAlign: 'left' }}>
                    {lockedUntil}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
