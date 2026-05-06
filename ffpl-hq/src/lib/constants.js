// constants.js — shared FFPL application constants.

/** Canonical arbiter contact. Use this everywhere — do NOT hardcode the email. */
export const ARBITER_EMAIL = 'arbiter@ffpl.com';

/** Base URL for the FFPL Go server (parse-save, QRL endpoints, etc.). */
export const QUEUE_URL = import.meta.env.VITE_QUEUE_URL || 'http://localhost:8091';
