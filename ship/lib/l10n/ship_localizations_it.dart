// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'ship_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Italian (`it`).
class ShipLocalizationsIt extends ShipLocalizations {
  ShipLocalizationsIt([String locale = 'it']) : super(locale);

  @override
  String get appTitle => 'Kinan Ship';

  @override
  String get brandShip => 'Ship';

  @override
  String get configError => 'Questa copia di Kinan Ship è stata creata per un altro server. Installa l’app ufficiale.';

  @override
  String get demoNotice => 'Anteprima: corrieri e prezzi sono esempi, non offerte reali.';

  @override
  String get sendParcel => 'Invia un pacco';

  @override
  String get from => 'Da';

  @override
  String get to => 'A';

  @override
  String get country => 'Paese';

  @override
  String get city => 'Città o località';

  @override
  String get postcodeOptional => 'CAP (facoltativo)';

  @override
  String get swap => 'Scambia i due luoghi';

  @override
  String get addParcel => 'Aggiungi un altro pacco';

  @override
  String get removeParcel => 'Rimuovi questo pacco';

  @override
  String parcelN(num n) {
    return 'Pacco $n';
  }

  @override
  String get weightKg => 'Peso (kg)';

  @override
  String get lengthCm => 'Lunghezza (cm)';

  @override
  String get widthCm => 'Larghezza (cm)';

  @override
  String get heightCm => 'Altezza (cm)';

  @override
  String get whatInside => 'Contenuto';

  @override
  String get goodsDescription => 'Descrizione della merce';

  @override
  String get goodsValue => 'Valore della merce (€)';

  @override
  String get goodsItems => 'Tipi di merce';

  @override
  String get customsNote =>
      'Necessario per la dogana. Kinan paga dazi e tasse di importazione: il destinatario non paga nulla alla consegna.';

  @override
  String get compare => 'Confronta i prezzi';

  @override
  String get comparing => 'Confronto dei prezzi…';

  @override
  String get offersTitle => 'Offerte di consegna';

  @override
  String get fillIn => 'Compila la spedizione per vedere prezzi e tempi di consegna.';

  @override
  String get noOffers =>
      'Nessun corriere offre la consegna porta a porta con dazi pagati per questa spedizione. Prova pacchi più piccoli o leggeri.';

