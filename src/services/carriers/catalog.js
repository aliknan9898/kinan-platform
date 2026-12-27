// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Global carrier directory: one list of the world's express, postal, e-commerce and regional carriers, used by the
   public carriers page (/carriers), tracking-number detection and the admin connection overview.

   How each carrier is "connected":
     tracking   every carrier below: a direct link to the carrier's own tracking page, plus live events through
                17TRACK (TRACK17_API_KEY, 3,000+ carriers, automatic carrier detection) — see services/track17.js.
     rates      DHL Express and Aramex directly (services/couriers.js), and every carrier marked `easypost` through
                the EasyPost multi-carrier API (EASYPOST_API_KEY, services/carriers/easypost.js).
     labels     DHL Express and Aramex directly; EasyPost carriers only when EASYPOST_LABELS=1 (labels cost money).
     inbound    SFC and 4PX consolidation warehouses (services/carriers/carrierGateway.js, CARRIER_MOCK_MODE).
   Account-level connections (a contract with each carrier inside EasyPost, DHL/Aramex credentials) are configured by
   the owner; this module only reports which ones are present, never their values.

   Tracking URL templates use {n} for the URL-encoded tracking number. Detection patterns are heuristics: they rank
   candidates, they never decide alone; 17TRACK confirms the carrier when it is connected. */
'use strict';

const T17 = 'https://t.17track.net/en#nums={n}';

