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
  String get receiveNote =>
      'Waren gelten rechtlich als geliefert, sobald hier unterschrieben wurde. Nach Verlassen dieses Lagers können sie nicht mehr an den ursprünglichen Verkäufer zurückgegeben werden; prüfen Sie sie daher vor dem Verpacken.';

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
  String get labelUnsure =>
      'Der Versanddienst hat nicht rechtzeitig geantwortet. Das Etikett ist möglicherweise schon gebucht: Prüfen Sie die Liste der Sendungen, bevor Sie es erneut versuchen.';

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
  String get cameraRefused =>
      'Der Kamerazugriff wurde verweigert. Erlauben Sie die Kamera für Kinan Warehouse in den Telefoneinstellungen oder geben Sie die Nummer ein.';

  @override
  String get cameraError =>
      'Die Kamera konnte nicht gestartet werden. Geben Sie die Nummer ein oder verwenden Sie einen Bluetooth-Scanner.';

  @override
  String get torch => 'Hell';

  @override
  String get customerStorage => 'Kundenlager';

  @override
  String get customerServices => 'Kundenservices';

  @override
  String get noStorage => 'Keine Kundenpakete im Lager';

  @override
  String get noServices => 'Keine offenen Services';

  @override
  String get bookedKinanShip => 'Mit Kinan Ship gebucht';

  @override
  String get toMeasure => 'Zu messen';

  @override
  String get toDo => 'Offen';

  @override
  String get waitingCustomer => 'Wartet auf den Kunden';

  @override
  String get customerProblem => 'Kunde hat ein Problem gemeldet';

  @override
  String get combineBox => 'In einem Karton zusammenlegen';

  @override
  String get photoInspection => 'Fotoprüfung';

  @override
  String get combineAsk => 'Die ausgewählten Pakete in einem Karton zusammenlegen? Das kann hier nicht rückgängig gemacht werden.';

  @override
  String get combineDoneAsk => 'Sind alle diese Pakete jetzt in einem Karton? Das kann hier nicht rückgängig gemacht werden.';

  @override
  String get chooseTwo => 'Wählen Sie mindestens 2 Pakete';

  @override
  String get boxWeight => 'Gewicht des Kartons (g)';

  @override
  String get measure => 'Messen';

  @override
  String get saveSize => 'Maße speichern';

  @override
  String get sizeInvalid => 'Jede Seite muss über 0 und höchstens 270 cm sein';

  @override
  String get lengthCm => 'Länge (cm)';

  @override
  String get widthCm => 'Breite (cm)';

  @override
  String get heightCm => 'Höhe (cm)';

  @override
  String get kinanPackaging => 'KINAN-Verpackung';

  @override
  String get kinanPackagingOptional => 'KINAN-Verpackung (optional)';

  @override
  String get packagingRequired => 'Packen Sie dieses Paket in Kinan-Verpackung um und wählen Sie dann die Größe';

  @override
  String get choose => 'Auswählen';

  @override
  String get box => 'Karton';

  @override
  String get bag => 'Beutel';

  @override
  String get otherSize => 'Andere Größe';

  @override
  String get markSent => 'Als versendet markieren';

  @override
  String get handed => 'An den Versanddienst übergeben';

  @override
  String get handedAsk => 'Hat der Versanddienst dieses Paket mit dem Etikett mitgenommen?';

  @override
  String get shipReady => 'Etikett auf das Paket kleben und an den Versanddienst übergeben';

  @override
  String get shipUnpaid => 'Wartet auf die Zahlung des Kunden';

  @override
  String get shipPaid => 'Bezahlt. Bereiten Sie es vor; das Büro bucht den Versanddienst';

  @override
  String get shipChecking => 'Bitte warten: Das Büro prüft diese Buchung';

  @override
  String get customerNote => 'Hinweis des Kunden';

  @override
  String get cancelAsked => 'Der Kunde möchte stornieren. Warten Sie auf das Büro';

  @override
  String photoN(String n) {
    return 'Foto $n';
  }

  @override
  String get maxPhotosSix => 'Bis zu 6 Fotos';

  @override
  String get importDuty => 'Einfuhrzoll';

  @override
  String get dutyWho => 'Wer zahlt Einfuhrzoll und Steuer?';

  @override
  String get dutyHint => 'Das hängt vom Versanddienst und vom Service ab. Der Kunde sieht es in der Bestellung.';

  @override
  String get dutyUnsure => 'Nicht sicher';

  @override
  String get dutyKinan => 'Kinan zahlt';

  @override
  String get dutyCustomer => 'Der Kunde zahlt';

  @override
  String get dutyAsk =>
      'Der Kunde liest „Bei der Lieferung ist nichts zu zahlen“. Hat der Versanddienst bestätigt, dass Kinan Zoll und Steuer zahlt?';

  @override
  String get ddpUnconfirmed => 'DDP angefragt, vom Versanddienst nicht bestätigt';

  @override
  String get labelBought => 'Ein Etikett wurde gekauft, die Bestellung aber nicht als versendet markiert';

  @override
  String get labelBuying => 'Für diese Bestellung wird bereits ein Etikett erstellt. Warten Sie einen Moment und aktualisieren Sie.';

  @override
  String get labelUnclear => 'Der letzte Etikettenkauf hatte keine klare Antwort';

  @override
  String get labelLook =>
      'Suchen Sie diese Sendung auf der Website des Versanddienstes. Ist sie gebucht, geben Sie unten die Sendungsnummer ein. Wenn nicht, tippen Sie auf die Schaltfläche.';

  @override
  String get nothingBooked => 'Nichts gebucht';

  @override
  String get nothingBookedAsk => 'Haben Sie auf der Website des Versanddienstes geprüft, dass für diese Bestellung nichts gebucht ist?';

  @override
  String get ourWarehouses => 'Unsere Lager';

  @override
  String get warehouse => 'Lager';

  @override
  String get notSet => 'Nicht festgelegt';

  @override
  String get noAddressYet => 'Straßenadresse noch nicht hinterlegt: keine Pakete hierher senden';
}
