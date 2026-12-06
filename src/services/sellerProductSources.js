// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';

// Register Seller-facing integrations here. A panel opens within Add product;
// an href opens an existing Seller tool and needs no Add product markup.
const sources = [
  { id: 'kinan', label: 'Browse the Kinan catalogue', logo: '/assets/logo-main.png', href: '#/catalog' },
  { id: 'taobao', label: 'Taobao / Tmall', logo: '/assets/platform-taobao.png', panel: 'taobao' },
  { id: 'aliexpress', label: 'AliExpress', logo: '/assets/platform-aliexpress.svg', panel: 'aliexpress' },
  { id: 'cj', label: 'CJdropshipping', logo: '/assets/platform-cj.png', panel: 'cj' },
  { id: 'banggood', label: 'Banggood', logo: '/assets/platform-banggood.png', panel: 'banggood' },
  { id: 'ebay', label: 'Sell on eBay', logo: '/assets/platform-ebay.png', panel: 'ebay' },
];

function directory(available, ebayLogo) {
  return sources.map((source) => ({
    ...source,
    ...(source.id === 'ebay' && ebayLogo ? { logo: ebayLogo } : {}),
    available: available[source.id] ?? true,
  }));
}

module.exports = { directory };