  @override
  String offersCount(num count, String kg) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count offerte', one: '1 offerta');
    return '$_temp0 · peso tassabile $kg kg';
  }

  @override
  String get lowestPrice => 'Prezzo più basso';

  @override
  String get fastest => 'Consegna più rapida';

  @override
  String get termsAll => 'Ogni offerta ha le proprie condizioni di spedizione: indicano chi paga dazi e tasse di importazione.';

  @override
  String get included => 'Incluso';

  @override
  String get notIncluded => 'Non incluso';

  @override
  String get notConfirmed => 'Non confermato';

  @override
  String get dropOff => 'Consegni tu il pacco all’ufficio postale';

  @override
  String get collectionNotConfirmed => 'Il ritiro presso il mittente non è confermato';

  @override
  String get cannotBookYet => 'Non ancora prenotabile';

  @override
  String get bookOnWebsite => 'Prenota questa offerta sul sito';

  @override
  String get bestValue => 'Miglior rapporto qualità-prezzo';

  @override
  String get acceptDuties =>
      'Capisco che dazi e tasse di importazione non sono inclusi: il destinatario potrebbe doverli pagare alla consegna, insieme a una spesa doganale.';

  @override
  String get acceptExw => 'Capisco di dover organizzare e pagare i servizi non inclusi.';

  @override
  String get dutiesEstimated => 'Dazi e tasse sono stimati per merci ordinarie; Kinan copre l’eventuale differenza.';

  @override
  String get shipping => 'Spedizione';

  @override
  String get dutiesTaxes => 'Dazi e tasse';

  @override
  String get total => 'Totale';

  @override
  String get doorToDoor => 'Porta a porta: ritirato dal mittente, consegnato al destinatario';

  @override
  String workingDays(num min) {
    String _temp0 = intl.Intl.pluralLogic(min, locale: localeName, other: '$min giorni lavorativi', one: '1 giorno lavorativo');
    return '$_temp0';
  }

  @override
  String workingDaysRange(num min, num max) {
    return '$min–$max giorni lavorativi';
  }

  @override
  String get chooseOffer => 'Scegli questa offerta';

  @override
  String get chosen => 'Scelta';

  @override
  String get bookTitle => 'Prenota questa offerta';

  @override
  String get sender => 'Mittente';

  @override
  String get receiver => 'Destinatario';

  @override
  String get fullName => 'Nome completo';

  @override
  String get phone => 'Telefono con prefisso del Paese';

  @override
  String get email => 'E-mail';

  @override
  String get emailOptional => 'E-mail (facoltativa)';

  @override
  String get street => 'Via e numero civico';

  @override
  String get flat => 'Interno, piano (facoltativo)';

  @override
  String get postcode => 'CAP';

  @override
  String get noProhibited =>
      'Il pacco non contiene merci vietate o pericolose (batterie sfuse, liquidi infiammabili, armi, contanti, medicinali senza ricetta).';

  @override
  String get acceptTerms => 'Accetto i termini e l’informativa sulla privacy.';

  @override
  String get readTerms => 'Termini';

  @override
  String get readPrivacy => 'Informativa sulla privacy';

  @override
  String get bookAndPay => 'Prenota e paga';

  @override
  String get yourBooking => 'La tua prenotazione';

  @override
  String get sendAnother => 'Invia un altro pacco';

  @override
  String get stepPayment => 'Pagamento';

  @override
  String get stepPaid => 'Pagato';

  @override
  String get stepBooked => 'Corriere prenotato';

  @override
  String get stepDelivered => 'Consegnato';

  @override
  String get reference => 'Riferimento';

  @override
  String get termsShort => 'Confronta corrieri, prezzi e condizioni di spedizione.';

  @override
  String get followParcel => 'Segui il pacco';

  @override
  String get printLabel => 'Stampa l’etichetta';

  @override
  String get labelHint => 'Attacca l’etichetta al pacco prima dell’arrivo del corriere.';

  @override
  String get collection => 'Il corriere ritirerà il pacco al tuo indirizzo. Numero di ritiro:';

  @override
  String get invoice => 'Scarica la fattura (PDF)';

  @override
  String get bookingCarrier => 'Stiamo prenotando il corriere. Riceverai l’etichetta e il giorno del ritiro via e-mail.';

  @override
  String get payNow => 'Paga ora';

  @override
  String get payNowHint => 'Il pagamento apre la pagina sicura di Stripe nel browser. Torna qui e aggiorna dopo aver pagato.';

  @override
  String get demoPay => 'Paga (prova, senza denaro)';

  @override
  String get demoPayHint => 'I pagamenti con carta non sono attivi qui, quindi si usa questo pagamento di prova.';

  @override
  String get refresh => 'Aggiorna';

  @override
  String get shipmentUpdates => 'Aggiornamenti della spedizione';

  @override
  String get myBookings => 'Le mie prenotazioni';

  @override
  String get noBookings => 'Le prenotazioni fatte in questa app compaiono qui.';

  @override
  String get forgetBooking => 'Rimuovi da questo telefono';

  @override
  String get openingSoon => 'Prossima apertura';

  @override
  String get soonTitle => 'Invia un pacco con il corriere che fa per te';

  @override
  String get soonBody =>
      'Kinan Ship ti permetterà di inserire una spedizione una sola volta e confrontare i corrieri per prezzo e tempi di consegna.';

  @override
  String get staffSignIn => 'Accesso del personale';

  @override
  String get staffOnly => 'Per ora Kinan Ship è aperto solo al personale Kinan.';

  @override
  String get notAllowed =>
      'Questo account non può ancora aprire Kinan Ship. L’anteprima per il personale deve essere attiva, per un account admin, acquisti, finanza, assistenza o magazzino.';

  @override
  String get signIn => 'Accedi';

  @override
  String get password => 'Password';

  @override
  String get signOut => 'Esci';

  @override
  String get account => 'Account';

  @override
  String get settings => 'Impostazioni';

  @override
  String get preferences => 'Preferenze';

  @override
  String get language => 'Lingua';

  @override
  String get theme => 'Aspetto';

  @override
  String get light => 'Chiaro';

  @override
  String get dark => 'Scuro';

  @override
  String get legal => 'Note legali';

  @override
  String get privacy => 'Privacy';

  @override
  String signedInAs(String email) {
    return 'Accesso eseguito come $email';
  }

  @override
  String get footer => '© 2026 KINAN COMMERCE LTD. Tutti i diritti riservati. Società n. 17613327.';

  @override
  String get noConnection => 'Nessuna connessione. Controlla Internet e riprova.';

  @override
  String get somethingWrong => 'Qualcosa è andato storto. Riprova.';

  @override
  String get checkShipment => 'Controlla i dettagli della spedizione';

  @override
  String get checkBooking => 'Controlla i dettagli della prenotazione';

  @override
  String get fileNotPdf => 'Impossibile aprire il file.';

  @override
  String upTo(num n) {
    return 'Fino a $n pacchi per spedizione';
  }

  @override
  String get visitShop => 'Visita il negozio';

  @override
  String get deleteAccount => 'Elimina account';

  @override
  String get deleteNote =>
      'Le prenotazioni Kinan Ship non vengono annullate: i pacchi già prenotati saranno consegnati. Questo telefono le dimentica, quindi conserva prima le e-mail di prenotazione.';

  @override
  String get continueWithApple => 'Continua con Apple';

  @override
  String get continueWithGoogle => 'Continua con Google';

  @override
  String get browserWaiting => 'Completa l’accesso nel browser, poi torna qui.';

  @override
  String get orEmail => 'Oppure con e-mail e password';

  @override
  String get stShort => 'Il mio deposito';

  @override
  String get stTitle => 'I miei pacchi nei magazzini KINAN';

  @override
  String get stEmpty => 'Ancora nessun pacco nei nostri magazzini.';

  @override
  String get stSend => 'Spedisci';

  @override
  String get stReady => 'Pronto da spedire';

  @override
  String get stBooked => 'Prenotato con Kinan Ship';

  @override
  String get stService => 'Un servizio è in corso';

  @override
  String get stMeasure => 'Il magazzino deve prima misurarlo';

  @override
  String get stRepack => 'Il magazzino lo sta reimballando';

  @override
  String get stSupport => 'Scrivi all’assistenza';

  @override
  String get stRepackAll => 'Reimballiamo ogni pacco in confezione KINAN prima della partenza.';

  @override
  String get stInspection => 'Controllo con foto';

  @override
  String get stInspectionText => 'Apriamo un pacco, lo controlliamo e ti inviamo le foto.';

  @override
  String get stCombine => 'Unisci in una scatola';

  @override
  String get stCombineText => 'Mettiamo 2 o più pacchi in una scatola: paghi la spedizione una volta.';

  @override
  String get stPerParcel => 'per pacco';

  @override
  String get stFree => 'Gratis';

  @override
  String get stContinue => 'Continua';

  @override
  String get stChooseOne => 'Scegli un pacco';

  @override
  String get stChooseMore => 'Scegli 2 o più pacchi';

  @override
  String get stNote => 'Nota per il magazzino (facoltativa)';

  @override
  String get stServices => 'I tuoi servizi';

  @override
  String get stPhoto => 'Foto del controllo';

  @override
  String get stLooksRight => 'È tutto a posto';

  @override
  String get stWrong => 'C’è un problema';

  @override
  String get stWhatWrong => 'Qual è il problema?';

  @override
  String get stSendTeam => 'Invia al nostro team';

  @override
  String get stCancelAsked => 'Hai chiesto di annullare. Il nostro team annulla e ti rimborsa.';

  @override
  String get stCancelService => 'Annulla il servizio';

  @override
  String get stCancelServiceAsk => 'Annullare questo servizio?';

  @override
  String get stKeep => 'Mantieni';

  @override
  String get stWarehouse => 'Magazzino';

  @override
  String get coTitle => 'Raccogli i miei pacchi in una scatola';

  @override
  String get coIntro =>
      'Compra da più negozi in Cina e invia tutto a un magazzino. Aspettiamo i tuoi pacchi, li mettiamo in una scatola e ti mostriamo la linea migliore.';

  @override
  String get coHere => 'Pacchi qui:';

  @override
  String get coComing => 'In arrivo:';

  @override
  String get coComplete => 'È arrivato tutto quello che aspettavi.';

  @override
  String get coWaited => 'L’attesa massima scelta è finita.';

  @override
  String get coStorage => 'Il deposito gratuito sta per finire o è finito.';

  @override
  String get coFull => 'La scatola è piena.';

  @override
  String get coFreeUntil => 'Deposito gratuito fino al:';

  @override
  String get coBest => 'Linea migliore ora:';

  @override
  String get coSave => 'In una scatola risparmi circa';

  @override
  String get coLeaves => 'Partenza:';

  @override
  String get coEstimate => 'Stima della sola spedizione. Vedi il prezzo esatto prima di pagare.';

  @override
  String get coPack => 'Mettili in una scatola';

  @override
  String get coLine => 'Scegli una linea di spedizione';

  @override
  String get coStop => 'Interrompi la raccolta';

  @override
  String get coStopAsk => 'Interrompere la raccolta? I pacchi restano in magazzino.';

  @override
  String get coDeliverTo => 'Consegna in';

  @override
  String get coHowMany => 'Quanti pacchi? (facoltativo)';

  @override
  String get coLongest => 'Attesa massima in giorni';

  @override
  String get coStart => 'Inizia la raccolta';

  @override
  String get storedParcel => 'Un pacco nel nostro magazzino';

  @override
  String get storedNote => 'Il nostro magazzino ha pesato e misurato questo pacco e lo consegna al corriere.';

  @override
  String get storedOther => 'Spedisci un altro pacco';

  @override
  String get storedSender => 'Il mittente è il nostro magazzino. Ti inviamo via e-mail fattura e numero di tracciamento.';

  @override
  String get storedHandover => 'Il nostro magazzino consegna il pacco al corriere';

  @override
  String get kinanWarehouse => 'Magazzino Kinan';

  @override
  String get noWarehouse => 'Nessuno';

  @override
  String get cancelBooking => 'Annulla la prenotazione';

  @override
  String get cancelBookingAsk => 'Annullare questa prenotazione?';

  @override
  String get cancelBookingAsked => 'Hai chiesto di annullare. Il nostro team annulla la prenotazione e ti rimborsa.';
}