// region: global | mena | europe | americas | asia | africa | oceania
// type:   express | postal | ecommerce | regional | freight
// easypost: the EasyPost carrier name (rates through EasyPost when the account has that carrier)
// upu: two-letter country suffix of UPU S10 numbers (RR123456789CN) handled by this postal operator
const CARRIERS = [
  // ---- Global express integrators ----
  { key: 'dhl', name: 'DHL Express', name_ar: 'دي إتش إل إكسبريس', region: 'global', type: 'express', website: 'https://www.dhl.com', track: 'https://www.dhl.com/global-en/home/tracking/tracking-express.html?submit=1&tracking-id={n}', direct: 'dhl', easypost: 'DHLExpress', patterns: [/^\d{10}$/, /^JJD\d{18}$/i] },
  { key: 'fedex', name: 'FedEx', name_ar: 'فيديكس', region: 'global', type: 'express', website: 'https://www.fedex.com', track: 'https://www.fedex.com/fedextrack/?trknbr={n}', easypost: 'FedEx', patterns: [/^\d{12}$/, /^\d{15}$/, /^\d{20}$/, /^\d{22}$/] },
  { key: 'ups', name: 'UPS', name_ar: 'يو بي إس', region: 'global', type: 'express', website: 'https://www.ups.com', track: 'https://www.ups.com/track?tracknum={n}', easypost: 'UPS', patterns: [/^1Z[0-9A-Z]{16}$/i, /^T\d{10}$/i] },
  { key: 'tnt', name: 'TNT', name_ar: 'تي إن تي', region: 'global', type: 'express', website: 'https://www.tnt.com', track: 'https://www.tnt.com/express/en_gc/site/shipping-tools/tracking.html?searchType=con&cons={n}', patterns: [/^GE\d{9}WW$/i] },
  { key: 'aramex', name: 'Aramex', name_ar: 'أرامكس', region: 'mena', type: 'express', website: 'https://www.aramex.com', track: 'https://www.aramex.com/track/results?ShipmentNumber={n}', direct: 'aramex', patterns: [/^\d{11}$/, /^\d{12}$/] },
  { key: 'dhl_ecommerce', name: 'DHL eCommerce', name_ar: 'دي إتش إل للتجارة الإلكترونية', region: 'global', type: 'ecommerce', website: 'https://www.dhl.com/ecommerce', track: 'https://www.dhl.com/global-en/home/tracking.html?tracking-id={n}', easypost: 'DhlEcs', patterns: [/^GM\d{16,18}$/i, /^LX\d{9}DE$/i] },

  // ---- Middle East & North Africa ----
  { key: 'smsa', name: 'SMSA Express', name_ar: 'سمسا إكسبريس', region: 'mena', type: 'express', countries: ['SA'], website: 'https://www.smsaexpress.com', track: 'https://www.smsaexpress.com/trackingdetails?tracknumbers={n}', patterns: [/^29\d{10}$/] },
  { key: 'naqel', name: 'Naqel Express', name_ar: 'ناقل إكسبرس', region: 'mena', type: 'express', countries: ['SA'], website: 'https://www.naqelexpress.com', track: 'https://www.naqelexpress.com/en/sa/tracking/?waybills={n}' },
  { key: 'spl', name: 'Saudi Post (SPL)', name_ar: 'سبل - البريد السعودي', region: 'mena', type: 'postal', countries: ['SA'], website: 'https://splonline.com.sa', track: T17, upu: 'SA' },
  { key: 'emirates_post', name: 'Emirates Post', name_ar: 'بريد الإمارات', region: 'mena', type: 'postal', countries: ['AE'], website: 'https://www.emiratespost.ae', track: T17, upu: 'AE' },
  { key: 'qatar_post', name: 'Qatar Post', name_ar: 'بريد قطر', region: 'mena', type: 'postal', countries: ['QA'], website: 'https://www.qatarpost.qa', track: T17, upu: 'QA' },
  { key: 'kuwait_post', name: 'Kuwait Post', name_ar: 'البريد الكويتي', region: 'mena', type: 'postal', countries: ['KW'], website: 'https://www.moc.gov.kw', track: T17, upu: 'KW' },
  { key: 'oman_post', name: 'Oman Post', name_ar: 'بريد عُمان', region: 'mena', type: 'postal', countries: ['OM'], website: 'https://www.omanpost.om', track: T17, upu: 'OM' },
  { key: 'bahrain_post', name: 'Bahrain Post', name_ar: 'بريد البحرين', region: 'mena', type: 'postal', countries: ['BH'], website: 'https://www.mtt.gov.bh', track: T17, upu: 'BH' },
  { key: 'jordan_post', name: 'Jordan Post', name_ar: 'البريد الأردني', region: 'mena', type: 'postal', countries: ['JO'], website: 'https://www.jordanpost.com.jo', track: T17, upu: 'JO' },
  { key: 'egypt_post', name: 'Egypt Post', name_ar: 'البريد المصري', region: 'mena', type: 'postal', countries: ['EG'], website: 'https://egyptpost.gov.eg', track: T17, upu: 'EG' },
  { key: 'libya_post', name: 'Libya Post', name_ar: 'بريد ليبيا', region: 'mena', type: 'postal', countries: ['LY'], website: 'https://libyapost.ly', track: T17, upu: 'LY' },
  { key: 'tunisia_post', name: 'La Poste Tunisienne', name_ar: 'البريد التونسي', region: 'mena', type: 'postal', countries: ['TN'], website: 'https://www.poste.tn', track: T17, upu: 'TN' },
  { key: 'algeria_post', name: 'Algérie Poste', name_ar: 'بريد الجزائر', region: 'mena', type: 'postal', countries: ['DZ'], website: 'https://www.poste.dz', track: T17, upu: 'DZ' },
  { key: 'barid_maroc', name: 'Barid Al-Maghrib', name_ar: 'بريد المغرب', region: 'mena', type: 'postal', countries: ['MA'], website: 'https://www.poste.ma', track: T17, upu: 'MA' },
  { key: 'iraq_post', name: 'Iraqi Post', name_ar: 'البريد العراقي', region: 'mena', type: 'postal', countries: ['IQ'], website: 'https://post.iq', track: T17, upu: 'IQ' },
  { key: 'turkey_ptt', name: 'PTT (Türkiye)', name_ar: 'البريد التركي PTT', region: 'mena', type: 'postal', countries: ['TR'], website: 'https://www.ptt.gov.tr', track: T17, upu: 'TR' },
  { key: 'imile', name: 'iMile', name_ar: 'آي مايل', region: 'mena', type: 'ecommerce', countries: ['AE', 'SA', 'KW', 'OM', 'BH', 'QA', 'EG', 'MA'], website: 'https://www.imile.com', track: 'https://www.imile.com/track/?waybillNo={n}', patterns: [/^\d{13}$/] },
  { key: 'jt_express', name: 'J&T Express', name_ar: 'جي آند تي إكسبريس', region: 'asia', type: 'ecommerce', countries: ['SA', 'AE', 'EG', 'ID', 'MY', 'PH', 'TH', 'VN', 'MX', 'BR'], website: 'https://www.jtexpress.com', track: T17, patterns: [/^JT\d{13}$/i, /^JNT[A-Z0-9]{9,}$/i] },

  // ---- Europe ----
  { key: 'royal_mail', name: 'Royal Mail', name_ar: 'رويال ميل', region: 'europe', type: 'postal', countries: ['GB'], website: 'https://www.royalmail.com', track: 'https://www.royalmail.com/track-your-item#/tracking-results/{n}', upu: 'GB' },
  { key: 'parcelforce', name: 'Parcelforce Worldwide', name_ar: 'بارسل فورس', region: 'europe', type: 'express', countries: ['GB'], website: 'https://www.parcelforce.com', track: 'https://www.parcelforce.com/track-trace?trackNumber={n}', easypost: 'Parcelforce', patterns: [/^[A-Z]{2}\d{7}$/i] },
  { key: 'evri', name: 'Evri', name_ar: 'إيفري', region: 'europe', type: 'ecommerce', countries: ['GB'], website: 'https://www.evri.com', track: 'https://www.evri.com/track/parcel/{n}', patterns: [/^[A-Z]\d{2}[A-Z0-9]{13}$/i] },
  { key: 'dpd', name: 'DPD', name_ar: 'دي بي دي', region: 'europe', type: 'express', website: 'https://www.dpd.com', track: 'https://tracking.dpd.de/status/en_US/parcel/{n}', easypost: 'DPD', patterns: [/^\d{14}$/] },
  { key: 'gls', name: 'GLS', name_ar: 'جي إل إس', region: 'europe', type: 'express', website: 'https://gls-group.com', track: 'https://gls-group.com/GROUP/en/parcel-tracking?match={n}', patterns: [/^\d{11}$/] },
  { key: 'deutsche_post', name: 'Deutsche Post / DHL Paket', name_ar: 'البريد الألماني', region: 'europe', type: 'postal', countries: ['DE'], website: 'https://www.deutschepost.de', track: 'https://www.dhl.de/en/privatkunden/pakete-empfangen/verfolgen.html?piececode={n}', upu: 'DE', patterns: [/^00340\d{15}$/] },
  { key: 'la_poste', name: 'La Poste / Colissimo', name_ar: 'البريد الفرنسي', region: 'europe', type: 'postal', countries: ['FR'], website: 'https://www.laposte.fr', track: 'https://www.laposte.fr/outils/suivre-vos-envois?code={n}', upu: 'FR' },
  { key: 'chronopost', name: 'Chronopost', name_ar: 'كرونوبوست', region: 'europe', type: 'express', countries: ['FR'], website: 'https://www.chronopost.fr', track: 'https://www.chronopost.fr/tracking-no-cms/suivi-page?listeNumerosLT={n}', patterns: [/^[A-Z]{2}\d{9}FR$/i] },
  { key: 'postnl', name: 'PostNL', name_ar: 'بوست إن إل', region: 'europe', type: 'postal', countries: ['NL'], website: 'https://www.postnl.nl', track: 'https://jouw.postnl.nl/track-and-trace/{n}', upu: 'NL', patterns: [/^3S[A-Z0-9]{11,13}$/i] },
  { key: 'bpost', name: 'bpost', name_ar: 'البريد البلجيكي', region: 'europe', type: 'postal', countries: ['BE'], website: 'https://www.bpost.be', track: 'https://track.bpost.cloud/btr/web/#/search?itemCode={n}', upu: 'BE' },
  { key: 'poste_italiane', name: 'Poste Italiane', name_ar: 'البريد الإيطالي', region: 'europe', type: 'postal', countries: ['IT'], website: 'https://www.poste.it', track: 'https://www.poste.it/cerca/index.html#/risultati-spedizioni/{n}', upu: 'IT' },
  { key: 'correos', name: 'Correos', name_ar: 'البريد الإسباني', region: 'europe', type: 'postal', countries: ['ES'], website: 'https://www.correos.es', track: 'https://www.correos.es/es/en/tools/tracker/items/details?tracking-number={n}', upu: 'ES' },
  { key: 'ctt', name: 'CTT Portugal', name_ar: 'البريد البرتغالي', region: 'europe', type: 'postal', countries: ['PT'], website: 'https://www.ctt.pt', track: T17, upu: 'PT' },
  { key: 'swiss_post', name: 'Swiss Post', name_ar: 'البريد السويسري', region: 'europe', type: 'postal', countries: ['CH'], website: 'https://www.post.ch', track: 'https://service.post.ch/ekp-web/ui/entry/search/{n}', upu: 'CH' },
  { key: 'austrian_post', name: 'Austrian Post', name_ar: 'البريد النمساوي', region: 'europe', type: 'postal', countries: ['AT'], website: 'https://www.post.at', track: 'https://www.post.at/s/sendungssuche?snr={n}', upu: 'AT' },
  { key: 'postnord', name: 'PostNord', name_ar: 'بوست نورد', region: 'europe', type: 'postal', countries: ['SE', 'DK'], website: 'https://www.postnord.com', track: 'https://tracking.postnord.com/en/?id={n}', upu: 'SE' },
  { key: 'posten_norge', name: 'Posten Norge', name_ar: 'البريد النرويجي', region: 'europe', type: 'postal', countries: ['NO'], website: 'https://www.posten.no', track: 'https://sporing.posten.no/sporing/{n}', upu: 'NO' },
  { key: 'posti', name: 'Posti', name_ar: 'البريد الفنلندي', region: 'europe', type: 'postal', countries: ['FI'], website: 'https://www.posti.fi', track: 'https://www.posti.fi/en/tracking#/lahetys/{n}', upu: 'FI' },
  { key: 'an_post', name: 'An Post', name_ar: 'البريد الأيرلندي', region: 'europe', type: 'postal', countries: ['IE'], website: 'https://www.anpost.com', track: 'https://www.anpost.com/Post-Parcels/Track/History?item={n}', upu: 'IE' },
  { key: 'poczta_polska', name: 'Poczta Polska', name_ar: 'البريد البولندي', region: 'europe', type: 'postal', countries: ['PL'], website: 'https://www.poczta-polska.pl', track: T17, upu: 'PL' },
  { key: 'inpost', name: 'InPost', name_ar: 'إن بوست', region: 'europe', type: 'ecommerce', countries: ['PL', 'GB', 'IT', 'FR'], website: 'https://inpost.eu', track: 'https://inpost.pl/sledzenie-przesylek?number={n}', patterns: [/^\d{24}$/] },
  { key: 'maltapost', name: 'MaltaPost', name_ar: 'بريد مالطا', region: 'europe', type: 'postal', countries: ['MT'], website: 'https://www.maltapost.com', track: 'https://www.maltapost.com/tracking/?itemcode={n}', upu: 'MT' },
  { key: 'hellenic_post', name: 'ELTA Hellenic Post', name_ar: 'البريد اليوناني', region: 'europe', type: 'postal', countries: ['GR'], website: 'https://www.elta.gr', track: T17, upu: 'GR' },

  // ---- Americas ----
  { key: 'usps', name: 'USPS', name_ar: 'البريد الأمريكي', region: 'americas', type: 'postal', countries: ['US'], website: 'https://www.usps.com', track: 'https://tools.usps.com/go/TrackConfirmAction?tLabels={n}', easypost: 'USPS', upu: 'US', patterns: [/^(94|93|92|95)\d{20}$/, /^420\d{5}(9[1-5])\d{20}$/] },
  { key: 'canada_post', name: 'Canada Post', name_ar: 'البريد الكندي', region: 'americas', type: 'postal', countries: ['CA'], website: 'https://www.canadapost-postescanada.ca', track: 'https://www.canadapost-postescanada.ca/track-reperage/en#/details/{n}', easypost: 'CanadaPost', upu: 'CA', patterns: [/^\d{16}$/] },
  { key: 'purolator', name: 'Purolator', name_ar: 'بيورولاتور', region: 'americas', type: 'express', countries: ['CA'], website: 'https://www.purolator.com', track: 'https://www.purolator.com/en/shipping/tracker?pins={n}', easypost: 'Purolator' },
  { key: 'correios', name: 'Correios (Brazil)', name_ar: 'البريد البرازيلي', region: 'americas', type: 'postal', countries: ['BR'], website: 'https://www.correios.com.br', track: T17, upu: 'BR' },
  { key: 'estafeta', name: 'Estafeta', name_ar: 'إستافيتا', region: 'americas', type: 'express', countries: ['MX'], website: 'https://www.estafeta.com', track: T17, easypost: 'Estafeta' },
  { key: 'ontrac', name: 'OnTrac', name_ar: 'أون تراك', region: 'americas', type: 'regional', countries: ['US'], website: 'https://www.ontrac.com', track: 'https://www.ontrac.com/tracking/?number={n}', easypost: 'OnTrac', patterns: [/^[CD]\d{14}$/i] },

  // ---- Asia ----
  { key: 'china_post', name: 'China Post / EMS', name_ar: 'البريد الصيني', region: 'asia', type: 'postal', countries: ['CN'], website: 'https://www.ems.com.cn', track: T17, upu: 'CN' },
  { key: 'cainiao', name: 'Cainiao', name_ar: 'كاينياو', region: 'asia', type: 'ecommerce', countries: ['CN'], website: 'https://global.cainiao.com', track: 'https://global.cainiao.com/newDetail.htm?mailNoList={n}', patterns: [/^LP\d{12,16}$/i, /^CAINIAO[A-Z0-9]+$/i, /^CNG[A-Z0-9]{9,}$/i] },
  { key: 'sf_express', name: 'SF Express', name_ar: 'إس إف إكسبريس', region: 'asia', type: 'express', countries: ['CN', 'HK'], website: 'https://www.sf-international.com', track: 'https://www.sf-international.com/us/en/dynamic_function/waybill/#search/bill-number/{n}', patterns: [/^SF\d{12,13}$/i] },
  { key: 'yunexpress', name: 'YunExpress', name_ar: 'يون إكسبريس', region: 'asia', type: 'ecommerce', countries: ['CN'], website: 'https://www.yunexpress.com', track: 'https://www.yuntrack.com/parcelTracking?id={n}', patterns: [/^YT\d{16}$/i] },
  { key: '4px', name: '4PX', name_ar: 'فور بي إكس', region: 'asia', type: 'ecommerce', countries: ['CN'], website: 'https://www.4px.com', track: 'https://track.4px.com/#/result/0/{n}', inbound: true, patterns: [/^4PX\d{10,}(CN)?$/i] },
  { key: 'sfc', name: 'SFC (SendFromChina)', name_ar: 'إس إف سي', region: 'asia', type: 'ecommerce', countries: ['CN'], website: 'https://www.sendfromchina.com', track: T17, inbound: true, patterns: [/^SFC[A-Z0-9]{8,}$/i, /^WW[A-Z0-9]{10,}$/i] },
  { key: 'yanwen', name: 'Yanwen', name_ar: 'يانوين', region: 'asia', type: 'ecommerce', countries: ['CN'], website: 'https://www.yw56.com.cn', track: 'https://track.yw56.com.cn/en/querydel?nums={n}', patterns: [/^UG\d{9}YP$/i, /^Y[A-Z]\d{9}YP$/i] },
  { key: 'hk_post', name: 'Hongkong Post', name_ar: 'بريد هونغ كونغ', region: 'asia', type: 'postal', countries: ['HK'], website: 'https://www.hongkongpost.hk', track: T17, upu: 'HK' },
  { key: 'japan_post', name: 'Japan Post', name_ar: 'البريد الياباني', region: 'asia', type: 'postal', countries: ['JP'], website: 'https://www.post.japanpost.jp', track: 'https://trackings.post.japanpost.jp/services/srv/search/direct?reqCodeNo1={n}&locale=en', upu: 'JP' },
  { key: 'yamato', name: 'Yamato Transport', name_ar: 'ياماتو', region: 'asia', type: 'express', countries: ['JP'], website: 'https://www.kuronekoyamato.co.jp', track: T17, patterns: [/^\d{12}$/] },
  { key: 'korea_post', name: 'Korea Post', name_ar: 'البريد الكوري', region: 'asia', type: 'postal', countries: ['KR'], website: 'https://www.epost.go.kr', track: T17, upu: 'KR' },
  { key: 'singpost', name: 'Singapore Post', name_ar: 'بريد سنغافورة', region: 'asia', type: 'postal', countries: ['SG'], website: 'https://www.singpost.com', track: 'https://www.singpost.com/track-items?trackingid={n}', upu: 'SG' },
  { key: 'ninja_van', name: 'Ninja Van', name_ar: 'نينجا فان', region: 'asia', type: 'ecommerce', countries: ['SG', 'MY', 'ID', 'PH', 'TH', 'VN'], website: 'https://www.ninjavan.co', track: 'https://www.ninjavan.co/en-sg/tracking?id={n}' },
  { key: 'india_post', name: 'India Post', name_ar: 'البريد الهندي', region: 'asia', type: 'postal', countries: ['IN'], website: 'https://www.indiapost.gov.in', track: T17, upu: 'IN' },
  { key: 'delhivery', name: 'Delhivery', name_ar: 'ديليفري', region: 'asia', type: 'express', countries: ['IN'], website: 'https://www.delhivery.com', track: 'https://www.delhivery.com/track/package/{n}' },
  { key: 'blue_dart', name: 'Blue Dart', name_ar: 'بلو دارت', region: 'asia', type: 'express', countries: ['IN'], website: 'https://www.bluedart.com', track: T17 },
  { key: 'pakistan_post', name: 'Pakistan Post', name_ar: 'البريد الباكستاني', region: 'asia', type: 'postal', countries: ['PK'], website: 'https://www.pakpost.gov.pk', track: T17, upu: 'PK' },
  { key: 'thailand_post', name: 'Thailand Post', name_ar: 'البريد التايلاندي', region: 'asia', type: 'postal', countries: ['TH'], website: 'https://www.thailandpost.co.th', track: T17, upu: 'TH' },
  { key: 'malaysia_post', name: 'Pos Malaysia', name_ar: 'البريد الماليزي', region: 'asia', type: 'postal', countries: ['MY'], website: 'https://www.pos.com.my', track: T17, upu: 'MY' },

  // ---- Africa ----
  { key: 'south_africa_post', name: 'South African Post Office', name_ar: 'بريد جنوب أفريقيا', region: 'africa', type: 'postal', countries: ['ZA'], website: 'https://www.postoffice.co.za', track: T17, upu: 'ZA' },
  { key: 'nigeria_post', name: 'NIPOST', name_ar: 'البريد النيجيري', region: 'africa', type: 'postal', countries: ['NG'], website: 'https://www.nipost.gov.ng', track: T17, upu: 'NG' },
  { key: 'posta_kenya', name: 'Posta Kenya', name_ar: 'بريد كينيا', region: 'africa', type: 'postal', countries: ['KE'], website: 'https://www.posta.co.ke', track: T17, upu: 'KE' },
  { key: 'sudan_post', name: 'Sudapost', name_ar: 'البريد السوداني', region: 'africa', type: 'postal', countries: ['SD'], website: 'https://sudapost.sd', track: T17, upu: 'SD' },

  // ---- Oceania ----
  { key: 'australia_post', name: 'Australia Post', name_ar: 'البريد الأسترالي', region: 'oceania', type: 'postal', countries: ['AU'], website: 'https://auspost.com.au', track: 'https://auspost.com.au/mypost/track/#/details/{n}', easypost: 'AustraliaPost', upu: 'AU' },
  { key: 'nz_post', name: 'NZ Post', name_ar: 'بريد نيوزيلندا', region: 'oceania', type: 'postal', countries: ['NZ'], website: 'https://www.nzpost.co.nz', track: 'https://www.nzpost.co.nz/tools/tracking?trackid={n}', upu: 'NZ' }
];

