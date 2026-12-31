// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'seller_localizations.dart';

// ignore_for_file: type=lint

/// The translations for German (`de`).
class SellerLocalizationsDe extends SellerLocalizations {
  SellerLocalizationsDe([String locale = 'de']) : super(locale);

  @override
  String get configError => 'Diese Version hat eine ungültige Konfiguration. Wenden Sie sich an den Support.';

  @override
  String get parcelTitle => 'Paket';

  @override
  String get deadlineTitle => 'Zahlungsfrist';

  @override
  String get trackingCollectedByCarrier => 'Vom Zusteller abgeholt';

  @override
  String get trackingDepartedFromOrigin => 'Ursprungsort verlassen';

  @override
  String get trackingArrivedAtDestination => 'Am Zielort angekommen';

  @override
  String get trackingOutForDelivery => 'In Zustellung';

  @override
  String get trackingReadyForPickup => 'Abholbereit';

  @override
  String get trackingDeliveryAttemptUnsuccessful => 'Zustellversuch erfolglos';

  @override
  String get trackingReturningToSender => 'Rücksendung an den Absender';

  @override
  String get trackingShipmentUpdate => 'Sendungsaktualisierung';

  @override
  String get shopActive => 'aktiv';

  @override
  String get shopPaused => 'pausiert';

  @override
  String get shopPending => 'ausstehend';

  @override
  String get shopSuspended => 'gesperrt';

  @override
  String get supplierIssue => 'Kinan klärt ein Lieferantenproblem bei dieser Bestellung – Sie müssen nichts tun';

  @override
  String get hideSelected => 'Ausgewählte Bestellungen aus Ihrer Liste entfernen? Kinan bewahrt die Unterlagen auf.';

  @override
  String get pickPage => 'Seite auswählen';

  @override
  String get bulkWarning =>
      'Ausgewählte Produkte entfernen? Käufer sehen sie nicht mehr. Frühere Bestellungen bleiben unberührt. Verknüpfte eBay-Angebote können ebenfalls enden.';

  @override
  String get supplierNotice => 'Verbinden Sie Ihr Lieferantenkonto';

  @override
  String get supplierRenew => 'Erneuern Sie Ihre Lieferantenverbindung';

  @override
  String get ebayNotice => 'Auf eBay verkaufen';

  @override
  String get websiteOnlyNotice => 'Wird auf der Website des Verkäuferzentrums verwaltet.';

  @override
  String get historySales => 'Verkäufe';

  @override
  String get historyFee => 'Kinan-Provision';

  @override
  String get historyRefund => 'Erstattung';

  @override
  String get historyNet => 'Sie verdienen';

  @override
  String get historyEmpty => 'Noch keine Einnahmen.';

  @override
  String get appTitle => 'Kinan Seller';

  @override
  String get brandSeller => 'Verkäufer';

  @override
  String get navDashboard => 'Dashboard';

  @override
  String get navHome => 'Start';

  @override
  String get navProducts => 'Produkte';

  @override
  String get navAdd => 'Hinzufügen';

  @override
  String get navOrders => 'Bestellungen';

  @override
  String get navEarnings => 'Einnahmen';

  @override
  String get navAccount => 'Konto';

  @override
  String get signInTitle => 'Melden Sie sich an, um auf Kinan zu verkaufen';

  @override
  String get signInHint =>
      'Kaufen Sie bereits bei Kinan ein? Sie können dieselbe E-Mail-Adresse oder Gmail verwenden – Ihr Shop ist ein eigenes Konto.';

  @override
  String get email => 'E-Mail';

  @override
  String get password => 'Passwort';

  @override
  String get signIn => 'Anmelden';

  @override
  String get forgotPassword => 'Passwort vergessen?';

  @override
  String get openShop => 'Shop eröffnen';

  @override
  String get openShopHint =>
      'Neue Shops werden auf der Website eröffnet: Kinan prüft jeden neuen Verkäufer vor der ersten Veröffentlichung.';

  @override
  String get notSeller => 'Dies ist kein Verkäuferkonto. Kunden kaufen im Kinan-Shop ein.';

  @override
  String get goToStore => 'Zum Kinan-Shop';

  @override
  String get npTitle => 'Eigenes Passwort wählen';

  @override
  String get npBody =>
      'Sie haben sich mit einem temporären Passwort angemeldet. Wählen Sie ein neues (mindestens 10 Zeichen), um Ihren Shop zu öffnen.';

  @override
  String get npCurrent => 'Temporäres Passwort';

  @override
  String get npNew => 'Neues Passwort';

