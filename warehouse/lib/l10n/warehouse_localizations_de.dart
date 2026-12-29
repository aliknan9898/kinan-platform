// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'warehouse_localizations.dart';

// ignore_for_file: type=lint

/// The translations for German (`de`).
class WarehouseLocalizationsDe extends WarehouseLocalizations {
  WarehouseLocalizationsDe([String locale = 'de']) : super(locale);

  @override
  String get appTitle => 'Kinan Warehouse';

  @override
  String get brandName => 'Lager';

  @override
  String get configError => 'Diese Kopie von Kinan Warehouse wurde für einen anderen Server erstellt. Installieren Sie die offizielle App.';

  @override
  String get footer => '© 2026 KINAN COMMERCE LTD. Alle Rechte vorbehalten. Handelsregisternr. 17613327.';

  @override
  String get signInTitle => 'Im Lager anmelden';

  @override
  String get signInHint => 'Für Lagerpersonal und den Kinan-Admin.';

  @override
  String get continueWithGoogle => 'Weiter mit Google';

  @override
  String get googleOwner => 'Die Google-Anmeldung ist für den Inhaber. Das Personal nutzt E-Mail und Passwort.';

  @override
  String get googleWaiting => 'Schließen Sie die Anmeldung mit Google im Browser ab und kehren Sie dann hierher zurück.';

  @override
  String get orEmail => 'oder mit E-Mail';

  @override
  String get email => 'E-Mail';

  @override
  String get password => 'Passwort';

  @override
  String get signIn => 'Anmelden';

  @override
  String get forgotPassword => 'Passwort vergessen?';

  @override
  String get noWarehouseAccess => 'Dieses Konto hat keinen Lagerzugriff';

  @override
  String get account => 'Konto';

  @override
  String get signOut => 'Abmelden';

  @override
  String get settings => 'Einstellungen';

  @override
  String get language => 'Sprache';

  @override
  String get theme => 'Darstellung';

  @override
  String get light => 'Hell';

  @override
  String get dark => 'Dunkel';

  @override
  String get legal => 'Impressum';

  @override
  String get privacy => 'Datenschutz';

  @override
  String get operations => 'Lagerbetrieb';

  @override
  String get refresh => 'Lager aktualisieren';

  @override
  String get loadingData => 'Lagerdaten werden geladen…';

  @override
  String lastUpdated(String time) {
    return 'Zuletzt aktualisiert · $time';
  }

  @override
  String get refreshFailed => 'Lagerdaten konnten nicht aktualisiert werden. Versuchen Sie es erneut.';

  @override
  String get expectedParcels => 'Erwartete Pakete';

  @override
  String get inStock => 'Auf Lager';

  @override
  String get readyOrders => 'Versandbereite Bestellungen';

  @override
  String get qcFailed => 'Qualitätsprüfung nicht bestanden';

  @override
  String get unmatched => 'Nicht zugeordnet';

  @override
  String get inTransitShipments => 'Sendungen unterwegs';

  @override
  String get receiveParcel => 'Paket annehmen';

  @override
  String get trackingNumber => 'Sendungsnummer';

  @override
  String get trackingHint => 'Sendungsnummer scannen oder eingeben';

  @override
  String get scanCamera => 'Mit Kamera scannen';

  @override
  String get kinanId => 'Kinan-ID (Kundenpaket)';

  @override
  String get location => 'Lagerplatz';

  @override
  String get weightG => 'Gewicht (g)';

  @override
  String get qualityCheck => 'Qualitätsprüfung';

  @override
  String get qcPassed => 'Qualitätsprüfung bestanden';

  @override
  String get receive => 'Annehmen';

  @override
  String get receiveNote => 'Waren gelten rechtlich als geliefert, sobald hier unterschrieben wurde. Nach Verlassen dieses Lagers können sie nicht mehr an den ursprünglichen Verkäufer zurückgegeben werden; prüfen Sie sie daher vor dem Verpacken.';

  @override
  String get trackingRequired => 'Sendungsnummer eingeben oder scannen';

  @override
  String get weightInvalid => 'Das Gewicht muss in Gramm angegeben werden, zwischen 1 und 70000 g';

