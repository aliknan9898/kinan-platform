// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'reels_localizations.dart';

// ignore_for_file: type=lint

/// The translations for German (`de`).
class ReelsLocalizationsDe extends ReelsLocalizations {
  ReelsLocalizationsDe([String locale = 'de']) : super(locale);

  @override
  String get appTitle => 'KINAN Reels';

  @override
  String get configError => 'Diese Kopie von KINAN Reels wurde für einen anderen Server erstellt. Installieren Sie die offizielle App.';

  @override
  String get loading => 'Reels werden geladen…';

  @override
  String follow(String shop) {
    return '$shop folgen';
  }

  @override
  String followingShop(String shop) {
    return 'Sie folgen $shop';
  }

  @override
  String openShopNamed(String shop) {
    return '$shop öffnen';
  }

  @override
  String get signInToFollow => 'Melden Sie sich an, um Shops zu folgen';

  @override
  String get following => 'Gefolgt';

  @override
  String get unfollowed => 'Nicht mehr gefolgt';

  @override
  String get searchReels => 'Reels suchen';

  @override
  String get searchHint => 'Produkte, Kategorien oder Shops suchen';

  @override
  String get search => 'Suchen';

  @override
  String get categories => 'Kategorien';

  @override
  String noMatch(String query) {
    return 'Keine Reels für „$query“';
  }

  @override
  String get tryOtherWords => 'Versuchen Sie andere Wörter oder löschen Sie die Suche.';

  @override
  String get clearSearch => 'Suche löschen';

  @override
  String get settings => 'Reels-Einstellungen';

  @override
  String get signIn => 'Anmelden';

  @override
  String get createAccount => 'Konto erstellen';

  @override
  String get signOut => 'Abmelden';

  @override
  String get buy => 'Kaufen';

  @override
  String get like => 'Gefällt mir';

  @override
  String get save => 'Speichern';

  @override
  String get share => 'Teilen';

  @override
  String get notInterested => 'Kein Interesse';

  @override
  String get ddp => 'Geliefert, verzollt (DDP): Zoll und Steuern inklusive – keine Gebühren bei der Lieferung.';

  @override
  String get addToCart => 'In den Warenkorb';

  @override
  String get buyNow => 'Jetzt kaufen';

  @override
  String get quantity => 'Menge';

  @override
  String get less => 'Weniger';

  @override
  String get moreQty => 'Mehr';

  @override
  String get soldOut => 'Ausverkauft';

  @override
  String choose(String option) {
    return '$option wählen';
  }

  @override
  String get chooseOption => 'Option wählen';

  @override
  String get addedToCart => 'Zum Warenkorb hinzugefügt';

  @override
  String get viewCart => 'Warenkorb ansehen';

  @override
  String get close => 'Schließen';

  @override
  String get saved => 'Gespeichert';

  @override
  String get unsaved => 'Von der Merkliste entfernt';

  @override
  String get signInToSave => 'Melden Sie sich an, um Produkte zu merken';

  @override
  String get fewer => 'Wir zeigen Ihnen weniger solche Reels';

  @override
  String get undo => 'Rückgängig';

  @override
  String get whatLike => 'Was gefällt Ihnen?';

  @override
  String get pickThree =>
      'Wählen Sie mindestens 3, damit Ihre ersten Reels zu Ihnen passen. Sie können das jederzeit in den Reels-Einstellungen ändern.';

  @override
  String get choicesOnDevice =>
      'Ihre Auswahl bleibt auf diesem Gerät, bis Sie sich anmelden; danach wird sie in Ihrem Kinan-Konto gespeichert.';

  @override
  String get choicesOnAccount =>
      'Ihre Auswahl wird in Ihrem Kinan-Konto gespeichert. Sie können den persönlichen Feed in den Reels-Einstellungen ausschalten oder zurücksetzen.';

  @override
  String get continueLabel => 'Weiter';

  @override
  String get skip => 'Überspringen';

  @override
  String selected(String count) {
    return '$count ausgewählt';
  }

  @override
  String reelsCount(String count) {
    return '$count Reels';
  }

  @override
  String get personalFeed => 'Persönlicher Feed';

  @override
  String get personalHint => 'Reels richten sich danach, was Sie ansehen, mögen und kaufen. Aus: neueste Reels und Angebote zuerst.';

  @override
  String get interests => 'Ihre Interessen';

  @override
  String get editInterests => 'Interessen bearbeiten';

  @override
  String get resetFeed => 'Meinen Feed zurücksetzen';

  @override
  String get resetHint => 'Damit wird gelöscht, was Reels über Sie und Ihre Interessen gelernt hat.';

  @override
  String get feedReset => 'Ihr Feed wurde zurückgesetzt';

  @override
  String signedInAs(String name) {
    return 'Angemeldet als $name';
  }

  @override
  String get guest => 'Gast: Ihre Auswahl bleibt auf diesem Gerät.';

  @override
  String get oneAccount => 'Ein Kinan-Konto öffnet Kinan Shop, Reels und die anderen Kinan-Apps.';

  @override
  String get openShop => 'Shop öffnen';

  @override
  String get account => 'Konto';

  @override
  String get cart => 'Warenkorb';

  @override
  String cartCount(String count) {
    return 'Warenkorb ($count)';
  }

  @override
  String get noReels => 'Derzeit keine Reels';

  @override
  String get newProducts => 'Neue Produkte erscheinen hier, sobald sie im Shop verfügbar sind.';

  @override
  String get loadFailed => 'Reels konnten nicht geladen werden. Prüfen Sie Ihre Verbindung.';

  @override
  String get tryAgain => 'Erneut versuchen';

  @override
  String get paused => 'Reels sind pausiert';

  @override
  String get cycled => 'Sie haben alles gesehen – hier sind sie noch einmal.';

  @override
  String get pausedNow => 'Pausiert';

  @override
  String get cancel => 'Abbrechen';

  @override
  String get language => 'Sprache';

  @override
  String get theme => 'Darstellung';

  @override
  String get light => 'Hell';

  @override
  String get dark => 'Dunkel';

  @override
  String get deliverTo => 'Liefern an';

  @override
  String get notChosen => 'Nicht gewählt';

  @override
  String get legal => 'Impressum';

  @override
  String get privacy => 'Datenschutz';

  @override
  String get terms => 'AGB';

  @override
  String get deleteAccount => 'Konto löschen';

  @override
  String get signInTitle => 'Bei Kinan anmelden';

  @override
  String get signInHint => 'Dasselbe Konto wie bei Kinan Shop. Reels können Sie auch ohne Konto ansehen.';

  @override
  String get email => 'E-Mail';

  @override
  String get password => 'Passwort';

  @override
  String get forgotPassword => 'Passwort vergessen?';

  @override
  String get continueWithApple => 'Weiter mit Apple';

  @override
  String get continueWithGoogle => 'Weiter mit Google';

  @override
  String get browserWaiting => 'Schließen Sie die Anmeldung im Browser ab und kehren Sie dann hierher zurück.';

  @override
  String get acceptTerms => 'Mit der Anmeldung akzeptieren Sie die AGB und die Datenschutzerklärung von Kinan.';

  @override
  String get customerOnly => 'Dies ist ein Verkäufer- oder Mitarbeiterkonto. Melden Sie sich mit Ihrem Kundenkonto an.';

  @override
  String get footer => '© 2026 KINAN COMMERCE LTD. Alle Rechte vorbehalten. Handelsregisternr. 17613327.';
}