  @override
  String get npAgain => 'Neues Passwort wiederholen';

  @override
  String get npMismatch => 'Die beiden neuen Passwörter stimmen nicht überein';

  @override
  String get npShort => 'Mindestens 10 Zeichen';

  @override
  String get npSave => 'Speichern und fortfahren';

  @override
  String get npSaved => 'Passwort gespeichert';

  @override
  String get termsTitle => 'Bitte akzeptieren Sie die Verkäuferbedingungen';

  @override
  String termsBody(String version) {
    return 'Um weiter auf Kinan zu verkaufen, lesen und akzeptieren Sie die aktuellen Verkäuferbedingungen (Version $version). Sie erklären, was Sie verkaufen dürfen, wie Bestellungen, Provision und Auszahlungen funktionieren und welche Rechte Sie haben.';
  }

  @override
  String get termsCheck =>
      'Ich habe die Verkäuferbedingungen und die Datenschutzerklärung gelesen und akzeptiere sie, und ich bestätige, dass ich nur legale, sichere und echte Produkte verkaufe.';

  @override
  String get termsRead => 'Verkäuferbedingungen lesen';

  @override
  String get privacyRead => 'Datenschutzerklärung lesen';

  @override
  String get termsAccept => 'Akzeptieren und fortfahren';

  @override
  String get termsTick => 'Bitte setzen Sie das Häkchen, um die Verkäuferbedingungen zu akzeptieren';

  @override
  String get verifyReviewTitle => 'Ihr Antrag wird geprüft';

  @override
  String get verifyReviewBody =>
      'Kinan prüft Ihre Angaben und Dokumente, in der Regel innerhalb von 1–2 Werktagen. Wir schreiben Ihnen, und Sie können Produkte hinzufügen, sobald Ihr Shop genehmigt ist.';

  @override
  String get verifyTitle => 'Bestätigen Sie Ihre Identität';

  @override
  String get verifyBody =>
      'Damit Kinan für Kunden sicher bleibt, bestätigt jeder Verkäufer vor der Shop-Eröffnung seine Identität. Das dauert etwa 3 Minuten.';

  @override
  String get verifyRejected => 'Bitte korrigieren Sie Ihren Antrag';

  @override
  String get verifyOnWeb => 'Auf der Website verifizieren';

  @override
  String get checkAgain => 'Erneut prüfen';

  @override
  String get bannerPaused => 'Ihr Shop ist pausiert';

  @override
  String get bannerPausedBody =>
      'Kinan hat Ihren Shop vorerst abgeschaltet: Ihre Produkte sind für Käufer nicht sichtbar. Ihre Bestellungen und Einnahmen sind sicher. Wenden Sie sich an den Kinan-Support, um ihn wieder einzuschalten.';

  @override
  String get bannerSuspended => 'Ihr Shop ist gesperrt';

  @override
  String get bannerSuspendedBody => 'Ihre Produkte sind für Käufer nicht sichtbar. Einzelheiten erfahren Sie beim Kinan-Support.';

  @override
  String hello(String name) {
    return 'Hallo, $name';
  }

  @override
  String get helloSub => 'Das braucht heute Ihre Aufmerksamkeit.';

  @override
  String get kpiLive => 'Aktive Produkte';

  @override
  String get kpiReview => 'In Prüfung';

  @override
  String get kpiChanges => 'Änderungen nötig';

  @override
  String get kpiOrders => 'Bestellungen';

  @override
  String get kpiAvailable => 'Auszahlbar';

  @override
  String get kpiOnTheWay => 'Unterwegs';

  @override
  String get attention => 'Handlungsbedarf';

  @override
  String attnOpen(int count) {
    return '$count offen';
  }

  @override
  String get attnNone => 'Im Moment gibt es nichts zu tun.';

  @override
  String get attnPay => 'Bestellungen, die auf Ihre Zahlung an den Lieferanten warten';

  @override
  String get attnProblems => 'Bestellungen mit einem Einkaufsproblem';

  @override
  String get attnRejected => 'Produkte mit Änderungsbedarf';

  @override
  String get attnUnavailable => 'Beim Lieferanten nicht verfügbare Produkte';

  @override
  String get attnSync => 'Produkte, deren letzte Preis- oder Bestandsaktualisierung fehlgeschlagen ist';

  @override
  String get attnPreparing => 'Bestellungen in Vorbereitung';

  @override
  String get attnReview => 'Produkte in Prüfung';

  @override
  String attnMoney(String amount) {
    return 'Auszahlbares Guthaben: $amount';
  }