  @override
  String weightSmall(String grams) {
    return '$grams g – stimmt das? Gewichte sind in Gramm.';
  }

  @override
  String get yes => 'Ja';

  @override
  String get cancel => 'Abbrechen';

  @override
  String get close => 'Schließen';

  @override
  String get ok => 'OK';

  @override
  String get alreadyReceived => 'Bereits angenommen';

  @override
  String get updateParcel => 'Lagerplatz / Gewicht / Prüfung aktualisieren';

  @override
  String get keepFirst => 'Ersten Scan behalten';

  @override
  String get customerParcel => 'Kundenpaket angenommen';

  @override
  String get unknownParcel => 'Unbekanntes Paket – zur manuellen Zuordnung erfasst';

  @override
  String get recordedQcFail => 'Mit nicht bestandener Qualitätsprüfung erfasst';

  @override
  String get updated => 'Aktualisiert';

  @override
  String get received => 'Erhalten';

  @override
  String get customer => 'Kunde';

  @override
  String orderParcels(String ref, num n, num m) {
    return 'Bestellung $ref · $n/$m Pakete hier';
  }

  @override
  String get noOrderLinked => 'Keine Bestellung verknüpft';

  @override
  String locationIs(String place) {
    return 'Lagerplatz $place';
  }

  @override
  String get next => 'Weiter';

  @override
  String nextStoreMore(String count) {
    return 'Einlagern: noch $count Paket(e) für diese Bestellung erwartet';
  }

  @override
  String get queues => 'Lager-Warteschlangen';

  @override
  String get expected => 'Erwartet';

  @override
  String get orders => 'Bestellungen';

  @override
  String get shipments => 'Sendungen';

  @override
  String get searchQueue => 'Diese Warteschlange durchsuchen';

  @override
  String get status => 'Status';

  @override
  String get allStatuses => 'Alle Status';

  @override
  String get clearFilters => 'Filter löschen';

  @override
  String get noMatches => 'Keine Einträge entsprechen diesen Filtern';

  @override
  String get noExpected => 'Keine erwarteten Pakete';

  @override
  String get emptyWarehouse => 'Das Lager ist leer';

  @override
  String get noOrders => 'Keine Bestellungen';

  @override
  String get noShipments => 'Keine Sendungen';

  @override
  String get readyToShip => 'Versandbereit';

  @override
  String get awaitingParcels => 'Warten auf Pakete';

  @override
  String get needsAttention => 'Handlungsbedarf';

  @override
  String get storedWait => 'Eingelagert – auf den Kunden warten';

  @override
  String get inTransit => 'Unterwegs';

  @override
  String get delivered => 'Zugestellt';

  @override
  String get carrier => 'Versanddienst';

  @override
  String get shop => 'Shop';

  @override
  String get order => 'Bestellung';

  @override
  String get product => 'Produkt';

  @override
  String get receivedAt => 'Angenommen am';

  @override
  String get recipient => 'Empfänger';

  @override
  String get destination => 'Ziel';

  @override
  String get items => 'Artikel';

  @override
  String get parcels => 'Pakete';

  @override
  String get shippedAt => 'Versandt am';

  @override
  String get orderId => 'Bestellnummer';

  @override
  String get link => 'Verknüpfen';

  @override
  String stepIn(num n, num m) {
    return '$n/$m da';
  }

  @override
  String get stepPhotos => 'Fotos';

  @override
  String get stepChecked => 'Geprüft';

  @override
  String get stepPack => 'Verpacken und versenden';

  @override
  String get extraProtection => 'Zusätzlicher Schutz';

  @override
  String get removeBoxes => 'Kartons entfernen';

  @override
  String get photoRequested => 'Fotoprüfung angefragt';

  @override
  String get awaitingApproval => 'Freigabe des Käufers ausstehend';

  @override
  String get buyerApproved => 'Käufer hat Fotos freigegeben';

  @override
  String get buyerProblem => 'Käufer hat ein Problem gemeldet';

  @override
  String get resolved => 'Gelöst';

  @override
  String moreReady(String count) {
    return '+$count weitere für diesen Kunden bereit';
  }