const REGIONS = [
  { key: 'global', name: 'Global', name_ar: 'عالمية' },
  { key: 'mena', name: 'Middle East & North Africa', name_ar: 'الشرق الأوسط وشمال أفريقيا' },
  { key: 'europe', name: 'Europe', name_ar: 'أوروبا' },
  { key: 'americas', name: 'Americas', name_ar: 'الأمريكتان' },
  { key: 'asia', name: 'Asia', name_ar: 'آسيا' },
  { key: 'africa', name: 'Africa', name_ar: 'أفريقيا' },
  { key: 'oceania', name: 'Oceania', name_ar: 'أوقيانوسيا' }
];
const TYPES = { express: 'Express', postal: 'Postal', ecommerce: 'E-commerce', regional: 'Regional', freight: 'Freight' };

const BY_KEY = new Map(CARRIERS.map((c) => [c.key, c]));
const BY_UPU = new Map(CARRIERS.filter((c) => c.upu).map((c) => [c.upu, c]));
const get = (key) => BY_KEY.get(String(key || '').toLowerCase()) || null;

/** Tracking numbers: upper case, no spaces or dashes; 4–40 letters and digits, otherwise null. */
function normNumber(v) {
  const s = String(v || '').replace(/[\s-]/g, '').toUpperCase();
  return /^[A-Z0-9]{4,40}$/.test(s) ? s : null;
}