  @override
  String get withdraw => 'Auszahlen';

  @override
  String get recentOrders => 'Letzte Bestellungen';

  @override
  String get seeAll => 'Alle ansehen';

  @override
  String get noOrdersYet => 'Noch keine Bestellungen. Sobald Käufer Ihre Produkte bestellen, erscheinen sie hier.';

  @override
  String get productsTitle => 'Produkte';

  @override
  String get fAll => 'Alle';

  @override
  String get fLive => 'Aktiv';

  @override
  String get fReview => 'In Prüfung';

  @override
  String get fChanges => 'Änderungen nötig';

  @override
  String get fPaused => 'Pausiert';

  @override
  String get stUnavailable => 'Beim Lieferanten nicht verfügbar';

  @override
  String options(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count Optionen', one: '1 Option');
    return '$_temp0';
  }

  @override
  String kinanNote(String note) {
    return 'Hinweis von Kinan: $note';
  }

  @override
  String get pause => 'Pausieren';

  @override
  String get goLive => 'Veröffentlichen';

  @override
  String get removeProduct => 'Aus dem Shop entfernen';

  @override
  String get productLive => 'Produkt ist aktiv';

  @override
  String get productPaused => 'Produkt pausiert';

  @override
  String get removeConfirm =>
      'Dieses Produkt aus Ihrem Shop entfernen? Käufer sehen es nicht mehr; frühere Bestellungen bleiben unberührt.';

  @override
  String get removed => 'Produkt entfernt';

  @override
  String get cancel => 'Abbrechen';

  @override
  String get kinanCatalogue => 'Kinan-Katalog · Versand durch Kinan';

  @override
  String get productsEmpty => 'Noch keine Produkte';

  @override
  String get productsEmptyFiltered => 'Nichts in dieser Liste';

  @override
  String get productsReviewNote =>
      'Neue Produkte und Änderungen an Titel, Beschreibung oder Fotos werden von Kinan geprüft, bevor Käufer sie sehen. Preisänderungen gelten sofort.';

  @override
  String get previous => 'Zurück';

  @override
  String get next => 'Weiter';

  @override
  String pageOf(int page, int pages) {
    return 'Seite $page / $pages';
  }

  @override
  String get ordersTitle => 'Bestellungen';

  @override
  String get ordersPrivacy => 'Namen und Adressen der Käufer bleiben privat. Kinan übernimmt die Lieferung an den Käufer.';

  @override
  String get ordersEmpty => 'Noch keine Bestellungen';

  @override
  String get ordersEmptyBody => 'Bezahlte Bestellungen Ihrer Produkte erscheinen hier.';

  @override
  String get noOpenOrders => 'Keine offenen Bestellungen';

  @override
  String get cancelledOrders => 'Stornierte Bestellungen';

  @override
  String supplierStatus(String status) {
    return 'Lieferant: $status';
  }

  @override
  String items(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count Artikel', one: '1 Artikel');
    return '$_temp0';
  }

  @override
  String get earningsTitle => 'Einnahmen';

  @override
  String get eOnTheWay => 'Unterwegs (Bestellung noch nicht zugestellt)';

  @override
  String get eAvailable => 'Zur Auszahlung verfügbar';

  @override
  String get eInProgress => 'Auszahlung läuft';

  @override
  String get eWithdrawn => 'Ausgezahlt';

  @override
  String get flowOnTheWay => 'Unterwegs';

  @override
  String get flowOnTheWayBody => 'Bestellung bezahlt, noch nicht zugestellt';

  @override
  String get flowAvailable => 'Verfügbar';

  @override
  String get flowAvailableBody => 'Zugestellt und Rückgabefrist abgelaufen';

  @override
  String get flowInProgress => 'Auszahlung läuft';

  @override
  String get flowInProgressBody => 'Sie haben eine Auszahlung angefordert; Kinan sendet sie';

  @override
  String get flowWithdrawn => 'Ausgezahlt';

  @override
  String get flowWithdrawnBody => 'An Ihr Auszahlungskonto gesendet';

  @override
  String get payoutsTitle => 'Auszahlungen';

  @override
  String get psRequested => 'Angefordert';

  @override
  String get psProcessing => 'Wird gesendet';

  @override
  String get psPaid => 'Gesendet';

  @override
  String get psDeclined => 'Abgelehnt';

  @override
  String get entriesTitle => 'Letzte Einnahmen';

  @override
  String get esPending => 'Unterwegs';

  @override
  String get esPayable => 'Verfügbar';

  @override
  String get esPaid => 'Ausgezahlt';

