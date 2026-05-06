// CtvipBallTracker — current ball holder card + holdings history.
// Reads event_holdings where event_id = props.eventId AND mode_context = 'ball'.

import { useState, useEffect } from 'react';
import { pb } from '../lib/pb.js';

const XFER_COLOR = {
  match_loss:      'var(--c-cherry-red)',
  timeout:         '#ff9800',
  forfeit:         'var(--c-dark-silver)',
  event_end:       'var(--c-ice-blue)',
  initial_grant:   '#4caf50',
  match_win_retain:'#4caf50',
};

export function CtvipBallTracker({ eventId }) {
  const [holdings, setHoldings] = useState([]);
  const [loading,  setLoading]  = useState(true);

  async function fetchHoldings() {
    if (!eventId) { setLoading(false); return; }
    try {
      const records = await pb.collection('event_holdings').getFullList({
        filter:     `event_id = '${eventId}' && mode_context = 'ball'`,
        sort:       '-held_from',
        requestKey: null,
      });
      setHoldings(records);
    } catch (err) {
      if (!err.isAbort) console.error('[CtvipBallTracker]', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    fetchHoldings();
    pb.collection('event_holdings').subscribe('*', fetchHoldings);
    return () => pb.collection('event_holdings').unsubscribe('*');
  }, [eventId]);

  if (!eventId) return null;

  const current = holdings.find(h => !h.held_until);
  const history = holdings.filter(h => !!h.held_until);

  const fmtTime = ts => ts ? new Date(ts).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }) : '—';

  const cellStyle = { fontSize: '0.45rem', padding: '0.3rem 0.5rem', letterSpacing: '1px', color: 'var(--c-light-silver)' };
  const headStyle = { ...cellStyle, fontSize: '0.4rem', letterSpacing: '2px', color: 'var(--c-dark-silver)', background: 'rgba(255,255,255,0.02)' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <span style={{ fontSize: '0.45rem', letterSpacing: '3px', color: 'var(--c-ice-blue)' }}>
        ◎ CAPTURE THE VIP — BALL STATUS
      </span>

      {loading ? (
        <span style={{ fontSize: '0.45rem', color: 'var(--c-dark-silver)' }}>loading…</span>
      ) : (
        <>
          {/* Current holder card */}
          <div style={{
            border: `1px solid ${current ? 'var(--c-ice-blue)' : 'var(--c-slate-black)'}`,
            borderRadius: 4,
            padding: '0.6rem 0.9rem',
            background: current ? 'rgba(100,180,255,0.04)' : 'rgba(255,255,255,0.02)',
          }}>
            <div style={{ fontSize: '0.4rem', letterSpacing: '3px', color: 'var(--c-dark-silver)', marginBottom: '0.3rem' }}>
              CURRENT BALL HOLDER
            </div>
            {current ? (
              <>
                <div style={{ fontSize: '0.75rem', letterSpacing: '2px', color: 'var(--c-ice-blue)', fontWeight: 700 }}>
                  {(current.holder_id || '?').toUpperCase()}
                </div>
                <div style={{ fontSize: '0.4rem', color: 'var(--c-dark-silver)', marginTop: '0.2rem' }}>
                  held since {fmtTime(current.held_from)}
                  {current.eqs_at_transfer != null && (
                    <span style={{ marginLeft: '0.8rem', color: 'var(--c-battery-blue)' }}>
                      EQS at transfer: {current.eqs_at_transfer}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <span style={{ fontSize: '0.5rem', color: 'var(--c-dark-silver)' }}>Ball not yet assigned</span>
            )}
          </div>

          {/* History table */}
          {history.length > 0 && (
            <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid var(--c-slate-black)' }}>
              <thead>
                <tr>
                  <th style={{ ...headStyle, textAlign: 'left' }}>HOLDER</th>
                  <th style={{ ...headStyle, textAlign: 'left' }}>FROM</th>
                  <th style={{ ...headStyle, textAlign: 'left' }}>UNTIL</th>
                  <th style={{ ...headStyle, textAlign: 'right' }}>SEC</th>
                  <th style={{ ...headStyle, textAlign: 'left' }}>TRANSFER</th>
                </tr>
              </thead>
              <tbody>
                {history.map(h => (
                  <tr key={h.id} style={{ borderTop: '1px solid var(--c-slate-black)' }}>
                    <td style={{ ...cellStyle, textAlign: 'left' }}>{(h.holder_id || '?').toUpperCase()}</td>
                    <td style={{ ...cellStyle, textAlign: 'left' }}>{fmtTime(h.held_from)}</td>
                    <td style={{ ...cellStyle, textAlign: 'left' }}>{fmtTime(h.held_until)}</td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>{h.duration_seconds ?? '—'}</td>
                    <td style={{ ...cellStyle, textAlign: 'left', color: XFER_COLOR[h.transfer_type] || 'var(--c-dark-silver)' }}>
                      {(h.transfer_type || '—').replace(/_/g, ' ').toUpperCase()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  );
}
