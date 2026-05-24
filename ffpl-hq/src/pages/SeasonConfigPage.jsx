import { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { pb } from '../lib/pb.js';

const STATUS_COLOR = {
  upcoming: '#ff9800',
  active: '#4caf50',
  completed: '#9e9e9e',
};

export function SeasonConfigPage() {
  const { user, isCommissioner, mode } = useOutletContext();

  if (!isCommissioner && mode !== 'host') {
    return (
      <section className="glass-panel" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'var(--c-cherry-red)', fontSize: '0.7rem', letterSpacing: '2px' }}>
          [ COMMISSIONER OR HOST ACCESS ONLY ]
        </p>
      </section>
    );
  }

  const [seasons, setSeasons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [form, setForm] = useState({
    name: '',
    status: 'upcoming',
    starts_at: '',
    ends_at: '',
    rules: '',
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    loadSeasons();
  }, []);

  async function loadSeasons() {
    try {
      setLoading(true);
      const list = await pb.collection('season_info').getFullList({
        sort: '-created',
        requestKey: null,
      });
      setSeasons(list);
    } catch (err) {
      console.error('[SeasonConfigPage] load error:', err);
      setMsg('ERROR: Failed to load seasons');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      const payload = {
        name: form.name,
        status: form.status,
        starts_at: form.starts_at || null,
        ends_at: form.ends_at || null,
        rules: form.rules || null,
      };

      if (editingId) {
        await pb.collection('season_info').update(editingId, payload);
        setMsg('✓ Season updated');
      } else {
        await pb.collection('season_info').create(payload);
        setMsg('✓ Season created');
      }

      setShowForm(false);
      setEditingId('');
      setForm({ name: '', status: 'upcoming', starts_at: '', ends_at: '', rules: '' });
      loadSeasons();
    } catch (err) {
      console.error('[SeasonConfigPage] save error:', err);
      setMsg(`✗ ${err.message || 'Failed to save season'}`);
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(season) {
    setEditingId(season.id);
    setForm({
      name: season.name || '',
      status: season.status || 'upcoming',
      starts_at: season.starts_at ? season.starts_at.slice(0, 10) : '',
      ends_at: season.ends_at ? season.ends_at.slice(0, 10) : '',
      rules: season.rules || '',
    });
    setShowForm(true);
  }

  function handleCreate() {
    setEditingId('');
    setForm({ name: '', status: 'upcoming', starts_at: '', ends_at: '', rules: '' });
    setShowForm(true);
  }

  async function handleActivate(season) {
    try {
      await pb.collection('season_info').update(season.id, { status: 'active' });
      loadSeasons();
    } catch (err) {
      console.error('[SeasonConfigPage] activate error:', err);
    }
  }

  async function handleComplete(season) {
    try {
      await pb.collection('season_info').update(season.id, { status: 'completed' });
      loadSeasons();
    } catch (err) {
      console.error('[SeasonConfigPage] complete error:', err);
    }
  }

  if (loading) {
    return (
      <section className="glass-panel" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'var(--c-dark-silver)', fontSize: '0.7rem', letterSpacing: '2px' }}>LOADING SEASONS...</p>
      </section>
    );
  }

  return (
    <section className="glass-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflowY: 'auto', gap: '1.5rem' }}>
      <h2 className="title-header" style={{ color: 'var(--c-white)', border: 'none', margin: 0 }}>
        SEASON CONFIGURATION
      </h2>

      {msg && (
        <div style={{
          padding: '0.3rem 0.6rem', borderRadius: '3px', fontSize: '0.55rem', letterSpacing: '1px',
          color: msg.startsWith('✓') ? '#4caf50' : 'var(--c-cherry-red)',
          background: msg.startsWith('✓') ? 'rgba(76,175,80,0.1)' : 'rgba(220,50,50,0.1)',
          border: `1px solid ${msg.startsWith('✓') ? '#4caf50' : 'var(--c-cherry-red)'}`,
        }}>{msg}</div>
      )}

      {!showForm ? (
        <>
          <button
            onClick={handleCreate}
            className="btn-quantum"
            style={{ fontSize: '0.55rem', padding: '0.4rem 0.8rem', borderColor: 'var(--c-battery-blue)', color: 'var(--c-battery-blue)' }}
          >
            + CREATE SEASON
          </button>

          {seasons.length === 0 ? (
            <p style={{ color: 'var(--c-slate-black)', fontSize: '0.55rem', letterSpacing: '1px' }}>
              No seasons configured yet.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {seasons.map(season => (
                <SeasonCard
                  key={season.id}
                  season={season}
                  onEdit={handleEdit}
                  onActivate={handleActivate}
                  onComplete={handleComplete}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1rem', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--c-slate-black)', borderRadius: '4px' }}>
          <div style={{ fontSize: '0.6rem', letterSpacing: '3px', color: 'var(--c-battery-blue)' }}>
            {editingId ? 'EDIT SEASON' : 'NEW SEASON'}
          </div>

          <div>
            <label style={{ fontSize: '0.5rem', letterSpacing: '2px', color: 'var(--c-dark-silver)', display: 'block', marginBottom: '0.3rem' }}>
              SEASON NAME
            </label>
            <input
              type="text"
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Season 1"
              required
              style={{
                width: '100%',
                padding: '0.4rem 0.6rem',
                fontSize: '0.65rem',
                background: 'var(--c-black)',
                color: 'var(--c-white)',
                border: '1px solid var(--c-slate-black)',
                letterSpacing: '1px',
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: '0.5rem', letterSpacing: '2px', color: 'var(--c-dark-silver)', display: 'block', marginBottom: '0.3rem' }}>
              STATUS
            </label>
            <select
              value={form.status}
              onChange={e => setForm({ ...form, status: e.target.value })}
              style={{
                width: '100%',
                padding: '0.4rem 0.6rem',
                fontSize: '0.65rem',
                background: 'var(--c-black)',
                color: 'var(--c-white)',
                border: '1px solid var(--c-slate-black)',
                letterSpacing: '1px',
              }}
            >
              <option value="upcoming">UPCOMING</option>
              <option value="active">ACTIVE</option>
              <option value="completed">COMPLETED</option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: '0.5rem', letterSpacing: '2px', color: 'var(--c-dark-silver)', display: 'block', marginBottom: '0.3rem' }}>
              START DATE
            </label>
            <input
              type="date"
              value={form.starts_at}
              onChange={e => setForm({ ...form, starts_at: e.target.value })}
              style={{
                width: '100%',
                padding: '0.4rem 0.6rem',
                fontSize: '0.65rem',
                background: 'var(--c-black)',
                color: 'var(--c-white)',
                border: '1px solid var(--c-slate-black)',
                letterSpacing: '1px',
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: '0.5rem', letterSpacing: '2px', color: 'var(--c-dark-silver)', display: 'block', marginBottom: '0.3rem' }}>
              END DATE
            </label>
            <input
              type="date"
              value={form.ends_at}
              onChange={e => setForm({ ...form, ends_at: e.target.value })}
              style={{
                width: '100%',
                padding: '0.4rem 0.6rem',
                fontSize: '0.65rem',
                background: 'var(--c-black)',
                color: 'var(--c-white)',
                border: '1px solid var(--c-slate-black)',
                letterSpacing: '1px',
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: '0.5rem', letterSpacing: '2px', color: 'var(--c-dark-silver)', display: 'block', marginBottom: '0.3rem' }}>
              RULES
            </label>
            <textarea
              value={form.rules}
              onChange={e => setForm({ ...form, rules: e.target.value })}
              placeholder="Season-specific rules and regulations..."
              rows={4}
              style={{
                width: '100%',
                padding: '0.4rem 0.6rem',
                fontSize: '0.6rem',
                background: 'var(--c-black)',
                color: 'var(--c-white)',
                border: '1px solid var(--c-slate-black)',
                letterSpacing: '1px',
                resize: 'vertical',
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
            <button
              type="submit"
              disabled={saving}
              className="btn-quantum"
              style={{
                fontSize: '0.55rem',
                padding: '0.4rem 0.8rem',
                borderColor: 'var(--c-battery-blue)',
                color: 'var(--c-battery-blue)',
                opacity: saving ? 0.5 : 1,
              }}
            >
              {saving ? '...' : editingId ? 'UPDATE' : 'CREATE'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="btn-quantum"
              style={{
                fontSize: '0.55rem',
                padding: '0.4rem 0.8rem',
                borderColor: 'var(--c-slate-black)',
                color: 'var(--c-dark-silver)',
              }}
            >
              CANCEL
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function SeasonCard({ season, onEdit, onActivate, onComplete }) {
  const statusColor = STATUS_COLOR[season.status] || '#9e9e9e';

  return (
    <div style={{
      padding: '0.75rem 1rem',
      background: 'rgba(255,255,255,0.03)',
      border: '1px solid var(--c-slate-black)',
      borderRadius: '3px',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
    }}>
      <div style={{ flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
          <span style={{
            fontSize: '0.65rem',
            fontWeight: 700,
            color: 'var(--c-white)',
            letterSpacing: '1px',
          }}>
            {season.name || 'Untitled Season'}
          </span>
          <span style={{
            fontSize: '0.35rem',
            letterSpacing: '2px',
            padding: '0.1rem 0.4rem',
            background: `${statusColor}20`,
            color: statusColor,
            border: `1px solid ${statusColor}`,
            borderRadius: '2px',
          }}>
            {season.status?.toUpperCase() || 'UNKNOWN'}
          </span>
        </div>
        <div style={{ fontSize: '0.45rem', color: 'var(--c-dark-silver)', letterSpacing: '1px' }}>
          {season.starts_at && `Starts: ${new Date(season.starts_at).toLocaleDateString()}`}
          {season.starts_at && season.ends_at && ' • '}
          {season.ends_at && `Ends: ${new Date(season.ends_at).toLocaleDateString()}`}
        </div>
      </div>
      <div style={{ display: 'flex', gap: '0.25rem' }}>
        <button
          onClick={() => onEdit(season)}
          className="btn-quantum"
          style={{ fontSize: '0.4rem', padding: '0.2rem 0.5rem', borderColor: 'var(--c-slate-black)', color: 'var(--c-dark-silver)' }}
        >
          EDIT
        </button>
        {season.status !== 'active' && (
          <button
            onClick={() => onActivate(season)}
            className="btn-quantum"
            style={{ fontSize: '0.4rem', padding: '0.2rem 0.5rem', borderColor: '#4caf50', color: '#4caf50' }}
          >
            ACTIVATE
          </button>
        )}
        {season.status === 'active' && (
          <button
            onClick={() => onComplete(season)}
            className="btn-quantum"
            style={{ fontSize: '0.4rem', padding: '0.2rem 0.5rem', borderColor: '#9e9e9e', color: '#9e9e9e' }}
          >
            COMPLETE
          </button>
        )}
      </div>
    </div>
  );
}