  @override
  String get payoutsOnWeb => 'Auszahlungskonten und Auszahlungen werden im Verkäuferzentrum auf der Website verwaltet.';

  @override
  String get openPayouts => 'Auszahlungen auf der Website öffnen';

  @override
  String get accountTitle => 'Konto';

  @override
  String get language => 'Sprache';

  @override
  String get theme => 'Design';

  @override
  String get themeSystem => 'System';

  @override
  String get themeLight => 'Hell';

  @override
  String get themeDark => 'Dunkel';

  @override
  String get openSellerCenter => 'Verkäuferzentrum auf der Website öffnen';

  @override
  String get sellerTerms => 'Verkäuferbedingungen';

  @override
  String get privacy => 'Datenschutzerklärung';

  @override
  String get signOut => 'Abmelden';

  @override
  String get retry => 'Erneut versuchen';

  @override
  String get shopSettings => 'Shop-Einstellungen';

  @override
  String get shopName => 'Shopname';

  @override
  String get shopNameRequired => 'Geben Sie Ihren Shopnamen ein';

  @override
  String get shopDescription => 'Shopbeschreibung';

  @override
  String get shopDescriptionHint => 'Was Sie verkaufen und warum Kunden es lieben werden';

  @override
  String get returnPolicy => 'Rückgaberichtlinie';

  @override
  String get returnPolicyNote =>
      'Wird auf Ihrer Shopseite und bei jedem Produkt angezeigt. Formulieren Sie klar – internationale Rückgaben sind teuer.';

  @override
  String get defaultMarkup => 'Standardaufschlag auf die Lieferantenkosten (%)';

  @override
  String get markupInvalid => 'Geben Sie einen Aufschlag von 0 bis 500 ein';

  @override
  String get save => 'Speichern';

  @override
  String get settingsSaved => 'Einstellungen gespeichert';

  @override
  String commissionLine(String profit, String price, String status) {
    return 'Provision: $profit % des Gewinns ($price % des Preises bei Produkten, die Sie selbst versenden) · Status: $status';
  }

  @override
  String get shopMediaOnWeb => 'Logo, Titelbild und Shopbereiche werden im Verkäuferzentrum auf der Website bearbeitet.';

  @override
  String get yourShopInKinan => 'Ihr Shop in Kinan Shop';

  @override
  String get yourShopInKinanBody => 'Sehen Sie Ihren Shop mit den Augen der Kunden.';

  @override
  String get viewShop => 'Shop ansehen';

  @override
  String get displayPrefs => 'Anzeigeeinstellungen';

  @override
  String get statsTitle => 'Letzte 30 Tage';

  @override
  String statsLine(int views, int orders, String revenue) {
    return '$views Aufrufe · $orders Bestellungen · $revenue';
  }

  @override
  String get statProduct => 'Produkt';

  @override
  String get statViews => 'Aufrufe';

  @override
  String get statOrders => 'Bestellungen';

  @override
  String get statConversion => 'Conversion';

  @override
  String get statsEmpty => 'Aufrufe Ihrer Produkte erscheinen hier.';

  @override
  String get statsChartLabel => 'Aufrufe pro Tag';

  @override
  String get removeFromList => 'Aus meiner Liste entfernen';

  @override
  String get removedFromList => 'Aus Ihrer Liste entfernt';

  @override
  String get removeAllCancelled => 'Alle stornierten aus meiner Liste entfernen';

  @override
  String get removeAllCancelledConfirm =>
      'Alle stornierten Bestellungen aus Ihrer Liste entfernen? Kinan bewahrt die Unterlagen auf; sie werden hier nur nicht mehr angezeigt.';

  @override
  String removedCount(int count) {
    return '$count aus Ihrer Liste entfernt';
  }

  @override
  String get statementTitle => 'Kontoauszug';

  @override
  String get statementBody =>
      'Ein PDF mit Ihren Verkäufen, der Kinan-Provision, Erstattungen und Auszahlungen für einen Zeitraum, mit Ihrem Saldo.';

  @override
  String get periodThisMonth => 'Dieser Monat';

  @override
  String get periodLastMonth => 'Letzter Monat';

  @override
  String get periodLast3Months => 'Letzte 3 Monate';

  @override
  String get periodThisYear => 'Dieses Jahr';

  @override
  String get dateFrom => 'Von';

  @override
  String get dateTo => 'Bis';

  @override
  String get downloadPdf => 'PDF herunterladen';

  @override
  String get statementFailed => 'Auszug konnte nicht erstellt werden';