  @override
  String get ship => 'Versenden…';

  @override
  String get addPhotos => 'Prüffotos hinzufügen';

  @override
  String get replacePhotos => 'Prüffotos ersetzen';

  @override
  String get inspectionPhotos => 'Prüffotos';

  @override
  String get takePhoto => 'Foto aufnehmen';

  @override
  String get choosePhotos => 'Fotos auswählen';

  @override
  String get sendPhotos => 'Fotos an Käufer senden';

  @override
  String get remove => 'Entfernen';

  @override
  String get maxPhotos => 'Bis zu 8 Fotos pro Bestellung';

  @override
  String get photoTooLarge => 'Ein Foto ist zu groß';

  @override
  String get photoUnreadable => 'Foto konnte nicht gelesen werden';

  @override
  String get photosSent => 'Fotos an den Käufer gesendet';

  @override
  String shipOrder(String ref) {
    return 'Bestellung $ref versenden';
  }

  @override
  String itemsCount(String count) {
    return '$count Artikel';
  }

  @override
  String get sameBox => 'Gleicher Kunde und gleiche Adresse – in denselben Karton?';

  @override
  String get oneBox => 'Ein Karton kostet weniger: Der Kunde erhält die Versandersparnis automatisch zurück.';

  @override
  String get boxCm => 'Karton L×B×H (cm)';

  @override
  String get length => 'Länge';

  @override
  String get width => 'Breite';

  @override
  String get height => 'Höhe';

  @override
  String get getPrices => 'Preise der Versanddienste abrufen';

  @override
  String get askingCouriers => 'Versanddienste werden abgefragt…';

  @override
  String get orByHand => 'Oder manuell versenden';

  @override
  String get courierDetails => 'Angaben zum Versanddienst';

  @override
  String get courier => 'Versanddienst';

  @override
  String get courierCost => 'Versandkosten (was Sie bezahlt haben)';

  @override
  String get costHint => 'für Gewinnberichte';

  @override
  String get shipByHand => 'Manuell versenden';

  @override
  String get weightFirst => 'Geben Sie zuerst das Gewicht ein';

  @override
  String get noPrices => 'Keine Preise erhalten.';

  @override
  String arrives(String date) {
    return 'Ankunft am $date';
  }

  @override
  String via(String name) {
    return 'über $name';
  }

  @override
  String get priceOnly => 'Nur Preis';

  @override
  String get buyLabel => 'Etikett kaufen';

  @override
  String get booking => 'Wird gebucht…';

  @override
  String confirmLabel(String service, String price) {
    return '$service für $price buchen? Der Versanddienst belastet Ihr Konto.';
  }

  @override
  String get labelUnsure => 'Der Versanddienst hat nicht rechtzeitig geantwortet. Das Etikett ist möglicherweise schon gebucht: Prüfen Sie die Liste der Sendungen, bevor Sie es erneut versuchen.';

  @override
  String get shippedDone => 'Versandt ✓';

  @override
  String get printLabel => 'Etikett drucken';

  @override
  String get noLabel => 'Der Versanddienst hat kein Etikett zurückgegeben – drucken Sie es auf dessen Website.';

  @override
  String get label => 'Etikett';

  @override
  String cost(String amount) {
    return 'Kosten $amount';
  }

  @override
  String get other => 'Sonstiges';

  @override
  String get confirmDelivery => 'Zustellung bestätigen';

  @override
  String get confirmDeliveryAsk => 'Bestätigen, dass diese Bestellung dem Käufer zugestellt wurde?';

  @override
  String get scanBarcode => 'Barcode scannen';

  @override
  String get pointCamera => 'Richten Sie die Kamera auf den Barcode des Pakets.';

  @override
  String get cameraRefused => 'Der Kamerazugriff wurde verweigert. Erlauben Sie die Kamera für Kinan Warehouse in den Telefoneinstellungen oder geben Sie die Nummer ein.';

  @override
  String get cameraError => 'Die Kamera konnte nicht gestartet werden. Geben Sie die Nummer ein oder verwenden Sie einen Bluetooth-Scanner.';

  @override
  String get torch => 'Hell';
}
