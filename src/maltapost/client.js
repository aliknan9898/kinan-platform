// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * MaltaPost eSellers API v1: postage rates, Easipik lockers and work orders. Off until MALTAPOST_API_KEY is set
 * (eSellers website → API Integration). Payment, labels, pickup and changes are only possible on the eSellers website.
 * Errors never contain the key, addresses or request bodies.
 */
const has = () => Boolean(String(process.env.MALTAPOST_API_KEY || '').trim());
const base = () => (process.env.MALTAPOST_API_URL || 'https://esellerapi.maltapost.com/v1').replace(/\/+$/, '');

class MaltaPostError extends Error {
  /** @param {boolean} [unknown] the request may have reached MaltaPost, so its result is not known */
  constructor(message, status, unknown = false) { super(message); this.status = status; this.unknown = unknown; }
}

async function call(method, path, { query, body } = {}) {
  if (!has()) throw new MaltaPostError('MaltaPost is not connected: add MALTAPOST_API_KEY', 503);
  const url = new URL(base() + path);
  for (const [k, v] of Object.entries(query || {})) url.searchParams.set(k, String(v));
  let r; let text;
  try {
    r = await fetch(url, {
      method, signal: AbortSignal.timeout(25000),
      headers: { API_KEY: process.env.MALTAPOST_API_KEY.trim(), Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    text = await r.text();
  } catch (e) { throw new MaltaPostError(`MaltaPost: ${e.name === 'TimeoutError' ? 'no answer in time' : 'unreachable'}`, 502, true); }
  let j; try { j = text ? JSON.parse(text) : null; } catch { j = undefined; }
  if (r.status === 401) throw new MaltaPostError('MaltaPost refused the API key (it may have been regenerated on the eSellers website)', 502);
  if (!r.ok) {
    const said = [...(Array.isArray(j?.ErrorMessages) ? j.ErrorMessages : []), j?.Message].filter(Boolean).join(' · ').replace(/\s+/g, ' ').slice(0, 400);
    throw new MaltaPostError(`MaltaPost: ${said || `HTTP ${r.status}`}`, r.status === 400 ? 400 : 502, r.status >= 500);
  }
  if (j === undefined) throw new MaltaPostError('MaltaPost sent an answer that could not be read', 502, true);
  return j;
}

const rates = (grams, country) => call('GET', '/rates', { query: { itemWeightInGrams: grams, destinationCountryIsoCode: country } });
const lockers = () => call('GET', '/lockers');
const createWorkOrder = (item) => call('POST', '/workOrders', { body: { items: [item] } });

module.exports = { enabled: has, rates, lockers, createWorkOrder, MaltaPostError };