  @override
  String get statementDates => 'Das Startdatum liegt nach dem Enddatum';

  @override
  String get messages => 'Nachrichten';

  @override
  String get send => 'Senden';

  @override
  String get you => 'Sie';

  @override
  String get writeToCustomer => 'Dem Kunden schreiben';

  @override
  String get noOrderMessages => 'Noch keine Nachrichten. Kunden können Ihnen zu dieser Bestellung schreiben.';

  @override
  String get editPrices => 'Preise bearbeiten';

  @override
  String get changePrice => 'Preis ändern';

  @override
  String get prices => 'Preise';

  @override
  String get markup => 'Aufschlag';

  @override
  String get applyToAll => 'Auf alle anwenden';

  @override
  String get supplierCost => 'Lieferantenkosten';

  @override
  String get kinanPrice => 'Kinan-Preis';

  @override
  String get stock => 'Bestand';

  @override
  String get standardOption => 'Standard';

  @override
  String yourPrice(String currency) {
    return 'Ihr Preis ($currency)';
  }

  @override
  String marginNote(String pct, String rate, String currency) {
    return 'Marge vor Abzug der Kinan-Provision ($pct % des Gewinns). Kosten berechnet mit ¥$rate = 1 $currency.';
  }

  @override
  String get everyOptionNeedsPrice => 'Jede Option braucht einen Preis.';

  @override
  String priceAboveKinan(String price) {
    return 'Der Preis muss über dem Kinan-Preis liegen ($price)';
  }

  @override
  String get saveChanges => 'Änderungen speichern';

  @override
  String get pricesUpdated => 'Preise aktualisiert';

  @override
  String get pricesGoLive =>
      'Preisänderungen gelten sofort. Wenn Sie Titel, Beschreibung oder Fotos ändern, wird das Produkt erneut geprüft.';

  @override
  String get refreshCostStock => 'Kosten und Bestand aktualisieren';

  @override
  String get costStockUpdated => 'Kosten und Bestand aktualisiert';

  @override
  String get editDetailsOnWeb => 'Titel, Beschreibung und Fotos auf der Website bearbeiten';

  @override
  String get kinanCatalogTitle => 'Kinan-Katalog';

  @override
  String catalogIntro(int count) {
    return '$count verkaufsfertige Produkte. Sie zahlen den Kinan-Preis erst, wenn ein Kunde kauft; Ihr Gewinn ist Ihr Preis − Kinan-Preis − Kinan-Provision. Der Versand kommt an der Kasse hinzu.';
  }

  @override
  String get searchProducts => 'Produkte suchen';

  @override
  String get search => 'Suchen';

  @override
  String get allDepartments => 'Alle Abteilungen';

  @override
  String get nothingFound => 'Nichts gefunden';

  @override
  String get catalogEmptyHint => 'Versuchen Sie ein anderes Wort oder eine andere Abteilung.';

  @override
  String get priceFrom => '(ab)';

  @override
  String deliveryDays(int days) {
    return 'Lieferung $days Tage';
  }

  @override
  String get inYourShop => 'In Ihrem Shop';

  @override
  String get addToMyShop => 'Zu meinem Shop hinzufügen';

  @override
  String get addedToShop => 'Zu Ihrem Shop hinzugefügt – es ist aktiv';

  @override
  String get otherStoresSelling => 'Andere Shops, die dieses Produkt verkaufen';

  @override
  String get youCanStillAdd => 'Sie können es trotzdem hinzufügen und Ihren eigenen Preis festlegen.';

  @override
  String get yourProfit => 'Ihr Gewinn*';

  @override
  String profitNote(String pct) {
    return '*Vor der Kinan-Provision: $pct % dieses Gewinns.';
  }

  @override
  String deliveryToCustomer(int days) {
    return 'Lieferung an den Kunden: etwa $days Tage.';
  }

  @override
  String get addManually => 'Produkt manuell hinzufügen';

  @override
  String get editProduct => 'Produkt bearbeiten';

  @override
  String get shopNotActiveForProducts => 'Ihr Shop muss genehmigt sein, bevor Sie Produkte hinzufügen.';

  @override
  String get photoLinkHttps => 'Fotolinks müssen mit https:// beginnen';

  @override
  String get upToSixPhotos => 'Bis zu 6 Fotos';

  @override
  String get enterTitle => 'Geben Sie einen Produkttitel ein';

  @override
  String get addOnePhoto => 'Fügen Sie mindestens ein Foto hinzu';

  @override
  String get chooseCategory => 'Wählen Sie eine Kategorie';

  @override
  String get invalidWeight => 'Ungültiges Gewicht';

