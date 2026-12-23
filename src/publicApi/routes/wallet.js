// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
const S = () => require('../services/wallet'); const f = require('./fields');
module.exports = [
  { method: 'GET', path: '/wallet/balance', scope: 'wallet:read', summary: 'Wallet balance', ok: [200, 'WalletBalance'], run: ({ ctx }) => S().balance(ctx) },
  { method: 'GET', path: '/wallet/transactions', scope: 'wallet:read', summary: 'Wallet transactions', query: [f.q('type', { type: 'string', enum: ['topup', 'order', 'refund', 'fee', 'adjustment'] }), f.limit, f.cursor], ok: [200, 'WalletTransactionPage'], run: ({ ctx, query }) => S().transactions(ctx, query) }
];
