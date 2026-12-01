// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';

const graph = 'https://graph.facebook.com/v24.0';
const metaAccounts = {
  facebook: { id: 'FACEBOOK_PAGE_ID', token: 'FACEBOOK_PAGE_ACCESS_TOKEN', fields: 'id,name', label: 'name' },
  whatsapp: { id: 'WHATSAPP_BUSINESS_PHONE_NUMBER_ID', token: 'WHATSAPP_BUSINESS_ACCESS_TOKEN', fields: 'id,verified_name', label: 'verified_name' },
};

async function readProfile(url, token, parse) {
  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 429) return { status: 'rate_limit' };
    if (!response.ok) return { status: 'provider_error' };
    return parse(await response.json());
  } catch {
    return { status: 'unavailable' };
  }
}

function checkMeta(channel) {
  const descriptor = metaAccounts[channel];
  const id = process.env[descriptor.id]?.trim();
  const token = process.env[descriptor.token]?.trim();
  if (!id || !token) return { status: 'not_configured' };
  if (!/^\d+$/.test(id)) return { status: 'invalid_account_id' };
  return readProfile(`${graph}/${id}?fields=${descriptor.fields}`, token, (data) => {
    const name = data?.[descriptor.label];
    return data?.id === id && typeof name === 'string' && name.trim()
      ? { status: 'connected', account: name.slice(0, 150) }
      : { status: 'unexpected_response' };
  });
}

function checkTikTok() {
  const token = process.env.TIKTOK_PROFILE_ACCESS_TOKEN?.trim();
  if (!token) return { status: 'not_configured' };
  return readProfile('https://open.tiktokapis.com/v2/user/info/?fields=username', token, (data) => {
    if (data?.error?.code !== 'ok') return { status: 'provider_error' };
    const username = data?.data?.user?.username;
    if (typeof username !== 'string' || !/^[a-z0-9_.]{1,30}$/i.test(username)) return { status: 'unexpected_response' };
    return { status: username.toLowerCase() === 'kinan.shop4u' ? 'connected' : 'wrong_account', account: `@${username}` };
  });
}

async function connections() {
  const [facebook, instagram, tiktok, whatsapp] = await Promise.all([
    checkMeta('facebook'),
    require('./instagram').checkConnection(),
    checkTikTok(),
    checkMeta('whatsapp'),
  ]);
  return {
    facebook, instagram: { status: instagram.status, ...(instagram.username && { account: `@${instagram.username}` }) },
    tiktok, whatsapp,
    telegram: { status: require('../push').tgOn() ? 'configured' : process.env.TELEGRAM_BOT_TOKEN?.trim() ? 'authorization_required' : 'not_configured' },
    catalogEnabled: process.env.META_CATALOG_FEED_ENABLED === '1',
  };
}

module.exports = { connections };