/** The carrier's tracking page for a number (17TRACK for an unknown carrier). Null without a valid number. */
function trackingUrl(key, number) {
  const n = normNumber(number);
  if (!n) return null;
  const c = get(key);
  return (c ? c.track : T17).replace('{n}', encodeURIComponent(n));
}

/**
 * Likely carriers for a tracking number, best first. UPU S10 numbers (two letters, 9 digits, country code) go to
 * that country's postal operator; then carrier-specific patterns. Always ends with 17TRACK auto-detection.
 */
function detect(number) {
  const n = normNumber(number);
  if (!n) return { number: null, candidates: [] };
  const out = [];
  const add = (c, confidence, reason) => { if (c && !out.some((x) => x.key === c.key)) out.push({ key: c.key, name: c.name, name_ar: c.name_ar, confidence, reason, url: trackingUrl(c.key, n) }); };
  const s10 = n.match(/^([A-Z]{2})(\d{8})(\d)([A-Z]{2})$/);
  if (s10 && s10Valid(s10[2], Number(s10[3]))) {
    // Some e-commerce carriers issue S10-looking numbers with their own suffix (Yanwen …YP); patterns win there.
    for (const c of CARRIERS) if ((c.patterns || []).some((re) => re.test(n))) add(c, 'high', 'pattern');
    add(BY_UPU.get(s10[4]), 'high', 'upu-s10');
  }
  // A pattern with a literal prefix (1Z…, LP…, SF…) is stronger evidence than a bare shape (16 characters, 12 digits).
  const prefixed = (re) => /^\^(?:[A-Z0-9]|\((?:\?:)?[A-Z0-9])/i.test(re.source);
  const hits = [];
  for (const c of CARRIERS) {
    const m = (c.patterns || []).filter((re) => re.test(n));
    if (m.length) hits.push({ c, strong: m.some(prefixed) });
  }
  hits.sort((a, b) => Number(b.strong) - Number(a.strong));
  for (const h of hits) add(h.c, out.length || !h.strong ? 'medium' : 'high', 'pattern');
  // Purely numeric numbers fit several carriers' formats: never claim certainty for them.
  // A numeric number with a carrier prefix (USPS 94…) stays "medium" for the first candidate.
  if (/^\d+$/.test(n)) out.forEach((x, i) => { if (x.reason === 'pattern') x.confidence = (i === 0 && hits[0].strong) || out.length === 1 ? 'medium' : 'low'; });
  out.push({ key: 'auto', name: 'Automatic detection (17TRACK)', name_ar: 'تحديد تلقائي (17TRACK)', confidence: 'fallback', reason: '17track', url: T17.replace('{n}', encodeURIComponent(n)) });
  return { number: n, candidates: out };
}

/** UPU S10 check digit (weights 8 6 4 2 3 5 9 7, mod 11). */
function s10Valid(digits, check) {
  const w = [8, 6, 4, 2, 3, 5, 9, 7];
  const sum = [...digits].reduce((a, d, i) => a + Number(d) * w[i], 0);
  let c = 11 - (sum % 11);
  if (c === 10) c = 0; else if (c === 11) c = 5;
  return c === check;
}

/** What the API and the public page show: no regexes, no internal flags. */
function publicCarrier(c, conn = null) {
  return {
    key: c.key, name: c.name, name_ar: c.name_ar, region: c.region, type: c.type, countries: c.countries || [],
    website: c.website, services: services(c, conn)
  };
}

/** Which services Kinan offers with this carrier right now (conn = connections(), or none for the static view). */
function services(c, conn) {
  const s = ['tracking'];
  if (!conn) return s;
  if ((c.direct === 'dhl' && conn.dhl) || (c.direct === 'aramex' && conn.aramex) || (c.easypost && conn.easypost)) s.push('rates');
  if ((c.direct === 'dhl' && conn.dhl) || (c.direct === 'aramex' && conn.aramex) || (c.easypost && conn.easypost && conn.easypost_labels)) s.push('labels');
  if (c.inbound) s.push('consolidation');
  return s;
}

const has = (...keys) => keys.every((k) => String(process.env[k] || '').trim());
/** Which integrations are configured (booleans only; values are never read out). */
function connections() {
  return {
    track17: has('TRACK17_API_KEY'),
    dhl: has('DHL_API_KEY', 'DHL_API_SECRET', 'DHL_ACCOUNT'),
    aramex: has('ARAMEX_USERNAME', 'ARAMEX_PASSWORD', 'ARAMEX_ACCOUNT', 'ARAMEX_PIN'),
    easypost: has('EASYPOST_API_KEY'),
    easypost_labels: has('EASYPOST_API_KEY') && process.env.EASYPOST_LABELS === '1',
    sendcloud: has('SENDCLOUD_PUBLIC_KEY', 'SENDCLOUD_SECRET_KEY'),
    sendcloud_labels: has('SENDCLOUD_PUBLIC_KEY', 'SENDCLOUD_SECRET_KEY') && process.env.SENDCLOUD_LABELS === '1',
    consolidation_mode: require('./adapters').mode()
  };
}

/** Admin overview: each integration, what it covers and which settings are missing (names only). */
function adminOverview() {
  const conn = connections();
  const missing = (...keys) => keys.filter((k) => !has(k));
  const integrations = [
    { key: 'track17', name: '17TRACK', covers: 'Live tracking events for 3,000+ carriers worldwide', connected: conn.track17, missing: missing('TRACK17_API_KEY') },
    { key: 'easypost', name: 'EasyPost', covers: `Rates${conn.easypost_labels ? ' and labels' : ''} for ${CARRIERS.filter((c) => c.easypost).map((c) => c.name).join(', ')} and every other carrier enabled in the EasyPost account`, connected: conn.easypost, labels: conn.easypost_labels, missing: missing('EASYPOST_API_KEY') },
    { key: 'sendcloud', name: 'Sendcloud', covers: `Kinan Ship prices${conn.sendcloud_labels ? ' and labels' : ''} for parcels sent from AT, BE, DE, ES, FR, GB, IT and NL; not for shop orders from China`, connected: conn.sendcloud, labels: conn.sendcloud_labels, missing: missing('SENDCLOUD_PUBLIC_KEY', 'SENDCLOUD_SECRET_KEY') },
    { key: 'dhl', name: 'DHL Express (MyDHL API)', covers: 'Rates and labels', connected: conn.dhl, missing: missing('DHL_API_KEY', 'DHL_API_SECRET', 'DHL_ACCOUNT') },
    { key: 'aramex', name: 'Aramex (Shipping API v2)', covers: 'Rates and labels', connected: conn.aramex, missing: missing('ARAMEX_USERNAME', 'ARAMEX_PASSWORD', 'ARAMEX_ACCOUNT', 'ARAMEX_PIN') },
    { key: 'consolidation', name: 'SFC / 4PX consolidation', covers: 'Inbound notices and consolidated DDP orders', connected: conn.consolidation_mode === 'LIVE', mode: conn.consolidation_mode, missing: [] }
  ];
  return { integrations, carriers: CARRIERS.map((c) => publicCarrier(c, conn)), total: CARRIERS.length };
}

function list({ region, type, q } = {}) {
  const conn = connections();
  const needle = String(q || '').trim().toLowerCase().slice(0, 60);
  const items = CARRIERS.filter((c) => (!region || c.region === region) && (!type || c.type === type) &&
    (!needle || [c.name, c.name_ar, c.key, ...(c.countries || [])].some((v) => String(v).toLowerCase().includes(needle))))
    .map((c) => publicCarrier(c, conn));
  return { carriers: items, total: items.length, regions: REGIONS, types: TYPES, live_tracking: conn.track17 };
}

module.exports = { CARRIERS, REGIONS, TYPES, get, normNumber, trackingUrl, detect, s10Valid, list, connections, adminOverview, publicCarrier };
