// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'ship_localizations.dart';

// ignore_for_file: type=lint

/// The translations for German (`de`).
class ShipLocalizationsDe extends ShipLocalizations {
  ShipLocalizationsDe([String locale = 'de']) : super(locale);

  @override
  String get appTitle => 'Kinan Ship';

  @override
  String get brandShip => 'Ship';

  @override
  String get configError => 'Diese Kopie von Kinan Ship wurde für einen anderen Server erstellt. Installieren Sie die offizielle App.';

  @override
  String get demoNotice => 'Vorschau: Versanddienste und Preise sind Beispiele, keine echten Angebote.';

  @override
  String get sendParcel => 'Paket senden';

  @override
  String get from => 'Von';

  @override
  String get to => 'Nach';

  @override
  String get country => 'Land';

  @override
  String get city => 'Stadt oder Ort';

  @override
  String get postcodeOptional => 'Postleitzahl (optional)';

  @override
  String get swap => 'Die beiden Orte tauschen';

  @override
  String get addParcel => 'Weiteres Paket hinzufügen';

  @override
  String get removeParcel => 'Dieses Paket entfernen';

  @override
  String parcelN(num n) {
    return 'Paket $n';
  }

  @override
  String get weightKg => 'Gewicht (kg)';

  @override
  String get lengthCm => 'Länge (cm)';

  @override
  String get widthCm => 'Breite (cm)';

  @override
  String get heightCm => 'Höhe (cm)';

  @override
  String get whatInside => 'Was ist drin';

  @override
  String get goodsDescription => 'Beschreibung der Waren';

  @override
  String get goodsValue => 'Wert der Waren (€)';

  @override
  String get goodsItems => 'Warenarten';

  @override
  String get customsNote => 'Für den Zoll nötig. Kinan zahlt Einfuhrzoll und Steuern, der Empfänger zahlt bei der Lieferung nichts.';

  @override
  String get compare => 'Preise vergleichen';

  @override
  String get comparing => 'Preise werden verglichen…';

  @override
  String get offersTitle => 'Lieferangebote';

  @override
  String get fillIn => 'Geben Sie die Sendung ein, um Preise und Lieferzeiten zu sehen.';

  @override
  String get noOffers =>
      'Kein Versanddienst bietet für diese Sendung eine verzollte Lieferung von Tür zu Tür an. Versuchen Sie kleinere oder leichtere Pakete.';

