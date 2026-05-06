// EventHoldingsLog — holdings timeline table for a given event_id.
// Shows all mode_contexts (crown / ball / fortress) together.

import { useState, useEffect } from 'react';
import { pb } from '../lib/pb.js';

const CTX_COLOR = {
  crown:   '#ffd700',
  ball:    'var(--c-ice-blue)',
  fortress:'#ff6b35',
};

const CTX_GLYPH = {
  crown:   '♛',
  ball:    '◎',
  fortress:'⬡',
};

const XFER_COLOR = {
  match_loss:      'var(--c-cherry-red)',
  timeout:         '#ff9800',
  forfeit:         'var(--c-dark-silver)',
  event_end:       'var(--c-ice-blue)',
  initial_grant:   '#4caf50',
  match_win_retain:'#4caf50',
};

export function EventHoldingsLog({ eventId, contextFilter, pilotId }) {
  const [holdings, setHoldings] = useState([]);
  const [loading,  setLoading]  = useState(true);

  async function fetchHoldings() {
    if (!eventId && !pilotId) { setLoading(false); return; }
    try {
      const parts = [];
      if (eventId)   parts.push(`event_id = '${eventId}'`);
      if (pilotId)   parts.push(`holder_id = '${pilotId}'`);
      if (contextFilter) parts.push(`mode_context = '${contextFilter}'`);
      const filter = parts.join(' && ');
      const records = await pb.collection('event_holdings').getFullList({
        filter,
        sort:       '-held_from',
        requestKey: null,
      });
      setHoldings(records);
    } catch (err) {
      if (!err.isAbort) console.error('[EventHoldingsLog]', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    fetchHoldings();
    pb.collection('event_holdings').subscribe('*', fetchHoldings);
    return () => pb.collection('event_holdings').unsubscribe('*');
  }, [eventId, contextFilter, pilotId]);

  if (!eventId && !pilotId) return null;

  const fmtTime = ts => ts ? new Date(ts).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }) : '—';

  const cellStyle = { fontSize: '0.43rem', padding: '0.3rem 0.5rem', letterSpacing: '1px', color: 'var(--c-light-silver)' };
  const headStyle = { ...cellStyle, fontSize: '0.38rem', letterSpacing: '2px', color: 'var(--c-dark-silver)', background: 'rgba(255,255,255,0.02)' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <span style={{ fontSize: '0.45rem', letterSpacing: '3px', color: 'var(--c-dark-silver)' }}>
        HOLDINGS LOG
      </span>

      {loading ? (
        <span style={{ fontSize: '0.45rem', color: 'var(--c-dark-silver)' }}>loading…</span>
      ) : holdings.length === 0 ? (
        <span style={{ fontSize: '0.45rem', color: 'var(--c-dark-silver)' }}>No holdings recorded</span>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid var(--c-slate-black)' }}>
            <thead>
              <tr>
                {!contextFilter && <th style={{ ...headStyle, textAlign: 'left' }}>CTX</th>}
                <th style={{ ...headStyle, textAlign: 'left' }}>HOLDER</th>
                <th style={{ ...headStyle, textAlign: 'left' }}>FROM</th>
                <th style={{ ...headStyle, textAlign: 'left' }}>UNTIL</th>
                <th style={{ ...headStyle, textAlign: 'right' }}>SEC</th>
                <th style={{ ...headStyle, textAlign: 'right' }}>EQS</th>
                <th style={{ ...headStyle, textAlign: 'left' }}>TRANSFER</th>
              </tr>
            </thead>
            <tbody>
              {holdings.map(h => {
                const ctx = h.mode_context;
                const isOpen = !h.held_until;
                return (
                  <tr key={h.id} style={{ borderTop: '1px solid var(--c-slate-black)', background: isOpen ? 'rgba(255,255,255,0.03)' : 'transparent' }}>
                    {!contextFilter && (
                      <td style={{ ...cellStyle, textAlign: 'left', color: CTX_COLOR[ctx] || 'var(--c-dark-silver)' }}>
                        {CTX_GLYPH[ctx] || ctx}
                      </td>
                    )}
                    <td style={{ ...cellStyle, textAlign: 'left', fontWeight: isOpen ? 700 : 400, color: isOpen ? (CTX_COLOR[ctx] || 'var(--c-ice-blue)') : 'var(--c-light-silver)' }}>
                      {isOpen && <span style={{ marginRight: '0.3rem' }}>●</span>}
                      {(h.holder_id || '?').toUpperCase()}
                    </td>
                    <td style={{ ...cellStyle, textAlign: 'left' }}>{fmtTime(h.held_from)}</td>
                    <td style={{ ...cellStyle, textAlign: 'left', color: isOpen ? '#4caf50' : 'var(--c-dark-silver)' }}>
                      {isOpen ? 'ACTIVE' : fmtTime(h.held_until)}
                    </td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>{h.duration_seconds ?? '—'}</td>
                    <td style={{ ...cellStyle, textAlign: 'right', color: 'var(--c-battery-blue)' }}>
                      {h.eqs_at_transfer ?? '—'}
                    </td>
                    <td style={{ ...cellStyle, textAlign: 'left', color: XFER_COLOR[h.transfer_type] || 'var(--c-dark-silver)' }}>
                      {(h.transfer_type || '—').replace(/_/g, ' ').toUpperCase()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
