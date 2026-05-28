import { useState, useEffect, useCallback } from 'react';
import { pb } from '../lib/pb.js';

/**
 * useColorPacks — fetches available color packs and the current pilot's owned packs.
 *
 * @param {string|null} pilotId  The pilot's PocketBase user ID.
 */
export function useColorPacks(pilotId) {
  const [available, setAvailable] = useState([]);
  const [owned, setOwned]         = useState([]);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');

  const load = useCallback(async () => {
    if (!pilotId) { setLoading(false); return; }
    setLoading(true);
    setError('');
    try {
      const [availRecs, ownedRecs] = await Promise.all([
        pb.collection('color_packs').getFullList({ sort: '-created', requestKey: null }),
        pb.collection('pilot_color_packs').getFullList({
          filter: `pilot_id = '${pilotId}'`,
          expand: 'color_pack_id',
          sort: '-created',
          requestKey: null,
        }),
      ]);
      setAvailable(availRecs);
      setOwned(ownedRecs);
    } catch (err) {
      if (!err.isAbort) {
        setError(err.message || 'Failed to load color packs');
      }
    } finally {
      setLoading(false);
    }
  }, [pilotId]);

  useEffect(() => {
    load();
  }, [load]);

  /**
   * Apply an owned color pack's color_data to a loadout.
   *
   * @param {string} loadoutId
   * @param {object} colorData  The color_data JSON from the color pack.
   * @returns {Promise<void>}
   */
  const applyPack = useCallback(async (loadoutId, colorData) => {
    if (!loadoutId || !colorData) return;
    await pb.collection('ac_loadouts').update(loadoutId, { color_scheme: colorData });
  }, []);

  return { available, owned, loading, error, applyPack, reload: load };
}