  @override
  String offersCount(num count, String kg) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count Angebote', one: '1 Angebot');
    return '$_temp0 · berechnetes Gewicht $kg kg';
  }

  @override
  String get lowestPrice => 'Niedrigster Preis';

  @override
  String get fastest => 'Schnellste Lieferung';

  @override
  String get termsAll => 'Jedes Angebot hat eigene Versandbedingungen: Sie regeln, wer Einfuhrzoll und Steuern zahlt.';

  @override
  String get included => 'Inbegriffen';

  @override
  String get notIncluded => 'Nicht enthalten';

  @override
  String get notConfirmed => 'Nicht bestätigt';

  @override
  String get dropOff => 'Sie geben das Paket bei der Post ab';

  @override
  String get collectionNotConfirmed => 'Die Abholung beim Absender ist nicht bestätigt';

  @override
  String get cannotBookYet => 'Noch nicht buchbar';

  @override
  String get bookOnWebsite => 'Dieses Angebot auf der Website buchen';

  @override
  String get bestValue => 'Bestes Preis-Leistungs-Verhältnis';

  @override
  String get acceptDuties =>
      'Mir ist bewusst, dass Einfuhrzoll und Steuern nicht enthalten sind: Der Empfänger muss sie und eine Zollgebühr möglicherweise bei der Lieferung zahlen.';

  @override
  String get acceptExw => 'Mir ist bewusst, dass ich die nicht enthaltenen Leistungen selbst organisieren und bezahlen muss.';

  @override
  String get dutiesEstimated => 'Zoll und Steuern sind für gewöhnliche Waren geschätzt; eine Differenz übernimmt Kinan.';

  @override
  String get shipping => 'Versand';

  @override
  String get dutiesTaxes => 'Zoll und Steuern';

  @override
  String get total => 'Gesamt';

  @override
  String get doorToDoor => 'Von Tür zu Tür: beim Absender abgeholt, dem Empfänger zugestellt';

  @override
  String workingDays(num min) {
    String _temp0 = intl.Intl.pluralLogic(min, locale: localeName, other: '$min Werktage', one: '1 Werktag');
    return '$_temp0';
  }

  @override
  String workingDaysRange(num min, num max) {
    return '$min–$max Werktage';
  }

  @override
  String get chooseOffer => 'Dieses Angebot wählen';

  @override
  String get chosen => 'Gewählt';

  @override
  String get bookTitle => 'Dieses Angebot buchen';

  @override
  String get sender => 'Absender';

  @override
  String get receiver => 'Empfänger';

  @override
  String get fullName => 'Vollständiger Name';

  @override
  String get phone => 'Telefon mit Ländervorwahl';

  @override
  String get email => 'E-Mail';

  @override
  String get emailOptional => 'E-Mail (optional)';

  @override
  String get street => 'Straße und Hausnummer';

  @override
  String get flat => 'Wohnung, Etage (optional)';

  @override
  String get postcode => 'Postleitzahl';

  @override
  String get noProhibited =>
      'Das Paket enthält keine verbotenen oder gefährlichen Güter (lose Batterien, brennbare Flüssigkeiten, Waffen, Bargeld, Medikamente ohne Rezept).';

  @override
  String get acceptTerms => 'Ich akzeptiere die AGB und den Datenschutzhinweis.';

  @override
  String get readTerms => 'AGB';

  @override
  String get readPrivacy => 'Datenschutzhinweis';

  @override
  String get bookAndPay => 'Zahlungspflichtig buchen';

  @override
  String get yourBooking => 'Ihre Buchung';

  @override
  String get sendAnother => 'Weiteres Paket senden';

  @override
  String get stepPayment => 'Zahlung';

  @override
  String get stepPaid => 'Bezahlt';

  @override
  String get stepBooked => 'Versanddienst gebucht';

  @override
  String get stepDelivered => 'Zugestellt';

  @override
  String get reference => 'Referenz';

  @override
  String get termsShort => 'Vergleichen Sie Versanddienste, Preise und Versandbedingungen.';

  @override
  String get followParcel => 'Paket verfolgen';

  @override
  String get printLabel => 'Etikett drucken';

  @override
  String get labelHint => 'Kleben Sie das Etikett auf das Paket, bevor der Versanddienst kommt.';

  @override
  String get collection => 'Der Versanddienst holt das Paket an Ihrer Adresse ab. Abholnummer:';

  @override
  String get invoice => 'Rechnung herunterladen (PDF)';

  @override
  String get bookingCarrier => 'Wir buchen den Versanddienst. Etikett und Abholtag erhalten Sie per E-Mail.';

  @override
  String get payNow => 'Jetzt bezahlen';

  @override
  String get payNowHint =>
      'Die Zahlung öffnet die sichere Seite von Stripe im Browser. Kehren Sie nach der Zahlung hierher zurück und aktualisieren Sie.';

  @override
  String get demoPay => 'Bezahlen (Test, kein Geld)';

  @override
  String get demoPayHint => 'Kartenzahlungen sind hier nicht aktiviert, daher wird diese Testzahlung verwendet.';

  @override
  String get refresh => 'Aktualisieren';

  @override
  String get shipmentUpdates => 'Sendungsaktualisierungen';

  @override
  String get myBookings => 'Meine Buchungen';

  @override
  String get noBookings => 'Buchungen, die Sie in dieser App vornehmen, erscheinen hier.';

  @override
  String get forgetBooking => 'Von diesem Telefon entfernen';

  @override
  String get openingSoon => 'Demnächst verfügbar';

  @override
  String get soonTitle => 'Senden Sie ein Paket mit dem Versanddienst, der zu Ihnen passt';

  @override
  String get soonBody => 'Mit Kinan Ship geben Sie eine Sendung einmal ein und vergleichen dann Versanddienste nach Preis und Lieferzeit.';

  @override
  String get staffSignIn => 'Anmeldung für Personal';

  @override
  String get staffOnly => 'Kinan Ship ist vorerst nur für Kinan-Personal geöffnet.';

  @override
  String get notAllowed =>
      'Dieses Konto kann Kinan Ship noch nicht öffnen. Die Personalvorschau muss aktiviert sein, für ein Konto aus Admin, Einkauf, Finanzen, Support oder Lager.';

  @override
  String get signIn => 'Anmelden';

  @override
  String get password => 'Passwort';

  @override
  String get signOut => 'Abmelden';

  @override
  String get account => 'Konto';

  @override
  String get settings => 'Einstellungen';

  @override
  String get preferences => 'Präferenzen';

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
  String signedInAs(String email) {
    return 'Angemeldet als $email';
  }

  @override
  String get footer => '© 2026 KINAN COMMERCE LTD. Alle Rechte vorbehalten. Handelsregisternr. 17613327.';

  @override
  String get noConnection => 'Keine Verbindung. Prüfen Sie das Internet und versuchen Sie es erneut.';

  @override
  String get somethingWrong => 'Etwas ist schiefgelaufen. Versuchen Sie es erneut.';

  @override
  String get checkShipment => 'Prüfen Sie die Sendungsdaten';

  @override
  String get checkBooking => 'Prüfen Sie die Buchungsdaten';

  @override
  String get fileNotPdf => 'Die Datei konnte nicht geöffnet werden.';

  @override
  String upTo(num n) {
    return 'Bis zu $n Pakete pro Sendung';
  }

  @override
  String get visitShop => 'Shop besuchen';

  @override
  String get deleteAccount => 'Konto löschen';

  @override
  String get deleteNote =>
      'Kinan-Ship-Buchungen werden nicht storniert: Bereits gebuchte Pakete werden weiterhin zugestellt. Dieses Telefon vergisst sie, bewahren Sie daher vorher die Buchungs-E-Mails auf.';

  @override
  String get continueWithApple => 'Weiter mit Apple';

  @override
  String get continueWithGoogle => 'Weiter mit Google';

  @override
  String get browserWaiting => 'Schließen Sie die Anmeldung im Browser ab und kehren Sie dann hierher zurück.';

  @override
  String get orEmail => 'Oder mit E-Mail und Passwort';

  @override
  String get stShort => 'Mein Lager';

  @override
  String get stTitle => 'Meine Pakete in KINAN-Lagern';

  @override
  String get stEmpty => 'Noch keine Pakete in unseren Lagern.';

  @override
  String get stSend => 'Senden';

  @override
  String get stReady => 'Versandbereit';

  @override
  String get stBooked => 'Mit Kinan Ship gebucht';

  @override
  String get stService => 'Ein Service läuft';

  @override
  String get stMeasure => 'Das Lager muss es zuerst vermessen';

  @override
  String get stRepack => 'Das Lager verpackt es neu';

  @override
  String get stSupport => 'Schreiben Sie dem Support';

  @override
  String get stRepackAll => 'Wir verpacken jedes Paket vor dem Versand in KINAN-Verpackung.';

  @override
  String get stInspection => 'Fotoprüfung';

  @override
  String get stInspectionText => 'Wir öffnen ein Paket, prüfen es und senden Ihnen Fotos.';

  @override
  String get stCombine => 'In einen Karton zusammenlegen';

  @override
  String get stCombineText => 'Wir legen 2 oder mehr Pakete in einen Karton, Sie zahlen den Versand einmal.';

  @override
  String get stPerParcel => 'pro Paket';

  @override
  String get stFree => 'Kostenlos';

  @override
  String get stContinue => 'Weiter';

  @override
  String get stChooseOne => 'Wählen Sie ein Paket';

  @override
  String get stChooseMore => 'Wählen Sie 2 oder mehr Pakete';

  @override
  String get stNote => 'Hinweis für das Lager (optional)';

  @override
  String get stServices => 'Ihre Services';

  @override
  String get stPhoto => 'Prüffoto';

  @override
  String get stLooksRight => 'Alles in Ordnung';

  @override
  String get stWrong => 'Etwas stimmt nicht';

  @override
  String get stWhatWrong => 'Was stimmt nicht?';

  @override
  String get stSendTeam => 'An unser Team senden';

  @override
  String get stCancelAsked => 'Sie haben die Stornierung angefragt. Unser Team storniert und erstattet den Betrag.';

  @override
  String get stCancelService => 'Service stornieren';

  @override
  String get stCancelServiceAsk => 'Diesen Service stornieren?';

  @override
  String get stKeep => 'Behalten';

  @override
  String get stWarehouse => 'Lager';

  @override
  String get coTitle => 'Meine Pakete in einem Karton sammeln';

  @override
  String get coIntro =>
      'Kaufen Sie in mehreren Shops in China und senden Sie alles an ein Lager. Wir warten auf Ihre Pakete, legen sie in einen Karton und zeigen Ihnen die beste Verbindung.';

  @override
  String get coHere => 'Pakete hier:';

  @override
  String get coComing => 'Unterwegs:';

  @override
  String get coComplete => 'Alles, worauf Sie gewartet haben, ist da.';

  @override
  String get coWaited => 'Die gewählte längste Wartezeit ist vorbei.';

  @override
  String get coStorage => 'Ihre kostenlose Lagerung endet oder ist beendet.';

  @override
  String get coFull => 'Der Karton ist voll.';

  @override
  String get coFreeUntil => 'Kostenlose Lagerung bis:';

  @override
  String get coBest => 'Beste Verbindung jetzt:';

  @override
  String get coSave => 'In einem Karton sparen Sie etwa';

  @override
  String get coLeaves => 'Abfahrt:';

  @override
  String get coEstimate => 'Schätzung nur für den Versand. Den genauen Preis sehen Sie vor dem Bezahlen.';

  @override
  String get coPack => 'In einen Karton packen';

  @override
  String get coLine => 'Versandverbindung wählen';

  @override
  String get coStop => 'Sammeln beenden';

  @override
  String get coStopAsk => 'Sammeln beenden? Ihre Pakete bleiben im Lager.';

  @override
  String get coDeliverTo => 'Liefern nach';

  @override
  String get coHowMany => 'Wie viele Pakete? (optional)';

  @override
  String get coLongest => 'Längste Wartezeit in Tagen';

  @override
  String get coStart => 'Sammeln starten';

  @override
  String get storedParcel => 'Ein Paket in unserem Lager';

  @override
  String get storedNote => 'Unser Lager hat dieses Paket gewogen und vermessen und übergibt es dem Versanddienst.';

  @override
  String get storedOther => 'Stattdessen ein anderes Paket senden';

  @override
  String get storedSender => 'Absender ist unser Lager. Rechnung und Sendungsnummer senden wir Ihnen per E-Mail.';

  @override
  String get storedHandover => 'Unser Lager übergibt das Paket dem Versanddienst';

  @override
  String get kinanWarehouse => 'Kinan-Lager';

  @override
  String get noWarehouse => 'Keines';

  @override
  String get cancelBooking => 'Buchung stornieren';

  @override
  String get cancelBookingAsk => 'Diese Buchung stornieren?';

  @override
  String get cancelBookingAsked => 'Sie haben die Stornierung angefragt. Unser Team storniert die Buchung und erstattet den Betrag.';
}
