// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'account_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Italian (`it`).
class AccountLocalizationsIt extends AccountLocalizations {
  AccountLocalizationsIt([String locale = 'it']) : super(locale);

  @override
  String get title => 'Elimina il tuo account';

  @override
  String get intro =>
      'Questo è il tuo account in tutte le app Kinan e su kinan.shop. L’eliminazione è definitiva e non può essere annullata.';

  @override
  String get removedHeading => 'Eliminato subito';

  @override
  String get removedProfile =>
      'Il tuo profilo: nome, indirizzo e-mail, numero di telefono e indirizzi salvati';

  @override
  String get removedSignIn =>
      'L’accesso su ogni dispositivo e il collegamento con Apple, Google o Facebook';

  @override
  String get removedCards => 'Carte di pagamento salvate';

  @override
  String get removedOther =>
      'Carrello, lista dei desideri, negozi seguiti, interessi e Mi piace, e ciò che questa app conserva su questo telefono';

  @override
  String get removedReviews =>
      'Le recensioni e le domande che hai scritto restano sui prodotti senza il tuo nome';

  @override
  String get keptHeading => 'Conservato perché richiesto dalla legge';

  @override
  String get keptBody =>
      'I dati di ordini, spedizioni e pagamenti, compresi i dettagli di consegna, sono conservati per il tempo richiesto dalle leggi fiscali e contabili.';

  @override
  String get checkFailed =>
      'Non siamo riusciti a verificare il tuo account. Controlla la connessione e riprova.';

  @override
  String get retry => 'Riprova';

  @override
  String get blockedOrders =>
      'Hai un ordine in arrivo. Potrai eliminare l’account quando sarà consegnato o annullato.';

  @override
  String get blockedReturns =>
      'Hai un reso aperto. Potrai eliminare l’account quando sarà concluso.';

  @override
  String refundBalance(String amount) {
    return 'Hai ancora un saldo rimborsi di $amount. Va perso quando l’account viene eliminato.';
  }

  @override
  String get refundForfeit => 'Rinuncio al mio saldo rimborsi';

  @override
  String get understand =>
      'Capisco che il mio account sarà eliminato definitivamente';

  @override
  String get password => 'Password';

  @override
  String get passwordHelp =>
      'Inserisci la password per confermare la tua identità.';

  @override
  String get reauthHelp =>
      'Per confermare la tua identità, accedi di nuovo allo stesso account.';

  @override
  String get deleteWithPassword => 'Elimina il mio account';

  @override
  String get deleteWithApple => 'Conferma con Apple ed elimina';

  @override
  String get deleteWithGoogle => 'Conferma con Google ed elimina';

  @override
  String get googleWaiting =>
      'Completa nel browser. L’account viene eliminato quando torni qui.';

  @override
  String get done => 'Il tuo account è stato eliminato.';

  @override
  String get sessionEnded =>
      'Sei stato disconnesso. Se il tuo account esiste ancora, accedi e riprova.';

  @override
  String get wrongPassword => 'La password non è corretta.';

  @override
  String get confirmAgain =>
      'Conferma di nuovo la tua identità, poi elimina l’account.';

  @override
  String get otherAccount =>
      'Questo accesso appartiene a un altro account. Usa l’account con cui hai effettuato l’accesso.';

  @override
  String get notAllowed =>
      'Questo account non può essere eliminato dall’app. Contatta l’assistenza.';

  @override
  String get failed =>
      'Non riusciamo a contattare Kinan. L’account potrebbe non essere stato eliminato. Riprova.';

  @override
  String get continueWithFacebook => 'Continua con Facebook';

  @override
  String get continueWithWhatsApp => 'Continua con WhatsApp';

  @override
  String get whatsAppTitle => 'Accedi con WhatsApp';

  @override
  String get mobileNumber => 'Numero di cellulare';

  @override
  String get whatsAppHelp =>
      'Con il prefisso del Paese. Ti inviamo un codice a 6 cifre su WhatsApp.';

  @override
  String get sendCode => 'Invia codice';

  @override
  String codeSentTo(String phone) {
    return 'Abbiamo inviato un codice a $phone';
  }

  @override
  String get sixDigitCode => 'Codice a 6 cifre';

  @override
  String get nameForNew => 'Il tuo nome (nuovi clienti)';

  @override
  String get signInWithCode => 'Accedi';

  @override
  String get confirmCode => 'Conferma';

  @override
  String get newCode => 'Invia un nuovo codice';

  @override
  String get browserWaiting => 'Completa l’accesso nel browser, poi torna qui.';

  @override
  String get report => 'Segnala';

  @override
  String get reportTitle => 'Segnala questo contenuto';

  @override
  String get reportHint =>
      'Dicci cosa non va. Il nostro team controlla ogni segnalazione. Il tuo nome non viene mostrato a nessuno.';

  @override
  String get reportOffensive => 'Offensivo o che incita all’odio';

  @override
  String get reportSexual => 'Contenuto sessuale';

  @override
  String get reportIllegal => 'Illegale o pericoloso';

  @override
  String get reportMisleading => 'Falso o fuorviante';

  @override
  String get reportSpam => 'Spam';

  @override
  String get reportOther => 'Altro';

  @override
  String get reportNote => 'Aggiungi dettagli (facoltativo)';

  @override
  String get reportSend => 'Invia segnalazione';

  @override
  String get reportSent => 'Grazie. Il nostro team controllerà.';

  @override
  String get reportFailed =>
      'Impossibile inviare la segnalazione. Riprova o scrivici da kinan.shop/contact.';
}
