// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'account_localizations.dart';

// ignore_for_file: type=lint

/// The translations for German (`de`).
class AccountLocalizationsDe extends AccountLocalizations {
  AccountLocalizationsDe([String locale = 'de']) : super(locale);

  @override
  String get title => 'Ihr Konto löschen';

  @override
  String get intro =>
      'Dies ist Ihr Konto in allen Kinan-Apps und auf kinan.shop. Das Löschen ist endgültig und kann nicht rückgängig gemacht werden.';

  @override
  String get removedHeading => 'Sofort gelöscht';

  @override
  String get removedProfile =>
      'Ihr Profil: Name, E-Mail-Adresse, Telefonnummer und gespeicherte Adressen';

  @override
  String get removedSignIn =>
      'Ihre Anmeldung auf jedem Gerät und die Verknüpfung mit Apple, Google oder Facebook';

  @override
  String get removedCards => 'Gespeicherte Zahlungskarten';

  @override
  String get removedOther =>
      'Ihr Warenkorb, Ihre Wunschliste, gefolgte Shops, Interessen und Likes sowie alles, was diese App auf diesem Telefon speichert';

  @override
  String get removedReviews =>
      'Ihre Bewertungen und Fragen bleiben ohne Ihren Namen bei den Produkten';

  @override
  String get keptHeading => 'Aufbewahrt, weil das Gesetz es verlangt';

  @override
  String get keptBody =>
      'Daten zu Bestellungen, Sendungen und Zahlungen, einschließlich der Lieferangaben, werden so lange aufbewahrt, wie es das Steuer- und Rechnungslegungsrecht verlangt.';

  @override
  String get checkFailed =>
      'Ihr Konto konnte nicht geprüft werden. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.';

  @override
  String get retry => 'Erneut versuchen';

  @override
  String get blockedOrders =>
      'Sie haben eine Bestellung unterwegs. Sie können das Konto löschen, sobald sie zugestellt oder storniert ist.';

  @override
  String get blockedReturns =>
      'Sie haben eine offene Rückgabe. Sie können das Konto löschen, sobald sie abgeschlossen ist.';

  @override
  String refundBalance(String amount) {
    return 'Sie haben noch ein Erstattungsguthaben von $amount. Es verfällt, wenn das Konto gelöscht wird.';
  }

  @override
  String get refundForfeit => 'Ich verzichte auf mein Erstattungsguthaben';

  @override
  String get understand =>
      'Mir ist bewusst, dass mein Konto endgültig gelöscht wird';

  @override
  String get password => 'Passwort';

  @override
  String get passwordHelp =>
      'Geben Sie Ihr Passwort ein, um Ihre Identität zu bestätigen.';

  @override
  String get reauthHelp =>
      'Melden Sie sich zur Bestätigung erneut mit demselben Konto an.';

  @override
  String get deleteWithPassword => 'Mein Konto löschen';

  @override
  String get deleteWithApple => 'Mit Apple bestätigen und löschen';

  @override
  String get deleteWithGoogle => 'Mit Google bestätigen und löschen';

  @override
  String get googleWaiting =>
      'Schließen Sie den Vorgang im Browser ab. Das Konto wird gelöscht, sobald Sie zurückkehren.';

  @override
  String get done => 'Ihr Konto wurde gelöscht.';

  @override
  String get sessionEnded =>
      'Sie wurden abgemeldet. Falls Ihr Konto noch besteht, melden Sie sich an und versuchen Sie es erneut.';

  @override
  String get wrongPassword => 'Dieses Passwort ist nicht richtig.';

  @override
  String get confirmAgain =>
      'Bestätigen Sie erneut Ihre Identität und löschen Sie dann das Konto.';

  @override
  String get otherAccount =>
      'Diese Anmeldung gehört zu einem anderen Konto. Verwenden Sie das Konto, mit dem Sie angemeldet sind.';

  @override
  String get notAllowed =>
      'Dieses Konto kann nicht in der App gelöscht werden. Bitte wenden Sie sich an den Support.';

  @override
  String get failed =>
      'Kinan ist nicht erreichbar. Ihr Konto wurde möglicherweise nicht gelöscht. Versuchen Sie es erneut.';

  @override
  String get continueWithFacebook => 'Weiter mit Facebook';

  @override
  String get continueWithWhatsApp => 'Weiter mit WhatsApp';

  @override
  String get whatsAppTitle => 'Mit WhatsApp anmelden';

  @override
  String get mobileNumber => 'Mobilnummer';

  @override
  String get whatsAppHelp =>
      'Mit Ländervorwahl. Wir senden Ihnen einen 6-stelligen Code über WhatsApp.';

  @override
  String get sendCode => 'Code senden';

  @override
  String codeSentTo(String phone) {
    return 'Wir haben einen Code an $phone gesendet';
  }

  @override
  String get sixDigitCode => '6-stelliger Code';

  @override
  String get nameForNew => 'Ihr Name (neue Kunden)';

  @override
  String get signInWithCode => 'Anmelden';

  @override
  String get confirmCode => 'Bestätigen';

  @override
  String get newCode => 'Neuen Code senden';

  @override
  String get browserWaiting =>
      'Schließen Sie die Anmeldung im Browser ab und kehren Sie dann hierher zurück.';

  @override
  String get report => 'Melden';

  @override
  String get reportTitle => 'Dies melden';

  @override
  String get reportHint =>
      'Sagen Sie uns, was nicht stimmt. Unser Team prüft jede Meldung. Ihr Name wird niemandem gezeigt.';

  @override
  String get reportOffensive => 'Beleidigend oder hasserfüllt';

  @override
  String get reportSexual => 'Sexueller Inhalt';

  @override
  String get reportIllegal => 'Illegal oder gefährlich';

  @override
  String get reportMisleading => 'Falsch oder irreführend';

  @override
  String get reportSpam => 'Spam';

  @override
  String get reportOther => 'Etwas anderes';

  @override
  String get reportNote => 'Details hinzufügen (optional)';

  @override
  String get reportSend => 'Meldung senden';

  @override
  String get reportSent => 'Vielen Dank. Unser Team wird es prüfen.';

  @override
  String get reportFailed =>
      'Die Meldung konnte nicht gesendet werden. Versuchen Sie es erneut oder schreiben Sie uns über kinan.shop/contact.';
}
