// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'reels_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Italian (`it`).
class ReelsLocalizationsIt extends ReelsLocalizations {
  ReelsLocalizationsIt([String locale = 'it']) : super(locale);

  @override
  String get appTitle => 'KINAN Reels';

  @override
  String get configError => 'Questa copia di KINAN Reels è stata creata per un altro server. Installa l’app ufficiale.';

  @override
  String get loading => 'Caricamento dei reel…';

  @override
  String follow(String shop) {
    return 'Segui $shop';
  }

  @override
  String followingShop(String shop) {
    return 'Segui già $shop';
  }

  @override
  String openShopNamed(String shop) {
    return 'Apri $shop';
  }

  @override
  String get signInToFollow => 'Accedi per seguire i negozi';

  @override
  String get following => 'Segui già';

  @override
  String get unfollowed => 'Non segui più';

  @override
  String get searchReels => 'Cerca reel';

  @override
  String get searchHint => 'Cerca prodotti, categorie o negozi';

  @override
  String get search => 'Cerca';

  @override
  String get categories => 'Categorie';

  @override
  String noMatch(String query) {
    return 'Nessun reel per “$query”';
  }

  @override
  String get tryOtherWords => 'Prova altre parole o cancella la ricerca.';

  @override
  String get clearSearch => 'Cancella ricerca';

  @override
  String get settings => 'Impostazioni di Reels';

  @override
  String get signIn => 'Accedi';

  @override
  String get createAccount => 'Crea account';

  @override
  String get signOut => 'Esci';

  @override
  String get buy => 'Acquista';

  @override
  String get like => 'Mi piace';

  @override
  String get save => 'Salva';

  @override
  String get share => 'Condividi';

  @override
  String get notInterested => 'Non mi interessa';

  @override
  String get ddp => 'Reso sdoganato (DDP): dazi e tasse inclusi, nessuna spesa alla consegna.';

  @override
  String get addToCart => 'Aggiungi al carrello';

  @override
  String get buyNow => 'Acquista ora';

  @override
  String get quantity => 'Quantità';

  @override
  String get less => 'Meno';

  @override
  String get moreQty => 'Di più';

  @override
  String get soldOut => 'Esaurito';

  @override
  String choose(String option) {
    return 'Scegli $option';
  }

  @override
  String get chooseOption => 'Scegli un’opzione';

  @override
  String get addedToCart => 'Aggiunto al carrello';

  @override
  String get viewCart => 'Vedi il carrello';

  @override
  String get close => 'Chiudi';

  @override
  String get saved => 'Salvato';

  @override
  String get unsaved => 'Rimosso dai salvati';

  @override
  String get signInToSave => 'Accedi per salvare i prodotti';

  @override
  String get fewer => 'Ti mostreremo meno reel come questo';

  @override
  String get undo => 'Annulla';

  @override
  String get whatLike => 'Cosa ti piace?';

  @override
  String get pickThree =>
      'Scegline almeno 3 perché i primi reel siano adatti a te. Puoi cambiarli quando vuoi nelle impostazioni di Reels.';

  @override
  String get choicesOnDevice =>
      'Le tue scelte restano su questo dispositivo finché non accedi; poi vengono conservate con il tuo account Kinan.';

  @override
  String get choicesOnAccount =>
      'Le tue scelte sono conservate con il tuo account Kinan. Puoi disattivare o azzerare il feed personale nelle impostazioni di Reels.';

  @override
  String get continueLabel => 'Continua';

  @override
  String get skip => 'Salta';

  @override
  String selected(String count) {
    return '$count selezionati';
  }

  @override
  String reelsCount(String count) {
    return '$count reel';
  }

  @override
  String get personalFeed => 'Feed personale';

  @override
  String get personalHint => 'I reel seguono ciò che guardi, apprezzi e acquisti. Disattivato: prima i più recenti e le offerte.';

  @override
  String get interests => 'I tuoi interessi';

  @override
  String get editInterests => 'Modifica interessi';

  @override
  String get resetFeed => 'Azzera il mio feed';

  @override
  String get resetHint => 'Cancella ciò che Reels ha imparato su di te e i tuoi interessi.';

  @override
  String get feedReset => 'Il tuo feed è stato azzerato';

  @override
  String signedInAs(String name) {
    return 'Accesso eseguito come $name';
  }

  @override
  String get guest => 'Ospite: le tue scelte restano su questo dispositivo.';

  @override
  String get oneAccount => 'Un solo account Kinan per Kinan Shop, Reels e le altre app Kinan.';

  @override
  String get openShop => 'Apri il negozio';

  @override
  String get account => 'Account';

  @override
  String get cart => 'Carrello';

  @override
  String cartCount(String count) {
    return 'Carrello ($count)';
  }

  @override
  String get noReels => 'Nessun reel al momento';

  @override
  String get newProducts => 'I nuovi prodotti compaiono qui appena sono online nel negozio.';

  @override
  String get loadFailed => 'Impossibile caricare i reel. Controlla la connessione.';

  @override
  String get tryAgain => 'Riprova';

  @override
  String get paused => 'I reel sono in pausa';

  @override
  String get cycled => 'Hai visto tutto: eccoli di nuovo.';

  @override
  String get pausedNow => 'In pausa';

  @override
  String get cancel => 'Annulla';

  @override
  String get language => 'Lingua';

  @override
  String get theme => 'Aspetto';

  @override
  String get light => 'Chiaro';

  @override
  String get dark => 'Scuro';

  @override
  String get deliverTo => 'Consegna a';

  @override
  String get notChosen => 'Non scelto';

  @override
  String get legal => 'Note legali';

  @override
  String get privacy => 'Privacy';

  @override
  String get terms => 'Termini';

  @override
  String get deleteAccount => 'Elimina account';

  @override
  String get signInTitle => 'Accedi a Kinan';

  @override
  String get signInHint => 'Lo stesso account di Kinan Shop. Puoi guardare i reel anche senza.';

  @override
  String get email => 'E-mail';

  @override
  String get password => 'Password';

  @override
  String get forgotPassword => 'Password dimenticata?';

  @override
  String get continueWithApple => 'Continua con Apple';

  @override
  String get continueWithGoogle => 'Continua con Google';

  @override
  String get browserWaiting => 'Completa l’accesso nel browser, poi torna qui.';

  @override
  String get acceptTerms => 'Accedendo accetti i Termini e l’Informativa sulla privacy di Kinan.';

  @override
  String get customerOnly => 'Questo è un account venditore o del personale. Accedi con il tuo account cliente.';

  @override
  String get footer => '© 2026 KINAN COMMERCE LTD. Tutti i diritti riservati. Società n. 17613327.';
}
