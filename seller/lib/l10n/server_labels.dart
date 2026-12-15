// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'seller_localizations.dart';

/// Order and supplier status labels arrive in English from the server (`ORDER_STATUS_LABEL`, `SELLER_DIRECT_LABEL`,
/// `TB_STATUS_LABEL` and the supplier labels in src/). The website translates them by their exact text; so does the app.
/// An unknown label is shown as the server sent it.
String serverLabel(SellerLocalizations t, String label) => switch (label) {
  "Awaiting payment" => t.slAwaitingPayment,
  "Paid" => t.slPaid,
  "Preparing your order" => t.slPreparingYourOrder,
  "Quality check" => t.slQualityCheck,
  "Ready to ship" => t.slReadyToShip,
  "Shipped" => t.slShipped,
  "Delivered" => t.slDelivered,
  "Cancelled" => t.slCancelled,
  "Refunded" => t.slRefunded,
  "Needs attention" => t.slNeedsAttention,
  "Kinan is ordering it" => t.slKinanIsOrderingIt,
  "Ordered by Kinan" => t.slOrderedByKinan,
  "Being prepared" => t.slBeingPrepared,
  "Shipped to the customer" => t.slShippedToTheCustomer,
  "Kinan is replacing the supplier order" => t.slKinanIsReplacingTheSupplierOrder,
  "To buy manually from the supplier" => t.slToBuyManuallyFromTheSupplier,
  "Bought — waiting for supplier shipment" => t.slBoughtWaitingForSupplierShipment,
  "Submitting" => t.slSubmitting,
  "Being created" => t.slBeingCreated,
  "Awaiting seller payment" => t.slAwaitingSellerPayment,
  "Paid, awaiting supplier shipment" => t.slPaidAwaitingSupplierShipment,
  "Shipped to warehouse" => t.slShippedToWarehouse,
  "Closed" => t.slClosed,
  "Creation failed" => t.slCreationFailed,
  "To order on AliExpress" => t.slToOrderOnAliexpress,
  "Ordered — pay it on AliExpress" => t.slOrderedPayItOnAliexpress,
  "Paid — AliExpress preparing" => t.slPaidAliexpressPreparing,
  "Cancelled on AliExpress" => t.slCancelledOnAliexpress,
  "To order on CJ" => t.slToOrderOnCj,
  "Created on CJ — waiting for payment" => t.slCreatedOnCjWaitingForPayment,
  "Paid — CJ is preparing it" => t.slPaidCjIsPreparingIt,
  "Cancelled on CJ" => t.slCancelledOnCj,
  "To order on Banggood" => t.slToOrderOnBanggood,
  "Created on Banggood — pay it on banggood.com → ApiOrderList" => t.slCreatedOnBanggoodPayItOnBanggoodComApiorderlist,
  "Paid — Banggood is preparing it" => t.slPaidBanggoodIsPreparingIt,
  "Cancelled on Banggood" => t.slCancelledOnBanggood,
  "Kinan is handling it" => t.slKinanIsHandlingIt,
  _ => label,
};
