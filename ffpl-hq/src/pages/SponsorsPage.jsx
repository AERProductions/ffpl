import { useState, useEffect } from 'react';
import { pb } from '../lib/pb.js';

export function SponsorsPage() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    loadApplications();
  }, []);

  async function loadApplications() {
    try {
      const resp = await fetch('http://127.0.0.1:8091/admin/sponsor/pending', {
        headers: { 'X-FFPL-Admin-Key': localStorage.getItem('ffpl_admin_key') || '' },
      });
      if (!resp.ok) throw new Error('Failed to load applications');
      const data = await resp.json();
      setApplications(data.items || []);
    } catch (err) {
      console.error('[SponsorsPage] load error:', err);
      setMsg('ERROR: ' + err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDecision(appId, status) {
    setProcessing(appId);
    setMsg('');
    try {
      const resp = await fetch(`http://127.0.0.1:8091/admin/sponsor/${appId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-FFPL-Admin-Key': localStorage.getItem('ffpl_admin_key') || '',
        },
        body: JSON.stringify({ status, reason: status === 'approved' ? 'Approved by admin' : 'Rejected by admin' }),
      });
      if (!resp.ok) throw new Error('Failed to update application');
      setMsg(status === 'approved' ? 'Application approved.' : 'Application rejected.');
      loadApplications();
    } catch (err) {
      console.error('[SponsorsPage] decision error:', err);
      setMsg('ERROR: ' + err.message);
    } finally {
      setProcessing(null);
    }
  }

  return (
    <section className="glass-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
      <h2 className="title-header" style={{ color: 'var(--c-white)', border: 'none', marginBottom: '1.25rem' }}>
        SPONSORSHIP APPLICATIONS
      </h2>

      {msg && (
        <div style={{
          padding: '0.3rem 0.6rem', borderRadius: '3px', fontSize: '0.55rem', letterSpacing: '1px', marginBottom: '1rem',
          color: msg.startsWith('ERROR') ? 'var(--c-cherry-red)' : '#4caf50',
          background: msg.startsWith('ERROR') ? 'rgba(220,50,50,0.1)' : 'rgba(76,175,80,0.1)',
          border: `1px solid ${msg.startsWith('ERROR') ? 'var(--c-cherry-red)' : '#4caf50'}`,
        }}>{msg}</div>
      )}

      {loading ? (
        <p style={{ color: 'var(--c-dark-silver)', fontSize: '0.7rem', letterSpacing: '2px' }}>LOADING...</p>
      ) : applications.length === 0 ? (
        <p style={{ color: 'var(--c-slate-black)', fontSize: '0.55rem', letterSpacing: '1px' }}>No pending applications.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {applications.map(app => (
            <div key={app.id} style={{
              padding: '0.5rem 0.75rem',
              background: 'rgba(255,255,255,0.03)', borderRadius: 3,
              display: 'flex', flexDirection: 'column', gap: '0.3rem',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--c-ice-blue)', fontWeight: 'bold', fontSize: '0.65rem' }}>
                  {app.tier?.toUpperCase() || 'BRONZE'}
                </span>
                <span style={{ color: 'var(--c-dark-silver)', fontSize: '0.45rem' }}>
                  {new Date(app.created).toLocaleDateString()}
                </span>
              </div>
              <div style={{ color: 'var(--c-white)', fontSize: '0.55rem' }}>
                Pilot ID: {app.pilot_id}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.2rem' }}>
                <button
                  onClick={() => handleDecision(app.id, 'approved')}
                  disabled={processing === app.id}
                  className="btn-quantum"
                  style={{
                    fontSize: '0.4rem', padding: '0.15rem 0.5rem',
                    opacity: processing === app.id ? 0.5 : 1,
                    cursor: processing === app.id ? 'wait' : 'pointer',
                  }}
                >
                  {processing === app.id ? '...' : 'APPROVE'}
                </button>
                <button
                  onClick={() => handleDecision(app.id, 'rejected')}
                  disabled={processing === app.id}
                  className="btn-quantum"
                  style={{
                    fontSize: '0.4rem', padding: '0.15rem 0.5rem',
                    background: 'var(--c-cherry-red)',
                    opacity: processing === app.id ? 0.5 : 1,
                    cursor: processing === app.id ? 'wait' : 'pointer',
                  }}
                >
                  {processing === app.id ? '...' : 'REJECT'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