  @override
  String enterPriceFor(String name) {
    return 'Geben Sie einen Preis für $name ein';
  }

  @override
  String optionNumber(int n) {
    return 'Option $n';
  }

  @override
  String get nameEveryOption => 'Geben Sie jeder Option einen Namen (z. B. Größe oder Farbe)';

  @override
  String get invalidStock => 'Ungültiger Bestand';

  @override
  String get invalidCost => 'Ungültige Kosten';

  @override
  String get sentForReview => 'Zur Prüfung an Kinan gesendet';

  @override
  String get saved => 'Gespeichert';

  @override
  String aliexpressShipsDirect(String days, String currency) {
    return 'Versand direkt von AliExpress an den Kunden (etwa $days Tage). Die Kosten sind in $currency.';
  }

  @override
  String get taobaoShipsWarehouse =>
      'Geht an das Kinan-Lager in China, wird geprüft und dann mit den anderen Artikeln an den Kunden versandt. Die Kosten sind in CNY (¥).';

  @override
  String get whereFrom => 'Woher kommt es?';

  @override
  String get taobao => 'Taobao';

  @override
  String get supplierPlatform => 'Lieferantenplattform';

  @override
  String get aliexpress => 'AliExpress';

  @override
  String get aliexpressLink => 'AliExpress-Link';

  @override
  String get taobaoLink => 'Taobao-/Tmall-Link';

  @override
  String get supplierLink => 'Lieferantenlink';

  @override
  String get pasteProductLink => 'Produktlink oder Teilen-Text einfügen';

  @override
  String get onlyKinanSeesLink => 'Nur Kinan sieht das – wir kaufen damit den Artikel ein, wenn er verkauft wird.';

  @override
  String get titleForCustomers => 'Titel (für Kunden sichtbar)';

  @override
  String get photos => 'Fotos';

  @override
  String get photosHint => 'Bis zu 6. Verwenden Sie eigene Fotos oder solche, für die Sie die Rechte haben.';

  @override
  String get noPhotosYet => 'Noch keine Fotos';

  @override
  String get removePhoto => 'Foto entfernen';

  @override
  String get photoLinkHint => 'https://… Fotolink';

  @override
  String get addPhotoLink => 'Foto hinzufügen';

  @override
  String get photoRights => 'Fügen Sie einen Fotolink (https) hinzu. Fotos vom Telefon lassen sich vorerst nur auf der Website hinzufügen.';

  @override
  String get optionsAndPrices => 'Optionen und Preise';

  @override
  String get optionsHint =>
      'Eine Zeile pro Größe oder Farbe. Ihre Kosten sind optional und privat – sie helfen Kinan, Ihre Marge zu prüfen.';

  @override
  String get addOption => '+ Option hinzufügen';

  @override
  String get category => 'Kategorie';

  @override
  String get choose => 'Auswählen…';

  @override
  String get weightPerItem => 'Gewicht pro Artikel (kg)';

  @override
  String get weightHint => 'Dient zur Berechnung des Versands. Leer lassen für 0,5 kg.';

  @override
  String get description => 'Beschreibung';

  @override
  String get searchKeywords => 'Suchbegriffe';

  @override
  String get keywordsHint => 'Mit Kommas trennen. Kunden, die nach diesen Wörtern suchen, finden Ihr Produkt.';

  @override
  String get arabicTitleDescription => 'Titel und Beschreibung auf Arabisch (optional)';

  @override
  String get arabicHint =>
      'Leer lassen, dann übersetzt Kinan Ihr Produkt automatisch ins Arabische. Für das beste Ergebnis selbst schreiben.';

  @override
  String get arabicTitle => 'Arabischer Titel';

  @override
  String get arabicDescription => 'Arabische Beschreibung';

  @override
  String get submitForReview => 'Zur Prüfung einreichen';

  @override
  String get kinanReviewsNew => 'Kinan prüft neue Produkte, bevor Kunden sie sehen.';

  @override
  String get cost => 'Kosten';

  @override
  String get option => 'Option';

  @override
  String get optional => '(optional)';

  @override
  String get optionHint => 'z. B. Schwarz / XL';

  @override
  String get removeOption => 'Option entfernen';

  @override
  String get price => 'Preis';

  @override
  String get optShort => 'opt.';

  @override
  String get editDetails => 'Titel, Beschreibung und Fotos bearbeiten';

  @override
  String get slAwaitingPayment => 'Zahlung ausstehend';

  @override
  String get slPaid => 'Bezahlt';

