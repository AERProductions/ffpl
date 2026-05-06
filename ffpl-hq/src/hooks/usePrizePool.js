import { useState, useEffect, useCallback } from 'react';
import { pb } from '../lib/pb.js';

/**
 * usePrizePool — fetches rewards records earned by a specific pilot.
 *
 * @param {string|null} pilotId  The pilot's user ID (from auth context). Pass null to skip.
 */
export function usePrizePool(pilotId) {
  const [rewards,  setRewards]  = useState([]);
  const [loading,  setLoading]  = useState(false);
  const [claimMsg, setClaimMsg] = useState('');

  const fetchRewards = useCallback(async () => {
    if (!pilotId) { setRewards([]); return; }
    setLoading(true);
    try {
      const records = await pb.collection('rewards').getFullList({
        filter: `pilot_id = '${pilotId}'`,
        sort:   '-created',
        requestKey: null,
      });
      setRewards(records);
    } catch (err) {
      if (!err.isAbort) console.error('[usePrizePool] fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [pilotId]);

  useEffect(() => {
    fetchRewards();
  }, [fetchRewards]);

  /**
   * submitClaimAddress — pilot submits their QRL wallet address to claim a reward.
   * PATCHes rewards.claim_address; backend disburse endpoint uses this to send funds.
   *
   * @param {string} rewardId      PB record ID from the rewards collection.
   * @param {string} walletAddress QRL wallet address string (max 255 chars, validated server-side).
   */
  async function submitClaimAddress(rewardId, walletAddress) {
    const trimmed = walletAddress.trim();
    if (!trimmed) throw new Error('Wallet address is required.');
    setClaimMsg('');
    try {
      await pb.collection('rewards').update(rewardId, { claim_address: trimmed });
      await fetchRewards();
      setClaimMsg('Claim address saved. Pending Authority disbursement.');
    } catch (err) {
      const msg = err?.response?.message || err?.message || 'Save failed.';
      setClaimMsg('ERROR: ' + msg);
      throw err;
    }
  }

  return { rewards, loading, claimMsg, submitClaimAddress };
}
