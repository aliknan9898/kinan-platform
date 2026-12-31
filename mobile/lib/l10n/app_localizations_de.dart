// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for German (`de`).
class AppLocalizationsDe extends AppLocalizations {
  AppLocalizationsDe([String locale = 'de']) : super(locale);

  @override
  String get appTitle => 'Kinan Shop';

  @override
  String get homeGuestGreeting => 'Stöbern Sie frei – ganz ohne Konto.';

  @override
  String homeSignedInGreeting(String name) {
    return 'Angemeldet als $name';
  }

  @override
  String get homeExpired =>
      'Ihre Sitzung ist abgelaufen. Melden Sie sich an der Kasse wieder an – Sie können weiter stöbern.';

  @override
  String get accountTitle => 'Konto';

  @override
  String get signOut => 'Abmelden';

  @override
  String get deleteAccountEntry => 'Konto löschen';

  @override
  String get deleteTitle => 'Ihr Konto löschen';

  @override
  String get deleteIntro =>
      'Das Löschen Ihres Kontos ist endgültig und kann nicht rückgängig gemacht werden.';

  @override
  String get deleteRemovedHeading => 'Sofort gelöscht';

  @override
  String get deleteRemovedProfile =>
      'Ihr Profil: Name, E-Mail-Adresse und Telefonnummer';

  @override
  String get deleteRemovedAddresses => 'Ihre gespeicherten Lieferadressen';

  @override
  String get deleteRemovedSignIn =>
      'Ihre Anmeldesitzungen und die Verknüpfung mit Apple oder Google';

  @override
  String get deleteRemovedCards => 'Gespeicherte Zahlungskarten';

  @override
  String get deleteRemovedOther =>
      'Ihre Wunschliste, Ihr Warenkorb, Ihre Benachrichtigungseinstellungen und alles, was diese App auf diesem Telefon speichert';

  @override
  String get deleteRemovedReviews =>
      'Ihre Bewertungen bleiben bei den Produkten stehen, angezeigt als „Kinan-Kunde“';

  @override
  String get deleteKeptHeading =>
      'Aufbewahrt, weil britisches Recht es verlangt';

  @override
  String get deleteKeptBody =>
      'Daten zu abgeschlossenen Bestellungen und Zahlungen, einschließlich der Lieferangaben, werden so lange aufbewahrt, wie es das britische Steuer- und Rechnungslegungsrecht verlangt (in der Regel 6 Jahre). Sie sind nicht mehr mit einem Konto verknüpft, bei dem Sie sich anmelden können, und dienen nur gesetzlichen Pflichten wie HMRC-Aufzeichnungen, Erstattungen und Betrugsprävention.';

  @override
  String get deleteChecking => 'Ihr Konto wird geprüft…';

  @override
  String get deleteCheckFailed =>
      'Ihr Konto konnte nicht geprüft werden. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.';

  @override
  String get retry => 'Erneut versuchen';