  @override
  String get slPreparingYourOrder => 'Ihre Bestellung wird vorbereitet';

  @override
  String get slQualityCheck => 'Qualitätsprüfung';

  @override
  String get slReadyToShip => 'Versandbereit';

  @override
  String get slShipped => 'Versandt';

  @override
  String get slDelivered => 'Zugestellt';

  @override
  String get slCancelled => 'Storniert';

  @override
  String get slRefunded => 'Erstattet';

  @override
  String get slNeedsAttention => 'Handlungsbedarf';

  @override
  String get slKinanIsOrderingIt => 'Kinan bestellt es gerade';

  @override
  String get slOrderedByKinan => 'Von Kinan bestellt';

  @override
  String get slBeingPrepared => 'In Vorbereitung';

  @override
  String get slShippedToTheCustomer => 'An den Kunden versandt';

  @override
  String get slKinanIsReplacingTheSupplierOrder => 'Kinan ersetzt die Lieferantenbestellung';

  @override
  String get slToBuyManuallyFromTheSupplier => 'Manuell beim Lieferanten kaufen';

  @override
  String get slBoughtWaitingForSupplierShipment => 'Gekauft – warten auf Versand durch den Lieferanten';

  @override
  String get slSubmitting => 'Wird übermittelt';

  @override
  String get slBeingCreated => 'Wird erstellt';

  @override
  String get slAwaitingSellerPayment => 'Warten auf Zahlung des Verkäufers';

  @override
  String get slPaidAwaitingSupplierShipment => 'Bezahlt, warten auf Versand durch den Lieferanten';

  @override
  String get slShippedToWarehouse => 'An das Lager versandt';

  @override
  String get slClosed => 'Geschlossen';

  @override
  String get slCreationFailed => 'Erstellung fehlgeschlagen';

  @override
  String get slToOrderOnAliexpress => 'Auf AliExpress zu bestellen';

  @override
  String get slOrderedPayItOnAliexpress => 'Bestellt – auf AliExpress bezahlen';

  @override
  String get slPaidAliexpressPreparing => 'Bezahlt – AliExpress bereitet vor';

  @override
  String get slCancelledOnAliexpress => 'Auf AliExpress storniert';

  @override
  String get slToOrderOnCj => 'Bei CJ zu bestellen';

  @override
  String get slCreatedOnCjWaitingForPayment => 'Bei CJ erstellt – Zahlung ausstehend';

  @override
  String get slPaidCjIsPreparingIt => 'Bezahlt – CJ bereitet es vor';

  @override
  String get slCancelledOnCj => 'Bei CJ storniert';

  @override
  String get slToOrderOnBanggood => 'Bei Banggood zu bestellen';

  @override
  String get slCreatedOnBanggoodPayItOnBanggoodComApiorderlist => 'Bei Banggood erstellt – auf banggood.com → ApiOrderList bezahlen';

  @override
  String get slPaidBanggoodIsPreparingIt => 'Bezahlt – Banggood bereitet es vor';

  @override
  String get slCancelledOnBanggood => 'Bei Banggood storniert';

  @override
  String get slKinanIsHandlingIt => 'Kinan kümmert sich darum';

  @override
  String get addProduct => 'Produkt hinzufügen';

  @override
  String orderCost(String cost) {
    return 'Kosten ¥$cost';
  }

  @override
  String get openKinanShop => 'Kinan Shop';

  @override
  String get continueWithGoogle => 'Weiter mit Google';

  @override
  String get googleWaiting => 'Schließen Sie die Anmeldung mit Google im Browser ab. Sie kehren automatisch hierher zurück.';

  @override
  String get orEmail => 'Oder mit E-Mail und Passwort';

  @override
  String get googleExpired => 'Der Anmeldelink ist abgelaufen. Bitte versuchen Sie es erneut.';

  @override
  String get googleNoSeller => 'Dieses Google-Konto hat noch kein Verkäuferkonto. Eröffnen Sie zuerst einen Shop auf der Website.';

  @override
  String kinanCommissionLine(String pct, String amount) {
    return 'Kinan-Provision ($pct %): $amount';
  }

  @override
  String get netProfitLabel => 'Ihr Nettogewinn pro Verkauf (Schätzung)';

  @override
  String get navMore => 'Mehr';

  @override
  String get orderPrivacyNote =>
      'Nur die Lageradresse – Name und Adresse des Käufers werden Ihnen nie mitgeteilt. Lieferantenpakete gehen an das Lager von Kinan.';

  @override
  String get addFromLink => 'Über einen Produktlink hinzufügen';

