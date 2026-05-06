// EcmAdvisory — per-AC ECM vulnerability assessment.
// ADVISORY ONLY — never gates match entry. Pure client-side compute.
//
// Props:
//   loadout   — ac_loadouts PB record (has head_part, fcs_part, back_r_part, back_l_part)
//   partsDb   — array of all_parts_stats records (each has part_id, vs_ecm, category)

const RADAR_CATEGORY = 'radar';

const ECM_LABEL = {
  na:        { text: '— N/A',        color: 'var(--c-slate-black)' },
  vulnerable: { text: '⚠ VULNERABLE', color: 'var(--c-cherry-red)' },
  capable:    { text: '✓ CAPABLE',    color: '#ffd700' },
  hardened:   { text: '✦ ECM HARDENED', color: 'var(--c-ice-blue)' },
};

function getEcmTier(vsEcm) {
  if (vsEcm === null || vsEcm === undefined) return 'na';
  if (vsEcm < 20)  return 'vulnerable';
  if (vsEcm < 35)  return 'capable';
  return 'hardened';
}

function computeVsEcm(loadout, partsDb) {
  if (!loadout || !partsDb?.length) return null;

  const byId = Object.fromEntries(partsDb.map(p => [p.part_id, p]));

  const head = byId[loadout.head_part];
  const fcs  = byId[loadout.fcs_part];
  const backR = byId[loadout.back_r_part];
  const backL = byId[loadout.back_l_part];

  // If no radar back unit is equipped, the AC has no ECM resistance baseline.
  const hasRadar = (backR?.category === RADAR_CATEGORY) || (backL?.category === RADAR_CATEGORY);
  if (!hasRadar) return null;

  let total = 0;
  if (head?.vs_ecm)  total += Number(head.vs_ecm);
  if (fcs?.vs_ecm)   total += Number(fcs.vs_ecm);
  if (backR?.category === RADAR_CATEGORY && backR?.vs_ecm) total += Number(backR.vs_ecm);
  if (backL?.category === RADAR_CATEGORY && backL?.vs_ecm) total += Number(backL.vs_ecm);

  return total;
}

/**
 * Displays ECM advisory for one or more AC loadouts.
 *
 * Usage:
 *   <EcmAdvisory loadouts={[loadout1, loadout2]} partsDb={allPartsArray} />
 */
/**
 * compact — renders as a bare inline chip row with no border/background/label.
 *           Used inside tight table cells (e.g. LeaderboardPage challenge column).
 */
export function EcmAdvisory({ loadouts, partsDb, compact = false }) {
  if (!loadouts?.length || !partsDb?.length) return null;

  const entries = loadouts.map((loadout, i) => {
    const vsEcm = computeVsEcm(loadout, partsDb);
    const tier  = getEcmTier(vsEcm);
    const label = ECM_LABEL[tier];
    return { loadout, vsEcm, tier, label, idx: i + 1 };
  });

  if (compact) {
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', justifyContent: 'center' }}>
        {entries.map(({ loadout, vsEcm, label, idx }) => (
          <span
            key={loadout.id || idx}
            style={{ fontSize: '0.35rem', fontWeight: 600, color: label.color, letterSpacing: '0.5px' }}
            title={vsEcm !== null ? `ECM: ${vsEcm}` : 'No radar back'}
          >
            {label.text}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex',
      flexWrap: 'wrap',
      gap: '0.5rem',
      padding: '0.4rem 0.6rem',
      border: '1px solid var(--c-slate-black)',
      borderRadius: 4,
      background: 'rgba(0,0,0,0.15)',
    }}>
      <span style={{ fontSize: '0.38rem', letterSpacing: '2px', color: 'var(--c-dark-silver)', width: '100%' }}>
        ECM ADVISORY
      </span>
      {entries.map(({ loadout, vsEcm, tier, label, idx }) => (
        <div
          key={loadout.id || idx}
          style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}
          title={vsEcm !== null ? `vs_ECM total: ${vsEcm}` : 'No radar back unit equipped'}
        >
          <span style={{ fontSize: '0.4rem', color: 'var(--c-dark-silver)' }}>
            {loadout.ac_name || `AC${idx}`}
          </span>
          <span style={{ fontSize: '0.38rem', fontWeight: 600, color: label.color, letterSpacing: '1px' }}>
            {label.text}
          </span>
          {idx < entries.length && (
            <span style={{ fontSize: '0.4rem', color: 'var(--c-slate-black)', margin: '0 0.1rem' }}>|</span>
          )}
        </div>
      ))}
    </div>
  );
}