  @override
  String deleteBlockedOrders(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Sie haben $count Bestellungen unterwegs.',
      one: 'Sie haben 1 Bestellung unterwegs.',
    );
    return '$_temp0 Sie können das Konto löschen, sobald alles zugestellt oder storniert ist.';
  }

  @override
  String get deleteBlockedReturns =>
      'Sie haben eine offene Rückgabe. Sie können das Konto löschen, sobald sie abgeschlossen ist.';

  @override
  String deleteRefundBalanceNotice(String amount) {
    return 'Sie haben noch ein Erstattungsguthaben von $amount. Es verfällt, wenn das Konto gelöscht wird.';
  }

  @override
  String get deleteRefundBalanceForfeit =>
      'Ich verzichte auf mein Erstattungsguthaben';

  @override
  String get deleteUnderstand =>
      'Mir ist bewusst, dass mein Konto endgültig gelöscht wird';

  @override
  String get deletePasswordLabel => 'Passwort';

  @override
  String get deletePasswordHelp =>
      'Geben Sie Ihr Passwort ein, um Ihre Identität zu bestätigen.';

  @override
  String get deleteReauthHelp =>
      'Melden Sie sich zur Bestätigung erneut mit der Methode an, die Sie für KINAN verwenden.';

  @override
  String get deleteWithPassword => 'Mein Konto löschen';

  @override
  String get deleteWithApple => 'Mit Apple bestätigen und löschen';

  @override
  String get deleteWithGoogle => 'Mit Google bestätigen und löschen';

  @override
  String get deletePhoneLabel => 'Telefonnummer';

  @override
  String get deleteSendCode => 'Code senden';

  @override
  String get deleteCodeLabel => '6-stelliger Code';

  @override
  String get deleteWithCode => 'Mit Code bestätigen und löschen';

  @override
  String get deleteInProgress => 'Ihr Konto wird gelöscht…';

  @override
  String get deleteDone => 'Ihr Konto wurde gelöscht.';

  @override
  String get deleteSessionEnded =>
      'Sie wurden abgemeldet. Falls Ihr Konto noch besteht, melden Sie sich an und versuchen Sie es erneut.';

  @override
  String get deleteErrWrongPassword => 'Dieses Passwort ist nicht richtig.';

  @override
  String get deleteErrReauth =>
      'Bestätigen Sie erneut Ihre Identität und löschen Sie dann das Konto.';

  @override
  String get deleteErrMismatch =>
      'Diese Anmeldung gehört zu einem anderen Konto. Verwenden Sie das Konto, mit dem Sie angemeldet sind.';

  @override
  String get deleteErrNotAllowed =>
      'Dieses Konto kann nicht in der App gelöscht werden. Bitte wenden Sie sich an den Support.';

  @override
  String get deleteErrNotSignedIn =>
      'Melden Sie sich an, um Ihr Konto zu löschen.';

  @override
  String get deleteErrFailed =>
      'KINAN ist nicht erreichbar. Ihr Konto wurde möglicherweise nicht gelöscht – versuchen Sie es erneut.';

  @override
  String get deleteWebLink =>
      'Sie können Ihr Konto auch auf kinan.shop löschen (Konto → Konto löschen).';

  @override
  String get linkSignInTitle => 'Zum Ansehen anmelden';

  @override
  String get linkSignInBody =>
      'Diese Seite gehört zu Ihren Bestellungen. Melden Sie sich mit dem Konto an, mit dem bestellt wurde; sie öffnet sich dann automatisch.';

  @override
  String get linkProductTitle => 'Produkt';

  @override
  String get linkShopTitle => 'Shop';

  @override
  String linkOrderTitle(String id) {
    return 'Bestellung $id';
  }

  @override
  String linkGroupTitle(String code) {
    return 'Versandgruppe $code';
  }

  @override
  String get linkTrackingTitle => 'Sendungsverfolgung';

  @override
  String linkTrackingBody(String carrier, String number) {
    return '$carrier $number';
  }

  @override
  String linkReturnTitle(String code) {
    return 'Rückgabe $code';
  }

  @override
  String get notificationView => 'Ansehen';

  @override
  String get errorNetwork =>
      'Keine Verbindung. Prüfen Sie Ihr Internet und versuchen Sie es erneut.';

  @override
  String get errorGeneric =>
      'Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.';

  @override
  String get ddpIncluded => 'Zoll und Steuern inklusive';

  @override
  String get qtyLess => 'Weniger';

  @override
  String get qtyMore => 'Mehr';

  @override
  String get navHome => 'Start';

  @override
  String get navSearch => 'Suchen';

  @override
  String get navCart => 'Warenkorb';

  @override
  String get navCategories => 'Kategorien';

  @override
  String get navAccount => 'Konto';

  @override
  String get homeFeatured => 'Gerade beliebt';

  @override
  String get homeEmpty => 'Neue Produkte sind unterwegs.';

  @override
  String get homeTrust =>
      'Der angezeigte Preis ist der Endpreis: Einfuhrzoll und MwSt. sind enthalten, bei der Lieferung fällt nichts mehr an.';

  @override
  String get searchHint => 'Produkte oder Shops suchen';

  @override
  String get searchStart => 'Durchsuchen Sie den gesamten KINAN-Katalog.';

  @override
  String searchNoResults(String query) {
    return 'Keine Ergebnisse für „$query“';
  }

  @override
  String get productNotAvailable => 'Lieferung in Ihr Land nicht verfügbar.';

  @override
  String get productOutOfStock => 'Nicht vorrätig';

  @override
  String get productChooseOption => 'Option wählen';

  @override
  String get addToCart => 'In den Warenkorb';

  @override
  String get addedToCart => 'Zum Warenkorb hinzugefügt';

  @override
  String get viewCart => 'Warenkorb ansehen';

  @override
  String get productDescription => 'Beschreibung';

  @override
  String productSoldBy(String shop) {
    return 'Verkauft von $shop';
  }

  @override
  String deliveryBusinessDays(int min, int max) {
    return 'Lieferung in $min–$max Werktagen';
  }

  @override
  String deliveryCalendarDays(int min, int max) {
    return 'Lieferung in $min–$max Tagen';
  }

  @override
  String get returns14 => '14 Tage Rückgaberecht';

  @override
  String get securePayment =>
      'Sichere Zahlung mit Apple Pay, Google Pay oder Karte';

  @override
  String get cartTitle => 'Warenkorb';

  @override
  String get cartEmpty => 'Ihr Warenkorb ist leer.';

  @override
  String get cartStartShopping => 'Jetzt einkaufen';

  @override
  String get cartRemove => 'Entfernen';

  @override
  String get cartSubtotal => 'Zwischensumme';

  @override
  String get cartSubtotalNote =>
      'Versand und Gesamtbetrag werden an der Kasse bestätigt.';

  @override
  String get cartCheckout => 'Zur Kasse';

  @override
  String get cartSyncPending =>
      'Auf diesem Telefon gespeichert. Wird mit Ihrem Konto synchronisiert, sobald Sie wieder online sind.';

  @override
  String get checkoutTitle => 'Kasse';

  @override
  String get checkoutAddress => 'Lieferadresse';

  @override
  String get fieldName => 'Vollständiger Name';

  @override
  String get fieldPhone => 'Telefon (für den Zusteller)';

  @override
  String get fieldCountry => 'Land';

  @override
  String get fieldCity => 'Ort';

  @override
  String get fieldLine1 => 'Adresszeile 1';

  @override
  String get fieldLine2 => 'Adresszeile 2 (optional)';

  @override
  String get fieldPostcode => 'Postleitzahl';

  @override
  String get fieldRequired => 'Erforderlich';

  @override
  String get checkoutDelivery => 'Lieferung';

  @override
  String get checkoutDeliveryFree => 'Kostenlos';

  @override
  String get checkoutEstimating => 'Versand wird berechnet…';

  @override
  String get checkoutTotalNote =>
      'Ihre Karte wird mit dem im Zahlungsfenster angezeigten Gesamtbetrag belastet.';

  @override
  String get checkoutPay => 'Zahlungspflichtig bestellen';

  @override
  String get checkoutPaid => 'Zahlung erhalten. Vielen Dank!';

  @override
  String get checkoutProcessing =>
      'Ihre Zahlung wird bestätigt. Ihre Bestellung wird in Kürze aktualisiert.';

  @override
  String get checkoutCancelled =>
      'Zahlung abgebrochen. Ihre Bestellung ist gespeichert: Sie können sie unter Ihren Bestellungen bezahlen.';

  @override
  String get checkoutFailed =>
      'Die Zahlung ist fehlgeschlagen. Ihnen wurde nichts berechnet.';

  @override
  String get checkoutUnavailable =>
      'Kartenzahlung ist derzeit nicht verfügbar. Ihre Bestellung ist gespeichert: Sie können sie unter Ihren Bestellungen bezahlen.';

  @override
  String get signInTitle => 'Zum Fortfahren anmelden';

  @override
  String get signInSubtitle =>
      'Bestellungen verfolgen, Rückgaben verwalten und bezahlen.';

  @override
  String get signInApple => 'Weiter mit Apple';

  @override
  String get signInGoogle => 'Weiter mit Google';

  @override
  String get signInEmail => 'Weiter mit E-Mail';

  @override
  String get fieldEmail => 'E-Mail';

  @override
  String get fieldPassword => 'Passwort';

  @override
  String get signInSubmit => 'Anmelden';

  @override
  String get registerSubmit => 'Konto erstellen';

  @override
  String get signInShowRegister => 'Neu bei KINAN? Konto erstellen';

  @override
  String get signInShowLogin => 'Schon ein Konto? Anmelden';

  @override
  String get signInFailed =>
      'Anmeldung fehlgeschlagen. Bitte versuchen Sie es erneut.';

  @override
  String get signInWrongPassword => 'E-Mail oder Passwort ist nicht richtig.';

  @override
  String get signInPasswordRule => 'Mindestens 8 Zeichen';

  @override
  String get ordersTitle => 'Bestellungen';

  @override
  String get ordersEmpty => 'Noch keine Bestellungen.';

  @override
  String orderItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Artikel',
      one: '1 Artikel',
    );
    return '$_temp0';
  }

  @override
  String get statusPendingPayment => 'Zahlung ausstehend';

  @override
  String get statusPaid => 'Bezahlt';

  @override
  String get statusProcessing => 'In Vorbereitung';

  @override
  String get statusShipped => 'Unterwegs';

  @override
  String get statusDelivered => 'Zugestellt';

  @override
  String get statusCancelled => 'Storniert';

  @override
  String get statusRefunded => 'Erstattet';

  @override
  String get statusAttention => 'Handlungsbedarf';

  @override
  String get orderPayNow => 'Jetzt bezahlen';

  @override
  String get orderConsolidationTitle =>
      'Ihre Pakete werden zu einer Lieferung zusammengefasst';

  @override
  String orderParcelsArrived(int arrived, int expected) {
    return '$arrived von $expected Paketen in unserem Zentrum';
  }

  @override
  String get consCollecting => 'Ihre Pakete werden gesammelt';

  @override
  String get consWaiting => 'Warten auf Pakete';

  @override
  String get consReady => 'Wird in ein Paket gepackt';

  @override
  String get consDispatched => 'An Sie versandt';

  @override
  String get consOnHold => 'Angehalten, unser Team prüft';

  @override
  String get orderShipments => 'Paketverfolgung';

  @override
  String get orderNoTrackingYet =>
      'Die Sendungsverfolgung erscheint hier, sobald Ihr Paket versandt ist.';

  @override
  String get orderOpenCarrier => 'Seite des Zustellers öffnen';

  @override
  String get orderReturn => 'Zurückgeben oder Problem melden';

  @override
  String get returnsTitle => 'Rückgaben';

  @override
  String get returnsEmpty => 'Keine Rückgaben.';

  @override
  String get returnTypeDamaged => 'Beschädigt oder defekt';

  @override
  String get returnTypeChangeOfMind => 'Meinung geändert';

  @override
  String get returnEvidence => 'Fotos oder ein kurzes Video';

  @override
  String get returnEvidenceHint =>
      'Erforderlich bei beschädigten oder defekten Artikeln. Bis zu 6 Dateien.';

  @override
  String get returnAddFromLibrary => 'Aus Mediathek wählen';

  @override
  String get returnTakePhoto => 'Foto aufnehmen';

  @override
  String get returnNote => 'Beschreiben Sie, was passiert ist (optional)';

  @override
  String get returnSubmit => 'Anfrage senden';

  @override
  String returnSubmitted(String code) {
    return 'Anfrage $code gesendet. Wir antworten innerhalb von 2 Werktagen.';
  }

  @override
  String get returnUploading => 'Wird hochgeladen…';

  @override
  String get returnErrNoEvidence =>
      'Fügen Sie mindestens ein Foto oder Video des Schadens hinzu.';

  @override
  String get returnErrTooMany => 'Bis zu 6 Dateien.';

  @override
  String get returnErrTooLarge =>
      'Eine Datei ist zu groß (Fotos bis 10 MB, Videos bis 50 MB).';

  @override
  String get returnErrUnsupported => 'Dieser Dateityp wird nicht unterstützt.';

  @override
  String get returnStatusUnderReview => 'In Prüfung';

  @override
  String get returnStatusOffered => 'Angebot bereit';

  @override
  String get returnStatusApproved => 'Genehmigt';

  @override
  String get returnStatusAwaiting => 'Warten auf den Artikel';

  @override
  String get returnStatusRefunded => 'Erstattet';

  @override
  String get returnStatusResolved => 'Gelöst';

  @override
  String get returnStatusRejected => 'Nicht akzeptiert';

  @override
  String get accountGuestBody =>
      'Melden Sie sich an, um Ihre Bestellungen und Rückgaben zu sehen.';

  @override
  String get accountSignIn => 'Anmelden';

  @override
  String get accountOrders => 'Bestellungen';

  @override
  String get accountReturns => 'Rückgaben';

  @override
  String get accountCurrency => 'Währung';

  @override
  String get accountCurrencyAuto => 'Automatisch';

  @override
  String get navShop => 'Shop';

  @override
  String get navOrders => 'Bestellungen';

  @override
  String get allProducts => 'Alle Produkte';

  @override
  String get apply => 'Anwenden';

  @override
  String get backToShop => 'Zurück zum Shop';

  @override
  String campaignSoon(int pct) {
    return 'Startet bald · bis zu $pct % Rabatt';
  }

  @override
  String campaignUpTo(int pct) {
    return 'Bis zu $pct % Rabatt · täglich neue Angebote';
  }

  @override
  String get cardDays => 'Tage';

  @override
  String get cardDelivery => 'Lieferung';

  @override
  String get changeCountry => 'Land ändern';

  @override
  String get chipAll => 'Alle';

  @override
  String get clearSearch => 'Löschen';

  @override
  String get collectionEnded => 'Diese Kollektion ist beendet';

  @override
  String get collectionEndedBody => 'Entdecken Sie alles andere im Shop.';

  @override
  String countryChanged(String name) {
    return 'Lieferland: $name';
  }

  @override
  String get countryConfirm => 'Lieferland bestätigen';

  @override
  String get countryFoot => 'Sie können Ihr Land jederzeit ändern.';

  @override
  String get countryNoMatch => 'Kein Land entspricht Ihrer Suche.';

  @override
  String get countrySearch => 'Länder suchen';

  @override
  String get countrySub =>
      'Wir zeigen Ihnen Produkte, die in Ihr Land geliefert werden.';

  @override
  String get countrySuggested => 'Vorgeschlagen';

  @override
  String get countryTitle => 'Wohin sollen wir Ihre Bestellung liefern?';

  @override
  String get dealLabel => 'Angebot';

  @override
  String get dealsDaily => 'Jeden Tag um Mitternacht neue Angebote';

  @override
  String get dealsFailed => 'Angebote konnten nicht geladen werden';

  @override
  String get deliverTo => 'Liefern an';

  @override
  String get deliveryCountry => 'Lieferland';

  @override
  String get departmentFast => 'Schnelle Lieferung in Europa und UK';

  @override
  String get departmentLine =>
      'Beliebte Produkte, schnell versandt aus europäischen und britischen Lagern.';

  @override
  String get endsIn => 'Endet in';

  @override
  String get loadingMore => 'Weitere Produkte werden geladen…';

  @override
  String maxPrice(String symbol) {
    return 'Max. $symbol';
  }

  @override
  String minPrice(String symbol) {
    return 'Min. $symbol';
  }

  @override
  String get newProductsSoon => 'Neue Produkte sind unterwegs';

  @override
  String get newProductsSoonBody =>
      'Verkäufer fügen gerade ihre ersten Artikel hinzu. Schauen Sie bald wieder vorbei.';

  @override
  String get noDeals => 'Derzeit keine Angebote';

  @override
  String get noProductsCountry =>
      'Derzeit werden keine Produkte in dieses Land geliefert.';

  @override
  String get noProductsMatch => 'Keine passenden Produkte';

  @override
  String get noProductsMatchBody =>
      'Versuchen Sie ein anderes Wort oder eine andere Preisspanne.';

  @override
  String get noShops => 'Noch keine Shops';

  @override
  String get noShopsBody =>
      'Verkäufer richten sich gerade ein. Schauen Sie bald wieder vorbei.';

  @override
  String get priceCalculatingShipping => 'Versandkosten werden berechnet…';

  @override
  String get priceInclShipping => 'Inkl. Versand';

  @override
  String get pricePlusShipping => '+ Versand';

  @override
  String get priceProductOnly => 'Produktpreis · ohne Versand';

  @override
  String productCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Produkte',
      one: '1 Produkt',
    );
    return '$_temp0';
  }

  @override
  String get productsLoadFailed => 'Produkte konnten nicht geladen werden';

  @override
  String get productsTitle => 'Produkte';

  @override
  String get productsWord => 'Produkte';

  @override
  String get regionAmericas => 'Nordamerika';

  @override
  String get regionEurope => 'Europa';

  @override
  String get regionOceania => 'Ozeanien';

  @override
  String get regionOther => 'Weitere Länder';

  @override
  String resultsFor(String query) {
    return 'Ergebnisse für „$query“';
  }

  @override
  String get returnPolicy => 'Rückgaberichtlinie';

  @override
  String get searchAction => 'Suchen';

  @override
  String get seeAll => 'Alle ansehen';

  @override
  String get sellerCenter => 'Verkäuferzentrum';

  @override
  String get share => 'Teilen';

  @override
  String get shipsFromEurope => 'Versand aus Europa';

  @override
  String get shipsFromUk => 'Versand aus dem Vereinigten Königreich';

  @override
  String get shopByDepartment => 'Nach Abteilung einkaufen';

  @override
  String get shopTheSale => 'Zum Sale';

  @override
  String get shopsIntro =>
      'Unabhängige Kinan-Verkäufer. Kombinieren Sie Produkte von allen in einem Warenkorb.';

  @override
  String get shopsTitle => 'Shops';

  @override
  String get sortLabel => 'Sortieren';

  @override
  String get sortNewest => 'Neueste';

  @override
  String get sortPriceAsc => 'Preis: aufsteigend';

  @override
  String get sortPriceDesc => 'Preis: absteigend';

  @override
  String get themeDark => 'Dunkler Modus';

  @override
  String get themeLight => 'Heller Modus';

  @override
  String get todaysDeals => 'Angebote des Tages';

  @override
  String get savedAdded => 'Gemerkt – wir sagen Bescheid, wenn der Preis fällt';

  @override
  String get savedRemoved => 'Von der Merkliste entfernt';

  @override
  String get priceIncludingShipping => 'einschließlich Versand';

  @override
  String get priceShippingIncluded => 'Versand inklusive';

  @override
  String pieces(int count) {
    return '$count Stück';
  }

  @override
  String onlyLeft(int count) {
    return 'Nur noch $count übrig';
  }

  @override
  String get inStock => 'Auf Lager';

  @override
  String photoN(int n) {
    return 'Foto $n';
  }

  @override
  String get soldBy => 'Verkauft von';

  @override
  String get todaysDealEndsIn => 'Tagesangebot · endet in';

  @override
  String get optionLabel => 'Option';

  @override
  String get buyNow => 'Jetzt kaufen';

  @override
  String get saveLabel => 'Speichern';

  @override
  String get savedLabel => 'Gespeichert';

  @override
  String get defaultReturnPolicy =>
      'Rückgaben werden nur bei beschädigt angekommenen oder von der Anzeige abweichenden Artikeln akzeptiert. Wenden Sie sich innerhalb von 7 Tagen nach Lieferung mit Fotos an den Kinan-Support.';

  @override
  String get aboutProduct => 'Über dieses Produkt';

  @override
  String get arrives => 'Ankunft';

  @override
  String get shippingLabel => 'Versand:';

  @override
  String get shippingPriced =>
      'für Ihre Adresse berechnet · Sendungsverfolgung inklusive';

  @override
  String get deliveryLabel => 'Lieferung';

  @override
  String daysRange(String range) {
    return '$range Tage';
  }

  @override
  String get trackingLabel => 'Sendungsverfolgung';

  @override
  String get trackingIncluded => 'Inbegriffen';

  @override
  String get preparingOrder => 'Ihre Bestellung wird vorbereitet';

  @override
  String get shippingDirectNote =>
      'Dieser Artikel wird in einem eigenen Paket versandt und kann daher getrennt von Ihren anderen Artikeln ankommen.';

  @override
  String get shippingHubNote =>
      'Jeder Artikel wird vor dem Versand geprüft. Sie erhalten eine Sendungsnummer, sobald Ihr Paket unterwegs ist.';

  @override
  String get reviewsTitle => 'Bewertungen';

  @override
  String get verifiedPurchase => 'Verifizierter Kauf';

  @override
  String get similarProducts => 'Ähnliche Produkte';

  @override
  String landedItemShipping(String item, String fee) {
    return 'Artikel $item + Versand $fee';
  }

  @override
  String get arrivesInAbout => 'Ankunft in etwa';

  @override
  String get shippingIncludedTitle => 'Versand inklusive';

  @override
  String get dutiesMayApply =>
      'Bei der Lieferung kann der Zoll Ihres Landes Einfuhrabgaben oder MwSt. erheben.';

  @override
  String get taxesIncludedNote =>
      'Einfuhrzoll und Steuern für Ihr Land sind in diesem Preis enthalten – bei der Lieferung fällt nichts mehr an.';

  @override
  String get priceIncludes => 'Im Preis enthalten';

  @override
  String get importDuty => 'Einfuhrzoll';

  @override
  String get customsHandlingFee => 'Zollabwicklungsgebühr';

  @override
  String get vatTax => 'MwSt. / Steuer';

  @override
  String get nothingMoreOnDelivery => 'bei der Lieferung fällt nichts mehr an.';

  @override
  String get chargesIncludedNote =>
      'Versand und genehmigte Einfuhrabgaben sind in diesem Preis enthalten.';

  @override
  String euImportDutyNote(String fee) {
    return 'Der Versand enthält den EU-Einfuhrzoll ($fee) – bei der Lieferung fällt nichts mehr an.';
  }

  @override
  String get mayArriveAfterChristmas => 'Kann nach Weihnachten ankommen';

  @override
  String get arrivesBeforeChristmas => 'Kommt vor Weihnachten an';

  @override
  String get orderBy => 'bestellen bis';

  @override
  String cartItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Artikel',
      one: '1 Artikel',
    );
    return '$_temp0';
  }

  @override
  String cartShippingTo(String country) {
    return 'Versand nach $country';
  }

  @override
  String get cartShippingLabel => 'Versand';

  @override
  String get cartAtCheckout => 'An der Kasse';

  @override
  String get cartTotal => 'Gesamt';

  @override
  String get cartPlusShipping => '+ Versand';

  @override
  String get cartShippingIncluded => 'Inbegriffen';

  @override
  String get cartDeliveryEstimates => 'Voraussichtliche Lieferzeiten';

  @override
  String get cartWarehouseDelivery => 'Lieferung über das Lager';

  @override
  String get cartDirectDelivery => 'Direktlieferung';

  @override
  String get cartDeliveryUnknown => 'Lieferzeit nicht verfügbar';

  @override
  String get cartKeepShopping => 'Weiter einkaufen';

  @override
  String get cartShipsSeparately => 'Wird separat versandt';

  @override
  String get cartEmptyTitle => 'Ihr Warenkorb ist leer';

  @override
  String get cartEmptyBody => 'Produkte jetzt ansehen';

  @override
  String get cartBrowse => 'Produkte ansehen';

  @override
  String cartBlocked(String country) {
    return 'Einige Artikel können nicht nach $country geliefert werden. Entfernen Sie sie oder ändern Sie das Land, um zu bestellen.';
  }

  @override
  String get whyUnavailable =>
      'Dieses Produkt kann nicht in dieses Land versandt werden.';

  @override
  String get whyOverLimit =>
      'Die Lieferung in dieses Land dauert länger, als wir zulassen.';

  @override
  String get whyPendingVerification =>
      'Wir prüfen die Lieferung in dieses Land noch.';

  @override
  String get whyOutOfStock => 'Dieses Produkt ist nicht vorrätig.';

  @override
  String get whyMarketNotOpen => 'Wir verkaufen noch nicht in dieses Land.';

  @override
  String get whyNotAvailable => 'Dieses Produkt ist nicht mehr verfügbar.';

  @override
  String get whyVariantNotFound => 'Diese Option ist nicht mehr verfügbar.';

  @override
  String get signInToKinan => 'Bei Kinan anmelden';

  @override
  String get createKinanAccount => 'Ihr Kinan-Konto erstellen';

  @override
  String get signInTab => 'Anmelden';

  @override
  String get createAccountTab => 'Konto erstellen';

  @override
  String get forgotPassword => 'Passwort vergessen?';

  @override
  String get registerAgree =>
      'Mindestens 8 Zeichen. Mit dem Erstellen eines Kontos stimmen Sie zu:';

  @override
  String get termsOfService => 'Nutzungsbedingungen';

  @override
  String get andWord => 'und';

  @override
  String get privacyPolicy => 'Datenschutzerklärung';

  @override
  String get fieldNameShort => 'Name';

  @override
  String get signedInToast => 'Angemeldet';

  @override
  String get welcomeToast => 'Willkommen bei Kinan';

  @override
  String get orWithEmail => 'oder mit E-Mail';

  @override
  String get acKinanCustomer => 'Kinan-Kunde';

  @override
  String get acKinanId => 'Kinan-ID';

  @override
  String get acKinanIdCopied => 'Kinan-ID kopiert';

  @override
  String get acYourOrders => 'Ihre Bestellungen';

  @override
  String get acProfileSecurity => 'Profil und Sicherheit';

  @override
  String get acYourName => 'Ihr Name';

  @override
  String get acEmail => 'E-Mail';

  @override
  String get acSaveName => 'Name speichern';

  @override
  String get acChangePassword => 'Passwort ändern';

  @override
  String get acCurrentPassword => 'Aktuelles Passwort';

  @override
  String get acNewPassword => 'Neues Passwort';

  @override
  String get acPasswordHint =>
      'Mindestens 8 Zeichen. Hier bleiben Sie angemeldet; andere Geräte werden abgemeldet.';

  @override
  String get acPasswordChanged => 'Passwort geändert';

  @override
  String get acDeleteMyAccount => 'Mein Konto löschen';

  @override
  String get acDeliveryAddresses => 'Lieferadressen';

  @override
  String get acAddressesIntro =>
      'Wählen Sie, wohin Ihre Bestellungen gehen. Preise mit Versand richten sich nach der gewählten Adresse.';

  @override
  String get acShippingHere => 'Lieferung hierher';

  @override
  String get acAddAddress => '+ Adresse hinzufügen';

  @override
  String get acNoAddress => 'Noch keine Adresse.';

  @override
  String get acRemoveAddress => 'Diese Adresse entfernen?';

  @override
  String get acShipsHereToast =>
      'Bestellungen werden an diese Adresse geliefert';

  @override
  String get acEditAddress => 'Adresse bearbeiten';

  @override
  String get acSaveAddress => 'Adresse speichern';

  @override
  String get acAddressLabel => 'Name für diese Adresse (optional)';

  @override
  String get acAddressLabelHint => 'Zuhause, Arbeit…';

  @override
  String get acEdit => 'Bearbeiten';

  @override
  String get acLine1 => 'Straße und Hausnummer';

  @override
  String get acLine2 => 'Wohnung, Gebäude (optional)';

  @override
  String get acState => 'Bundesland / Provinz (optional)';

  @override
  String get acPostcode => 'Postleitzahl';

  @override
  String get acSavedShops => 'Gemerkte Artikel und Shops';

  @override
  String get acShops => 'Shops';

  @override
  String get acAllShops => 'Alle Kinan-Shops';

  @override
  String get acSavedItems => 'Gemerkte Artikel';

  @override
  String get acSavedItemsSub =>
      'Wir schreiben Ihnen, wenn ein Preis fällt oder ein Artikel wieder da ist';

  @override
  String get acPreferences => 'Präferenzen';

  @override
  String get acLanguage => 'Sprache';

  @override
  String get acLanguageSub => 'Die App verwendet diese Sprache.';

  @override
  String get acCurrency => 'Währung';

  @override
  String get acCurrencySub =>
      'Preise werden in dieser Währung angezeigt und berechnet.';

  @override
  String get acAuto => 'Auto';

  @override
  String get acHelp => 'Hilfe und Support';

  @override
  String get acTrackOrReturn => 'Bestellung verfolgen oder Rückgabe anfragen';

  @override
  String get acTrackOrReturnSub =>
      'Öffnen Sie die Bestellung und dann „Paket verfolgen“ oder „Rückgabe“';

  @override
  String get acEmailSupport => 'E-Mail-Support';

  @override
  String get acLegal => 'AGB und Datenschutz';

  @override
  String get acTermsSub =>
      'Bestellungen, Lieferung, Rückgaben und Erstattungen';

  @override
  String get acPrivacySub => 'Was wir über Sie speichern und warum';

  @override
  String get acLegalNotice => 'Impressum';

  @override
  String get acLegalNoticeSub => 'Wer Kinan betreibt';

  @override
  String get acWantToSell => 'Möchten Sie auf Kinan verkaufen?';

  @override
  String get acOpenSellerCenter => 'Verkäuferzentrum öffnen';

  @override
  String get acSaved => 'Gespeichert';

  @override
  String get acNothingSaved => 'Noch nichts gemerkt';

  @override
  String get acNothingSavedSub =>
      'Tippen Sie bei einem Produkt auf „Speichern“, um es hier zu behalten.';

  @override
  String get acSavedIntro =>
      'Wir schreiben Ihnen, wenn einer davon günstiger wird oder wieder auf Lager ist.';

  @override
  String acPriceDropped(String price) {
    return 'Preis gesunken, vorher $price';
  }

  @override
  String get acCancel => 'Abbrechen';

  @override
  String get acBackToAccount => 'Konto';

  @override
  String get ordYourOrders => 'Ihre Bestellungen';

  @override
  String get ordEmptyTitle => 'Noch keine Bestellungen';

  @override
  String get ordEmptyBody =>
      'Wenn Sie bestellen, können Sie die Bestellung hier verfolgen.';

  @override
  String get ordStartShopping => 'Jetzt einkaufen';

  @override
  String get ordAwaitingPayment => 'Diese Bestellung wartet auf die Zahlung.';

  @override
  String ordPlaced(String date) {
    return 'Bestellt am $date';
  }

  @override
  String get ordDiscount => 'Rabatt';

  @override
  String get ordDeliveryAddress => 'Lieferadresse';

  @override
  String get ordCancel => 'Bestellung stornieren';

  @override
  String get ordCancelConfirm =>
      'Diese Bestellung stornieren? Falls Sie bereits bezahlt haben, erhalten Sie Ihr Geld zurück.';

  @override
  String get ordCancelled => 'Bestellung storniert';

  @override
  String get ordKeep => 'Bestellung behalten';

  @override
  String get journeyPaid => 'Bestellung bestätigt';

  @override
  String get journeyPrep => 'Ihre Bestellung wird vorbereitet';

  @override
  String get journeyCheck => 'Qualitätsprüfung';

  @override
  String get journeyPacked => 'Geprüft und verpackt';

  @override
  String get journeySent => 'Versandt – unterwegs zu Ihnen';

  @override
  String get journeyDirect => 'Unterwegs zu Ihnen';

  @override
  String get parcelSeparate => 'Separates Paket';

  @override
  String get parcelDelivery => 'Lieferung';

  @override
  String get parcelTrack => 'Paket verfolgen';

  @override
  String get orderHeld => 'In unserem Lager aufbewahrt';

  @override
  String get qcTitle => 'Fotos aus unserem Lager';

  @override
  String get qcWait => 'Fotoprüfung angefragt';

  @override
  String get qcAccept => 'Sieht gut aus – versenden';

  @override
  String get qcProblem => 'Problem melden';

  @override
  String get deliveryIssue => 'Lieferproblem melden';

  @override
  String get parcelLate => 'Paket ist verspätet';

  @override
  String get parcelMissing => 'Als zugestellt markiert, aber nicht erhalten';

  @override
  String get parcelDamage => 'Paket beschädigt angekommen';

  @override
  String get parcelOther => 'Anderes Lieferproblem';

  @override
  String get parcelAll => 'Gesamte Bestellung';

  @override
  String get orderChat => 'Nachrichten';

  @override
  String get orderSupport => 'Kinan-Support';

  @override
  String get orderSend => 'Senden';

  @override
  String get orderReview => 'Bewertung schreiben';

  @override
  String get orderGallery => 'Aus der Galerie';

  @override
  String get orderInvoice => 'Rechnung (PDF)';

  @override
  String get orderSent => 'Gesendet';

  @override
  String get checkoutRegion => 'Bundesland / Provinz (optional)';

  @override
  String get checkoutCoupon => 'Gutscheincode (optional)';

  @override
  String get ordersSelect => 'Auswählen';

  @override
  String get ordersAll => 'Alle auswählen';

  @override
  String get ordersHide => 'Löschen';

  @override
  String get ordersConfirm =>
      'Ausgewählte Bestellungen aus Ihrer Liste löschen? Ihre Belege und Unterlagen bleiben erhalten.';

  @override
  String get ordersHidden => 'Aus Ihrer Liste gelöscht';

  @override
  String get ordersStored => 'Eingelagert';

  @override
  String get offlineBanner => 'Sie sind offline';

  @override
  String get guestTrack => 'Bestellung verfolgen';

  @override
  String get guestRef => 'Bestellreferenz';

  @override
  String get guestInvalid =>
      'Geben Sie die Bestellreferenz und Ihre E-Mail-Adresse ein.';

  @override
  String get guestNoParcel => 'Es ist noch kein Paket unterwegs.';

  @override
  String get guestHistory => 'Bestellverlauf';

  @override
  String get photoSearch => 'Mit Foto suchen';

  @override
  String get assistantTitle => 'Einkaufsassistent';

  @override
  String get assistantIntro =>
      'Hallo! Sagen Sie mir, was Sie suchen, zum Beispiel „ein Geschenk für meine Mutter unter 30“, und ich finde es bei KINAN.';

  @override
  String get assistantHint => 'Nachricht eingeben';

  @override
  String get assistantSend => 'Senden';

  @override
  String get photoCamera => 'Foto aufnehmen';

  @override
  String get photoGallery => 'Aus Galerie wählen';

  @override
  String get photoCameraUnavailable =>
      'Die Kamera ist auf diesem Gerät nicht verfügbar. Wählen Sie stattdessen ein Foto aus der Galerie.';

  @override
  String get photoEmpty => 'Keine passenden Produkte';

  @override
  String get photoUnavailable => 'Preis nicht verfügbar';

  @override
  String get photoDetails => 'Produkt ansehen';

  @override
  String get reqTitle => 'Produkt anfragen';

  @override
  String get reqLink => 'Produktlink';

  @override
  String get reqName => 'Produktname (optional)';

  @override
  String get reqPrice => 'Preis auf der Seite (¥)';

  @override
  String get reqQty => 'Menge';

  @override
  String get reqVariant => 'Größe, Farbe oder Option';

  @override
  String get reqNotes => 'Hinweise für Kinan (optional)';

  @override
  String get reqList => 'Ihre Anfragen';

  @override
  String get reqEmpty => 'Noch keine Anfragen';

  @override
  String get reqWait => 'Warten auf den Preis von Kinan';

  @override
  String get reqReady => 'Preis bereit';

  @override
  String get reqListed => 'Jetzt im Shop';

  @override
  String get reqDeclined => 'Nicht verfügbar';

  @override
  String get reqBuy => 'Jetzt kaufen';

  @override
  String get recentLabel => 'Letzte Suchen';

  @override
  String get pairLabel => 'Zusammen gekauft';

  @override
  String get footerCatalog => 'Katalog';

  @override
  String get footerAbout => 'Über Kinan';

  @override
  String get footerSeller => 'Verkäuferbedingungen';

  @override
  String get pushChoice => 'Benachrichtigungen';

  @override
  String get onboardingSkip => 'Überspringen';

  @override
  String get launchGoodMorning => 'Guten Morgen';

  @override
  String get launchGoodAfternoon => 'Guten Tag';

  @override
  String get launchGoodEvening => 'Guten Abend';

  @override
  String get launchWait => 'Einen Moment, der Shop wird vorbereitet';

  @override
  String get onboardingNext => 'Weiter';

  @override
  String get onboardingStart => 'Jetzt einkaufen';

  @override
  String get onboardingDdpTitle => 'Zoll inklusive, wo angegeben';

  @override
  String get onboardingDdpBody =>
      'Mit DDP gekennzeichnete Produkte zeigen an der Kasse den vollen Preis – inklusive Zoll und Steuern, keine Gebühren bei der Lieferung.';

  @override
  String get onboardingCartTitle => 'Ein Warenkorb, viele Shops';

  @override
  String get onboardingCartBody =>
      'Fügen Sie Produkte verschiedener Verkäufer hinzu und zahlen Sie einmal. Wir bündeln die Lieferung für Sie.';

  @override
  String get onboardingTrackTitle => 'Jeden Schritt verfolgen';

  @override
  String get onboardingTrackBody =>
      'Bezahlt, in Vorbereitung, versandt, zugestellt – Sie wissen immer, wo Ihre Bestellung ist.';

  @override
  String onboardingProgress(int current, int total) {
    return 'Schritt $current von $total';
  }

  @override
  String get signInGuestTrack => 'Bestellung ohne Anmeldung verfolgen';

  @override
  String get reportProduct => 'Dieses Produkt melden';

  @override
  String get aiConsentTitle => 'Bevor Sie KI nutzen';

  @override
  String get aiConsentBody =>
      'Um Produkte für Sie zu finden, sendet Kinan Ihre Eingaben und die ausgewählten Fotos an KI-Dienste: OpenAI, Anthropic oder Google. Geben Sie keine persönlichen Daten ein. KI-Antworten können falsch sein.';

  @override
  String get aiConsentPrivacy => 'Datenschutzerklärung lesen';

  @override
  String get aiConsentAgree => 'Zustimmen und fortfahren';

  @override
  String get aiNote =>
      'KI-Antworten können falsch sein. Nachrichten gehen an OpenAI, Anthropic oder Google.';

  @override
  String get weeklyOffers => 'Wochenangebote in der App';

  @override
  String get qaTitle => 'Fragen und Antworten';

  @override
  String get qaHint => 'Größe, Material, Lieferung…';

  @override
  String get qaAsk => 'Fragen';

  @override
  String get qaNote =>
      'Kinans Assistent antwortet sofort anhand der Produktdetails; kann er das nicht, antwortet Kinan bald.';

  @override
  String get qaByAssistant => 'Beantwortet von Kinans Assistent';

  @override
  String get qaByKinan => 'Beantwortet von Kinan';

  @override
  String get qaWaiting => 'Wartet auf eine Antwort';

  @override
  String get qaTooShort => 'Schreiben Sie Ihre Frage';

  @override
  String get emailCodeTitle => 'E-Mail bestätigen';

  @override
  String get emailCodeSentTo => 'Wir haben einen Code gesendet an';

  @override
  String get emailCodeHint =>
      'Der Code gilt 10 Minuten. Falls Sie die E-Mail nicht sehen, prüfen Sie den Spam-Ordner.';

  @override
  String get emailCodeAgain => 'Neuen Code senden';

  @override
  String get emailCodeNew => 'Wir haben einen neuen Code gesendet';

  @override
  String get emailCodeOther => 'Andere E-Mail verwenden';

  @override
  String get storedNote =>
      'Wir bewahren sie auf und versenden sie in einem Karton mit Ihren anderen gelagerten Bestellungen.';

  @override
  String get storedShip => 'Meine gelagerten Bestellungen jetzt versenden';

  @override
  String storedShipped(String count) {
    return 'Gelagerte Bestellungen, die zusammen versendet werden: $count';
  }

  @override
  String get homeHeroTitle => 'Alle Shops in einem Warenkorb';

  @override
  String get homeHeroBody =>
      'Bestellen Sie bei verschiedenen Verkäufern und zahlen Sie einmal. Wir führen Ihre Bestellung zusammen und Sie verfolgen jeden Schritt.';

  @override
  String get homeStart => 'Jetzt einkaufen';

  @override
  String get homePriceTitle => 'Versandkosten vor dem Bezahlen sehen';

  @override
  String get homePriceBody =>
      'Bei Produkten mit DDP sind Zoll und Steuern enthalten, bei der Lieferung ist nichts zu zahlen.';

  @override
  String get homeCartTitle => 'Ein Warenkorb für viele Shops';

  @override
  String get homeCartBody =>
      'Einmal bezahlen, wir führen Ihre Pakete zusammen.';

  @override
  String get homeTrackTitle => 'Jeden Schritt verfolgen';

  @override
  String get homeTrackBody => 'Von der Zahlung bis zu Ihrer Haustür.';

  @override
  String get savedUndo => 'Rückgängig';

  @override
  String get savedPriceDropped => 'Preis gesunken';

  @override
  String savedCheaperBy(String amount) {
    return 'Günstiger um $amount seit dem Merken';
  }

  @override
  String get savedEmailWhenBack =>
      'Wir schreiben Ihnen, sobald er wieder da ist';

  @override
  String get savedRemoveLabel => 'Aus den gemerkten Artikeln entfernen';
}
