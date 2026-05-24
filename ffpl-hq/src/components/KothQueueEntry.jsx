// KothQueueEntry — UI for players to join a KOTH queue for a specific event.
// Shows join button, current queue position (if already joined), and lockout status.

import { useState, useEffect } from 'react';
import { pb } from '../lib/pb.js';
import { useOutletContext } from 'react-router-dom';

export function KothQueueEntry({ eventId }) {
  const { user } = useOutletContext();
  const [loading, setLoading] = useState(false);
  const [myEntry, setMyEntry] = useState(null);
  const [msg, setMsg] = useState('');

  // Check if user is already in queue on mount
  useEffect(() => {
    checkMyEntry();
  }, [eventId, user]);

  async function checkMyEntry() {
    if (!user || !eventId) return;
    try {
      const entry = await pb.collection('koth_queue').getFirstListItem(
        `event_id = '${eventId}' && pilot_id = '${user.id}'`,
        { requestKey: null }
      ).catch(() => null);
      setMyEntry(entry);
    } catch (err) {
      console.error('[KothQueueEntry] check error:', err);
    }
  }

  async function handleJoinQueue() {
    if (!user || !eventId) return;
    setLoading(true);
    setMsg('');
    try {
      // Get user's loadouts
      const loadouts = await pb.collection('ac_loadouts').getFullList({
        filter: `owner_id = '${user.id}'`,
        requestKey: null,
      });

      if (loadouts.length === 0) {
        setMsg('✗ No loadouts found. Sync your garage first.');
        setLoading(false);
        return;
      }

      // Use the first loadout (could add loadout selector later)
      const loadout = loadouts[0];

      // Check if already in queue
      const existing = await pb.collection('koth_queue').getFirstListItem(
        `event_id = '${eventId}' && pilot_id = '${user.id}'`,
        { requestKey: null }
      ).catch(() => null);

      if (existing) {
        setMyEntry(existing);
        setMsg('✓ Already in queue');
        setLoading(false);
        return;
      }

      // Call API endpoint to join queue
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8091';
      const apiResp = await fetch(`${apiUrl}/api/koth/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_id: eventId,
          loadout_id: loadout.id,
          pilot_id: user.id,
        }),
      });

      if (!apiResp.ok) {
        const j = await apiResp.json().catch(() => ({}));
        setMsg('✗ ' + (j.error || 'Failed to join queue'));
        setLoading(false);
        return;
      }

      const result = await apiResp.json();
      setMyEntry({
        event_id: eventId,
        loadout_id: loadout.id,
        pilot_id: user.id,
        position: result.position,
        status: 'waiting',
        attempts_used: 0,
      });
      setMsg('✓ Joined queue at position ' + result.position);
    } catch (err) {
      console.error('[KothQueueEntry] join error:', err);
      setMsg('✗ ' + (err.message || 'Failed to join queue'));
    } finally {
      setLoading(false);
    }
  }

  async function handleLeaveQueue() {
    if (!myEntry) return;
    setLoading(true);
    setMsg('');
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8091';
      const apiResp = await fetch(`${apiUrl}/api/koth/leave`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entry_id: myEntry.id }),
      });

      if (!apiResp.ok) {
        const j = await apiResp.json().catch(() => ({}));
        setMsg('✗ ' + (j.error || 'Failed to leave queue'));
        setLoading(false);
        return;
      }

      setMyEntry(null);
      setMsg('✓ Left queue');
    } catch (err) {
      console.error('[KothQueueEntry] leave error:', err);
      setMsg('✗ ' + (err.message || 'Failed to leave queue'));
    } finally {
      setLoading(false);
    }
  }

  // Check entry on mount
  useState(() => {
    checkMyEntry();
  });

  if (!eventId) {
    return (
      <div style={{ padding: '1rem', border: '1px solid var(--c-slate-black)', borderRadius: '4px', background: 'rgba(0,0,0,0.3)' }}>
        <span style={{ fontSize: '0.5rem', color: 'var(--c-dark-silver)' }}>No event selected</span>
      </div>
    );
  }

  if (!user) {
    return (
      <div style={{ padding: '1rem', border: '1px solid var(--c-slate-black)', borderRadius: '4px', background: 'rgba(0,0,0,0.3)' }}>
        <span style={{ fontSize: '0.5rem', color: 'var(--c-dark-silver)' }}>Sign in to join KOTH queue</span>
      </div>
    );
  }

  const isLockedOut = myEntry?.status === 'locked_out';
  const isActive = myEntry?.status === 'active';
  const isEliminated = myEntry?.status === 'eliminated';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <span style={{ fontSize: '0.45rem', letterSpacing: '3px', color: '#ffd700' }}>
        ♛ JOIN KOTH QUEUE
      </span>

      {msg && (
        <div style={{
          fontSize: '0.5rem',
          color: msg.startsWith('✓') ? '#4caf50' : 'var(--c-cherry-red)',
          letterSpacing: '1px',
        }}>
          {msg}
        </div>
      )}

      {myEntry ? (
        <div style={{
          padding: '0.75rem',
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid var(--c-slate-black)',
          borderRadius: '4px',
        }}>
          <div style={{ fontSize: '0.55rem', color: 'var(--c-dark-silver)', marginBottom: '0.5rem' }}>
            Your Status: <span style={{ color: isActive ? '#ffd700' : isLockedOut ? 'var(--c-cherry-red)' : isEliminated ? 'var(--c-dark-silver)' : 'var(--c-light-silver)', fontWeight: 700 }}>
              {myEntry.status.toUpperCase().replace('_', ' ')}
            </span>
          </div>
          <div style={{ fontSize: '0.5rem', color: 'var(--c-dark-silver)', marginBottom: '0.5rem' }}>
            Position: {myEntry.position}
          </div>
          <div style={{ fontSize: '0.5rem', color: 'var(--c-dark-silver)', marginBottom: '0.5rem' }}>
            Attempts Used: {myEntry.attempts_used || 0}
          </div>
          {myEntry.locked_until && (
            <div style={{ fontSize: '0.5rem', color: 'var(--c-cherry-red)' }}>
              Locked until: {new Date(myEntry.locked_until).toLocaleString()}
            </div>
          )}
          {!isLockedOut && !isEliminated && (
            <button
              onClick={handleLeaveQueue}
              disabled={loading}
              style={{
                marginTop: '0.5rem',
                fontSize: '0.5rem',
                padding: '0.3rem 0.6rem',
                background: 'transparent',
                border: '1px solid var(--c-cherry-red)',
                color: 'var(--c-cherry-red)',
                cursor: loading ? 'default' : 'pointer',
                opacity: loading ? 0.5 : 1,
              }}
            >
              {loading ? '...' : 'LEAVE QUEUE'}
            </button>
          )}
        </div>
      ) : (
        <button
          onClick={handleJoinQueue}
          disabled={loading}
          className="btn-quantum"
          style={{
            fontSize: '0.55rem',
            padding: '0.5rem 1rem',
            borderColor: '#ffd700',
            color: '#ffd700',
            opacity: loading ? 0.5 : 1,
          }}
        >
          {loading ? '...' : 'JOIN QUEUE'}
        </button>
      )}
    </div>
  );
}
