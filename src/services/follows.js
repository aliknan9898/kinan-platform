// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Shoppers following shops (the "+" on a reel's shop picture in KINAN Reels).
 * One record per shopper and shop; only active shops can be followed.
 */
const db = require('../db');
const { httpError } = require('../auth');

const MAX_FOLLOWS = 500;

const activeShop = (sellerId) => {
  const s = db.sellers.get(String(sellerId || ''));
  if (!s || s.status !== 'active') throw httpError(404, 'Shop not found');
  return s;
};

/** Ids of the shops this shopper follows. */
function following(user) {
  return { shops: db.shop_follows.peek((f) => f.user_id === user.id).map((f) => f.seller_id) };
}

function follow(user, sellerId) {
  const s = activeShop(sellerId);
  const mine = db.shop_follows.peek((f) => f.user_id === user.id);
  if (!mine.some((f) => f.seller_id === s.id)) {
    if (mine.length >= MAX_FOLLOWS) throw httpError(400, `You can follow up to ${MAX_FOLLOWS} shops`);
    db.shop_follows.insert({ user_id: user.id, seller_id: s.id });
    require('../push').toUser(s.user_id, { title: 'You have a new follower', body: `${followers(s.id)} followers`, url: '/seller', tag: `fol-${s.id}`, silent: true, ar: { title: 'لديك متابع جديد', body: `عدد المتابعين: ${followers(s.id)}` } });
  }
  return { following: true, followers: followers(s.id) };
}

function unfollow(user, sellerId) {
  const id = String(sellerId || '');
  for (const f of db.shop_follows.peek((x) => x.user_id === user.id && x.seller_id === id)) db.shop_follows.remove(f.id);
  return { following: false, followers: followers(id) };
}

const followers = (sellerId) => db.shop_follows.peek((f) => f.seller_id === sellerId).length;

/** When an account is deleted, its follows go with it. */
function forgetUser(userId) {
  for (const f of db.shop_follows.peek((x) => x.user_id === userId)) db.shop_follows.remove(f.id);
}

module.exports = { following, follow, unfollow, followers, forgetUser, MAX_FOLLOWS };