  @override
  String get productLink => 'Produktlink';

  @override
  String get linkSuppliers => 'Kinan, Taobao, Tmall, AliExpress, CJdropshipping, Banggood oder die Seite eines anderen Shops.';

  @override
  String get getProductDetails => 'Produktdaten abrufen';

  @override
  String get pasteValidLink => 'Füge einen gültigen Produktlink ein.';

  @override
  String get pasteKinanProductPage => 'Füge den Link einer Produktseite auf kinan.shop ein.';

  @override
  String get kinanNotForResale => 'Dieses Kinan-Produkt steht nicht zum Wiederverkauf bereit.';

  @override
  String get supplierImportOff => 'Der Lieferantenimport ist für dieses Konto deaktiviert.';

  @override
  String get supplierUnavailable => 'Die Verbindung zum Lieferanten ist nicht verfügbar.';

  @override
  String get alreadyHaveProduct => 'Du hast dieses Produkt bereits — es wird geöffnet';

  @override
  String get sourcePrice => 'Preis auf der Originalseite';

  @override
  String get continueManually => 'Weiter mit dem manuellen Formular';

  @override
  String get searchToAdd => 'Oder nach Produkten zum Hinzufügen suchen';

  @override
  String get searchToAddHint => 'Suchwörter, z. B. Schreibtischlampe';

  @override
  String get editBeforePublishing => 'Vor dem Veröffentlichen bearbeiten';

  @override
  String shipsFromWarehouse(String name) {
    return 'Versand aus dem Lager $name';
  }

  @override
  String get clearTitleHint => 'Schreibe einen klaren englischen Titel. Lieferantentitel sind oft auf Chinesisch und voller Suchwörter.';

  @override
  String get noSupplierPhotos =>
      'Dieser Artikel stammt aus dem allgemeinen Katalog des Lieferanten, seine Originalfotos dürfen nicht verwendet werden. Füge eigene Fotos hinzu — ohne sie sehen Käufer das Produkt nicht.';

  @override
  String get ownPhotoLinks => 'Eigene Fotos (ein https-Link pro Zeile, werden zuerst gezeigt)';

  @override
  String get ownPhotosConfirm => 'Diese Fotos gehören mir oder ich darf sie verwenden.';

  @override
  String get confirmPhotoRights => 'Bestätige, dass dir die Fotos gehören, oder entferne sie.';

  @override
  String get addOwnPhoto => 'Füge mindestens ein eigenes Foto für dieses Produkt hinzu.';

  @override
  String get marginLabel => 'Marge';

  @override
  String get uploadSpreadsheet => 'Tabelle hochladen';

  @override
  String get csvIntro => 'Viele Produkte auf einmal aus Excel oder Google Sheets (als CSV gespeichert).';

  @override
  String get csvColumns =>
      'Spalten: title, price, stock, option, cost_cny, category, weight_kg, source_link, image_urls, description. Zeilen mit demselben Titel werden ein Produkt mit Optionen. Lass den Preis leer, um deinen Aufschlag auf cost_cny anzuwenden.';

  @override
  String get csvTemplate => 'Vorlage herunterladen';

  @override
  String get csvChoose => 'CSV-Datei auswählen';

  @override
  String get csvNoRows => 'Keine Zeilen gefunden. Prüfe, ob die erste Zeile die Spaltennamen enthält.';

  @override
  String csvTooMany(String max) {
    return 'Bis zu $max Zeilen auf einmal. Teile die Datei auf und lade die Teile einzeln hoch.';
  }

  @override
  String get csvNotText =>
      'Diese Datei kann nicht gelesen werden. Speichere die Tabelle als CSV (UTF-8) mit höchstens 2 MB und wähle sie erneut.';

  @override
  String csvFound(String name, String rows, String products) {
    return '$name: Zeilen: $rows, Produkte: $products';
  }

  @override
  String get csvUnsure =>
      'Es kam keine Antwort, einige Produkte wurden vielleicht schon hinzugefügt. Prüfe deine Produkte, bevor du die Datei erneut hochlädst.';

  @override
  String csvCreated(String count) {
    return 'Zur Prüfung gesendete Produkte: $count';
  }

  @override
  String csvFailed(String count) {
    return 'Produkte mit Problemen: $count';
  }

  @override
  String csvRow(String row, String title, String error) {
    return 'Zeile $row, $title: $error';
  }

  @override
  String get linkBandTitle => 'Produkt hinzufügen';

  @override
  String get linkBandBody => 'Link einfügen – Kinan ergänzt Fotos und Angaben für Sie.';
}
