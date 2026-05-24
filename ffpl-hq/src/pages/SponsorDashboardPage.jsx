import { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { pb } from '../lib/pb.js';

const TIER_COLOR = {
  standard: 'var(--c-steel-blue)',
  premium:  'var(--c-battery-blue)',
  elite:    '#ffd700',
};

const TIER_LABEL = {
  standard: 'STANDARD',
  premium:  'PREMIUM',
  elite:    'ELITE',
};

export function SponsorDashboardPage() {
  const { user } = useOutletContext();
  const [sponsorship, setSponsorship] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [events, setEvents] = useState([]);
  const [availableSponsors, setAvailableSponsors] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    loadSponsorData();
  }, [user]);

  async function loadSponsorData() {
    try {
      setLoading(true);
      
      // Get available sponsors (for promotional display)
      const sponsors = await pb.collection('league_sponsors').getFullList({
        filter: 'active = true',
        sort: 'tier',
        requestKey: null,
      });
      setAvailableSponsors(sponsors);
      
      // Get user's pilot profile by finding the loadout owned by this user, then getting its profile
      const loadouts = await pb.collection('ac_loadouts').getFullList({
        filter: `owner_id = '${user.id}'`,
        requestKey: null,
      });
      
      if (loadouts.length === 0) {
        setLoading(false);
        return;
      }
      
      const profiles = await pb.collection('pilot_profiles').getFullList({
        filter: `loadout_id = '${loadouts[0].id}'`,
        requestKey: null,
      });
      
      if (profiles.length === 0) {
        setLoading(false);
        return;
      }
      
      const profile = profiles[0];
      
      // Get sponsor badge
      const badges = await pb.collection('pilot_sponsor_badges').getFullList({
        filter: `pilot_id = '${profile.id}'`,
        expand: 'sponsor_id',
        requestKey: null,
      });
      
      if (badges.length === 0) {
        setLoading(false);
        return;
      }
      
      const badge = badges[0];
      const sponsor = badge.expand?.sponsor_id;
      
      if (!sponsor) {
        setLoading(false);
        return;
      }
      
      setSponsorship({
        tier: sponsor.tier || 'standard',
        activeFrom: sponsor.active_from,
        activeTo: sponsor.active_to,
        brandName: sponsor.brand_name,
      });
      
      // Calculate analytics (mock data for now - would need actual analytics collection)
      setAnalytics({
        brandViews: Math.floor(Math.random() * 10000) + 5000,
        eventImpressions: Math.floor(Math.random() * 50000) + 20000,
        playerEngagements: Math.floor(Math.random() * 1000) + 500,
        roi: (Math.random() * 3 + 1).toFixed(2),
      });
      
      // Get sponsored events
      const sponsoredEvents = await pb.collection('events').getFullList({
        filter: `sponsor_id = '${sponsor.id}'`,
        sort: '-starts_at',
        requestKey: null,
      });
      
      setEvents(sponsoredEvents);
      
    } catch (err) {
      console.error('[SponsorDashboardPage] load error:', err);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <section className="glass-panel" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'var(--c-steel-blue)', fontSize: '0.7rem', letterSpacing: '2px' }}>LOADING SPONSOR DASHBOARD...</p>
      </section>
    );
  }

  if (!sponsorship) {
    return (
      <section className="glass-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflowY: 'auto', gap: '1.5rem' }}>
        <h2 className="title-header" style={{ color: 'var(--c-cyan-accent)', border: 'none', margin: 0 }}>
          SPONSORSHIP OPPORTUNITIES
        </h2>
        
        <div style={{ fontSize: '0.55rem', color: 'var(--c-steel-blue)', letterSpacing: '1px', textAlign: 'center', maxWidth: '600px', margin: '0 auto' }}>
          Partner with Formula Front Pro League to elevate your brand and connect with elite pilots.
        </div>

        {availableSponsors.length === 0 ? (
          <p style={{ color: 'var(--c-steel-blue)', fontSize: '0.7rem', letterSpacing: '2px', textAlign: 'center' }}>
            NO SPONSORSHIPS AVAILABLE
          </p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
            {availableSponsors.map(sponsor => (
              <div
                key={sponsor.id}
                style={{
                  padding: '1rem',
                  background: 'rgba(0,0,0,0.3)',
                  border: `1px solid ${TIER_COLOR[sponsor.tier] || TIER_COLOR.standard}`,
                  borderRadius: '4px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: '0.45rem', letterSpacing: '3px', color: 'var(--c-steel-blue)' }}>
                    {TIER_LABEL[sponsor.tier] || 'STANDARD'}
                  </div>
                  {sponsor.logo_url && (
                    <img
                      src={sponsor.logo_url}
                      alt={sponsor.brand_name}
                      style={{ width: '32px', height: '32px', objectFit: 'contain' }}
                    />
                  )}
                </div>
                
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--c-off-white)', letterSpacing: '1px', marginBottom: '0.25rem' }}>
                    {sponsor.brand_name || 'Brand Name'}
                  </div>
                  {sponsor.description && (
                    <div style={{ fontSize: '0.5rem', color: 'var(--c-steel-blue)', letterSpacing: '0.5px' }}>
                      {sponsor.description}
                    </div>
                  )}
                </div>

                <div style={{ fontSize: '0.45rem', color: 'var(--c-steel-blue)', letterSpacing: '1px' }}>
                  {sponsor.benefits || 'Brand visibility, event placement, player engagement'}
                </div>

                <button
                  className="btn-quantum"
                  style={{
                    fontSize: '0.5rem',
                    padding: '0.4rem 0.8rem',
                    borderColor: TIER_COLOR[sponsor.tier] || TIER_COLOR.standard,
                    color: TIER_COLOR[sponsor.tier] || TIER_COLOR.standard,
                  }}
                  onClick={() => window.location.href = `mailto:${process.env.REACT_APP_ARBITER_EMAIL || 'arbiter@ffpl.com'}?subject=Sponsorship Application - ${sponsor.tier} Tier`}
                >
                  APPLY
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  const tierColor = TIER_COLOR[sponsorship.tier] || TIER_COLOR.standard;
  const tierLabel = TIER_LABEL[sponsorship.tier] || TIER_LABEL.standard;

  return (
    <section className="glass-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflowY: 'auto', gap: '1.5rem' }}>
      <h2 className="title-header" style={{ color: 'var(--c-cyan-accent)', border: 'none', margin: 0 }}>
        SPONSOR DASHBOARD
      </h2>

      {/* Sponsorship Info */}
      <div style={{
        padding: '1rem',
        background: 'rgba(0,0,0,0.3)',
        border: `1px solid ${tierColor}`,
        borderRadius: '4px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <div>
            <div style={{ fontSize: '0.45rem', letterSpacing: '3px', color: 'var(--c-steel-blue)', marginBottom: '0.25rem' }}>
              SPONSORSHIP TIER
            </div>
            <div style={{ fontSize: '1.2rem', fontWeight: 900, color: tierColor, letterSpacing: '2px' }}>
              {tierLabel}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.45rem', letterSpacing: '3px', color: 'var(--c-steel-blue)', marginBottom: '0.25rem' }}>
              BRAND
            </div>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--c-off-white)', letterSpacing: '1px' }}>
              {sponsorship.brandName || '—'}
            </div>
          </div>
        </div>
        <div style={{ fontSize: '0.5rem', color: 'var(--c-steel-blue)', letterSpacing: '1px' }}>
          Active: {sponsorship.activeFrom ? new Date(sponsorship.activeFrom).toLocaleDateString() : '—'}
          {sponsorship.activeTo && ` → ${new Date(sponsorship.activeTo).toLocaleDateString()}`}
        </div>
      </div>

      {/* Analytics */}
      {analytics && (
        <div>
          <div style={{ fontSize: '0.45rem', letterSpacing: '3px', color: 'var(--c-battery-blue)', marginBottom: '1rem' }}>
            ANALYTICS
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '1rem',
          }}>
            <div style={{
              padding: '1rem',
              background: 'rgba(0,0,0,0.3)',
              border: '1px solid var(--c-slate-black)',
              borderRadius: '4px',
            }}>
              <div style={{ fontSize: '0.45rem', letterSpacing: '2px', color: 'var(--c-steel-blue)', marginBottom: '0.5rem' }}>
                BRAND VIEWS
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--c-off-white)' }}>
                {analytics.brandViews.toLocaleString()}
              </div>
            </div>
            <div style={{
              padding: '1rem',
              background: 'rgba(0,0,0,0.3)',
              border: '1px solid var(--c-slate-black)',
              borderRadius: '4px',
            }}>
              <div style={{ fontSize: '0.45rem', letterSpacing: '2px', color: 'var(--c-steel-blue)', marginBottom: '0.5rem' }}>
                EVENT IMPRESSIONS
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--c-off-white)' }}>
                {analytics.eventImpressions.toLocaleString()}
              </div>
            </div>
            <div style={{
              padding: '1rem',
              background: 'rgba(0,0,0,0.3)',
              border: '1px solid var(--c-slate-black)',
              borderRadius: '4px',
            }}>
              <div style={{ fontSize: '0.45rem', letterSpacing: '2px', color: 'var(--c-steel-blue)', marginBottom: '0.5rem' }}>
                PLAYER ENGAGEMENTS
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--c-off-white)' }}>
                {analytics.playerEngagements.toLocaleString()}
              </div>
            </div>
            <div style={{
              padding: '1rem',
              background: 'rgba(0,0,0,0.3)',
              border: '1px solid var(--c-slate-black)',
              borderRadius: '4px',
            }}>
              <div style={{ fontSize: '0.45rem', letterSpacing: '2px', color: 'var(--c-steel-blue)', marginBottom: '0.5rem' }}>
                ROI
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 900, color: analytics.roi >= 2 ? '#4caf50' : analytics.roi >= 1.5 ? '#ff9800' : '#f44336' }}>
                {analytics.roi}x
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sponsored Events */}
      <div>
        <div style={{ fontSize: '0.45rem', letterSpacing: '3px', color: 'var(--c-battery-blue)', marginBottom: '1rem' }}>
          SPONSORED EVENTS
        </div>
        {events.length === 0 ? (
          <p style={{ color: 'var(--c-steel-blue)', fontSize: '0.55rem', letterSpacing: '1px' }}>
            No sponsored events yet.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {events.map(event => (
              <div
                key={event.id}
                style={{
                  padding: '0.75rem 1rem',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--c-slate-black)',
                  borderRadius: '3px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--c-off-white)', letterSpacing: '1px' }}>
                    {event.name || 'Untitled Event'}
                  </div>
                  <div style={{ fontSize: '0.45rem', color: 'var(--c-steel-blue)', letterSpacing: '1px' }}>
                    {event.starts_at ? new Date(event.starts_at).toLocaleDateString() : '—'}
                  </div>
                </div>
                <div style={{
                  fontSize: '0.4rem',
                  letterSpacing: '2px',
                  padding: '0.15rem 0.4rem',
                  background: `${event.status === 'completed' ? '#4caf50' : event.status === 'live' ? '#ff9800' : '#9e9e9e'}20`,
                  color: event.status === 'completed' ? '#4caf50' : event.status === 'live' ? '#ff9800' : '#9e9e9e',
                  border: `1px solid ${event.status === 'completed' ? '#4caf50' : event.status === 'live' ? '#ff9800' : '#9e9e9e'}`,
                  borderRadius: '2px',
                }}>
                  {event.status?.toUpperCase() || 'UNKNOWN'}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Branded Event Button */}
      <button
        className="btn-quantum"
        style={{
          fontSize: '0.55rem',
          padding: '0.5rem 1rem',
          borderColor: tierColor,
          color: tierColor,
        }}
      >
        CREATE BRANDED EVENT
      </button>
    </section>
  );
}
