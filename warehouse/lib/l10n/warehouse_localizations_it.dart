// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'warehouse_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Italian (`it`).
class WarehouseLocalizationsIt extends WarehouseLocalizations {
  WarehouseLocalizationsIt([String locale = 'it']) : super(locale);

  @override
  String get appTitle => 'Kinan Warehouse';

  @override
  String get brandName => 'Magazzino';

  @override
  String get configError => 'Questa copia di Kinan Warehouse è stata creata per un altro server. Installa l’app ufficiale.';

  @override
  String get footer => '© 2026 KINAN COMMERCE LTD. Tutti i diritti riservati. Società n. 17613327.';

  @override
  String get signInTitle => 'Accedi al magazzino';

  @override
  String get signInHint => 'Per il personale di magazzino e l’amministratore Kinan.';

  @override
  String get continueWithGoogle => 'Continua con Google';

  @override
  String get googleOwner => 'L’accesso con Google è per il proprietario. Il personale usa e-mail e password.';

  @override
  String get googleWaiting => 'Completa l’accesso con Google nel browser, poi torna qui.';

  @override
  String get orEmail => 'o con l’e-mail';

  @override
  String get email => 'E-mail';

  @override
  String get password => 'Password';

  @override
  String get signIn => 'Accedi';

  @override
  String get forgotPassword => 'Password dimenticata?';

  @override
  String get noWarehouseAccess => 'Questo account non ha accesso al magazzino';

  @override
  String get account => 'Account';

  @override
  String get signOut => 'Esci';

  @override
  String get settings => 'Impostazioni';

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
  String get operations => 'Operazioni di magazzino';

  @override
  String get refresh => 'Aggiorna magazzino';

  @override
  String get loadingData => 'Caricamento dei dati di magazzino…';

  @override
  String lastUpdated(String time) {
    return 'Ultimo aggiornamento · $time';
  }

  @override
  String get refreshFailed => 'Impossibile aggiornare i dati di magazzino. Riprova.';

  @override
  String get expectedParcels => 'Pacchi attesi';

  @override
  String get inStock => 'Disponibile';

  @override
  String get readyOrders => 'Ordini pronti per la spedizione';

  @override
  String get qcFailed => 'Controllo qualità non superato';

  @override
  String get unmatched => 'Non abbinato';

  @override
  String get inTransitShipments => 'Spedizioni in transito';

  @override
  String get receiveParcel => 'Ricevi pacco';

  @override
  String get trackingNumber => 'Numero di tracciamento';

  @override
  String get trackingHint => 'Scansiona o scrivi il numero di tracciamento';

  @override
  String get scanCamera => 'Scansiona con la fotocamera';

  @override
  String get kinanId => 'ID Kinan (pacco del cliente)';

  @override
  String get location => 'Posizione';

  @override
  String get weightG => 'Peso (g)';

  @override
  String get qualityCheck => 'Controllo qualità';

  @override
  String get qcPassed => 'Controllo qualità superato';

  @override
  String get receive => 'Ricevi';

  @override
  String get receiveNote =>
      'La merce si considera legalmente consegnata una volta firmata qui. Dopo l’uscita da questo magazzino non può più essere resa al venditore originale, quindi controllala prima di imballarla.';

  @override
  String get trackingRequired => 'Inserisci o scansiona il numero di tracciamento';

  @override
  String get weightInvalid => 'Il peso deve essere in grammi, tra 1 e 70000 g';

  @override
  String weightSmall(String grams) {
    return '$grams g: è corretto? I pesi sono in grammi.';
  }

  @override
  String get yes => 'Sì';

  @override
  String get cancel => 'Annulla';

  @override
  String get close => 'Chiudi';

  @override
  String get ok => 'OK';

  @override
  String get alreadyReceived => 'Già ricevuto';

  @override
  String get updateParcel => 'Aggiorna posizione / peso / controllo';

  @override
  String get keepFirst => 'Mantieni la prima scansione';

  @override
  String get customerParcel => 'Pacco del cliente ricevuto';

  @override
  String get unknownParcel => 'Pacco sconosciuto, registrato per l’abbinamento manuale';

  @override
  String get recordedQcFail => 'Registrato con controllo qualità non superato';

  @override
  String get updated => 'Aggiornato';

  @override
  String get received => 'Ricevuto';

  @override
  String get customer => 'Cliente';

  @override
  String orderParcels(String ref, num n, num m) {
    return 'Ordine $ref · $n/$m pacchi qui';
  }

  @override
  String get noOrderLinked => 'Nessun ordine collegato';

  @override
  String locationIs(String place) {
    return 'posizione $place';
  }

  @override
  String get next => 'Avanti';

  @override
  String nextStoreMore(String count) {
    return 'Da conservare: mancano ancora $count pacchi per questo ordine';
  }

  @override
  String get queues => 'Code di magazzino';

  @override
  String get expected => 'Atteso';

  @override
  String get orders => 'Ordini';

  @override
  String get shipments => 'Spedizioni';

  @override
  String get searchQueue => 'Cerca in questa coda';

  @override
  String get status => 'Stato';

  @override
  String get allStatuses => 'Tutti gli stati';

  @override
  String get clearFilters => 'Cancella filtri';

  @override
  String get noMatches => 'Nessun elemento corrisponde ai filtri';

  @override
  String get noExpected => 'Nessun pacco atteso';

  @override
  String get emptyWarehouse => 'Il magazzino è vuoto';

  @override
  String get noOrders => 'Nessun ordine';

  @override
  String get noShipments => 'Nessuna spedizione';

  @override
  String get readyToShip => 'Pronto per la spedizione';

  @override
  String get awaitingParcels => 'In attesa dei pacchi';

  @override
  String get needsAttention => 'Richiede attenzione';

  @override
  String get storedWait => 'Conservato, attendi il cliente';

  @override
  String get inTransit => 'In transito';

  @override
  String get delivered => 'Consegnato';

  @override
  String get carrier => 'Corriere';

  @override
  String get shop => 'Negozio';

  @override
  String get order => 'Ordine';

  @override
  String get product => 'Prodotto';

  @override
  String get receivedAt => 'Ricevuto il';

  @override
  String get recipient => 'Destinatario';

  @override
  String get destination => 'Destinazione';

  @override
  String get items => 'Articoli';

  @override
  String get parcels => 'Pacchi';

  @override
  String get shippedAt => 'Spedito il';

  @override
  String get orderId => 'ID ordine';

  @override
  String get link => 'Collega';

  @override
  String stepIn(num n, num m) {
    return '$n/$m arrivati';
  }

  @override
  String get stepPhotos => 'Foto';

  @override
  String get stepChecked => 'Controllato';

  @override
  String get stepPack => 'Imballa e spedisci';

  @override
  String get extraProtection => 'Protezione extra';

  @override
  String get removeBoxes => 'Rimuovi le scatole';

  @override
  String get photoRequested => 'Controllo fotografico richiesto';

  @override
  String get awaitingApproval => 'In attesa di approvazione dell’acquirente';

  @override
  String get buyerApproved => 'L’acquirente ha approvato le foto';

  @override
  String get buyerProblem => 'L’acquirente ha segnalato un problema';

  @override
  String get resolved => 'Risolto';

  @override
  String moreReady(String count) {
    return '+$count altri pronti per questo cliente';
  }

  @override
  String get ship => 'Spedisci…';

  @override
  String get addPhotos => 'Aggiungi foto di controllo';

  @override
  String get replacePhotos => 'Sostituisci foto di controllo';

  @override
  String get inspectionPhotos => 'Foto di controllo';

  @override
  String get takePhoto => 'Scatta una foto';

  @override
  String get choosePhotos => 'Scegli foto';

  @override
  String get sendPhotos => 'Invia foto all’acquirente';

  @override
  String get remove => 'Rimuovi';

  @override
  String get maxPhotos => 'Fino a 8 foto per ordine';

  @override
  String get photoTooLarge => 'Una foto è troppo grande';

  @override
  String get photoUnreadable => 'Impossibile leggere la foto';

  @override
  String get photosSent => 'Foto inviate all’acquirente';

  @override
  String shipOrder(String ref) {
    return 'Spedisci l’ordine $ref';
  }

  @override
  String itemsCount(String count) {
    return '$count articoli';
  }

  @override
  String get sameBox => 'Stesso cliente e indirizzo: nella stessa scatola?';

  @override
  String get oneBox => 'Una sola scatola costa meno: il cliente riceve automaticamente il risparmio sulla spedizione.';

  @override
  String get boxCm => 'Scatola L×P×A (cm)';

  @override
  String get length => 'Lunghezza';

  @override
  String get width => 'Larghezza';

  @override
  String get height => 'Altezza';

  @override
  String get getPrices => 'Ottieni i prezzi dei corrieri';

  @override
  String get askingCouriers => 'Richiesta ai corrieri…';

  @override
  String get orByHand => 'Oppure spedisci manualmente';

  @override
  String get courierDetails => 'Dettagli del corriere';

  @override
  String get courier => 'Corriere';

  @override
  String get courierCost => 'Costo del corriere (quanto hai pagato)';

  @override
  String get costHint => 'per i report sui profitti';

  @override
  String get shipByHand => 'Spedisci manualmente';

  @override
  String get weightFirst => 'Inserisci prima il peso';

  @override
  String get noPrices => 'Nessun prezzo ricevuto.';

  @override
  String arrives(String date) {
    return 'Arriva il $date';
  }

  @override
  String via(String name) {
    return 'tramite $name';
  }

  @override
  String get priceOnly => 'Solo prezzo';

  @override
  String get buyLabel => 'Acquista etichetta';

  @override
  String get booking => 'Prenotazione…';

  @override
  String confirmLabel(String service, String price) {
    return 'Prenotare $service per $price? Il corriere addebiterà il tuo conto.';
  }

  @override
  String get labelUnsure =>
      'Il corriere non ha risposto in tempo. L’etichetta potrebbe essere già prenotata: controlla l’elenco Spedizioni prima di riprovare.';

  @override
  String get shippedDone => 'Spedito ✓';

  @override
  String get printLabel => 'Stampa etichetta';

  @override
  String get noLabel => 'Il corriere non ha restituito un’etichetta: stampala dal suo sito.';

  @override
  String get label => 'Etichetta';

  @override
  String cost(String amount) {
    return 'costo $amount';
  }

  @override
  String get other => 'Altro';

  @override
  String get confirmDelivery => 'Conferma consegna';

  @override
  String get confirmDeliveryAsk => 'Confermare che questo ordine è stato consegnato all’acquirente?';

  @override
  String get scanBarcode => 'Scansiona codice a barre';

  @override
  String get pointCamera => 'Punta la fotocamera sul codice a barre del pacco.';

  @override
  String get cameraRefused =>
      'L’accesso alla fotocamera è stato negato. Consentilo per Kinan Warehouse nelle impostazioni del telefono o scrivi il numero.';

  @override
  String get cameraError => 'Impossibile avviare la fotocamera. Scrivi il numero o usa un lettore Bluetooth.';

  @override
  String get torch => 'Chiaro';

  @override
  String get customerStorage => 'Deposito clienti';

  @override
  String get customerServices => 'Servizi clienti';

  @override
  String get noStorage => 'Nessun pacco di clienti in deposito';

  @override
  String get noServices => 'Nessun servizio da svolgere';

  @override
  String get bookedKinanShip => 'Prenotato con Kinan Ship';

  @override
  String get toMeasure => 'Da misurare';

  @override
  String get toDo => 'Da fare';

  @override
  String get waitingCustomer => 'In attesa del cliente';

  @override
  String get customerProblem => 'Il cliente ha segnalato un problema';

  @override
  String get combineBox => 'Unisci in una sola scatola';

  @override
  String get photoInspection => 'Controllo con foto';

  @override
  String get combineAsk => 'Unire i pacchi scelti in una sola scatola? Qui non si può annullare.';

  @override
  String get combineDoneAsk => 'Tutti questi pacchi sono ora in una sola scatola? Qui non si può annullare.';

  @override
  String get chooseTwo => 'Scegli almeno 2 pacchi';

  @override
  String get boxWeight => 'Peso della scatola (g)';

  @override
  String get measure => 'Misura';

  @override
  String get saveSize => 'Salva misure';

  @override
  String get sizeInvalid => 'Ogni lato deve essere maggiore di 0 e fino a 270 cm';

  @override
  String get lengthCm => 'Lunghezza (cm)';

  @override
  String get widthCm => 'Larghezza (cm)';

  @override
  String get heightCm => 'Altezza (cm)';

  @override
  String get kinanPackaging => 'Imballaggio KINAN';

  @override
  String get kinanPackagingOptional => 'Imballaggio KINAN (facoltativo)';

  @override
  String get packagingRequired => 'Reimballa questo pacco con l’imballaggio Kinan, poi scegli la misura';

  @override
  String get choose => 'Scegli';

  @override
  String get box => 'Scatola';

  @override
  String get bag => 'Busta';

  @override
  String get otherSize => 'Altra misura';

  @override
  String get markSent => 'Segna come spedito';

  @override
  String get handed => 'Consegnato al corriere';

  @override
  String get handedAsk => 'Il corriere ha preso questo pacco con l’etichetta?';

  @override
  String get shipReady => 'Metti l’etichetta sul pacco e consegnalo al corriere';

  @override
  String get shipUnpaid => 'In attesa del pagamento del cliente';

  @override
  String get shipPaid => 'Pagato. Preparalo; l’ufficio prenota il corriere';

  @override
  String get shipChecking => 'Attendi: l’ufficio sta controllando questa prenotazione';

  @override
  String get customerNote => 'Nota del cliente';

  @override
  String get cancelAsked => 'Il cliente ha chiesto di annullare. Attendi l’ufficio';

  @override
  String photoN(String n) {
    return 'Foto $n';
  }

  @override
  String get maxPhotosSix => 'Fino a 6 foto';

  @override
  String get importDuty => 'Dazi di importazione';

  @override
  String get dutyWho => 'Chi paga dazi e tasse di importazione?';

  @override
  String get dutyHint => 'Dipende dal corriere e dal servizio. Il cliente lo vede nell’ordine.';

  @override
  String get dutyUnsure => 'Non sicuro';

  @override
  String get dutyKinan => 'Paga Kinan';

  @override
  String get dutyCustomer => 'Paga il cliente';

  @override
  String get dutyAsk => 'Il cliente leggerà «Niente da pagare alla consegna». Il corriere ha confermato che Kinan paga dazi e tasse?';

  @override
  String get ddpUnconfirmed => 'DDP richiesto, non confermato dal corriere';

  @override
  String get labelBought => 'Un’etichetta è stata acquistata, ma l’ordine non è stato segnato come spedito';

  @override
  String get labelBuying => 'Un’etichetta per questo ordine è già in creazione. Attendi un momento e aggiorna.';

  @override
  String get labelUnclear => 'L’ultimo acquisto di etichetta non ha avuto una risposta chiara';

  @override
  String get labelLook =>
      'Cerca questa spedizione sul sito del corriere. Se è prenotata, inserisci sotto il numero di tracciamento. Altrimenti tocca il pulsante.';

  @override
  String get nothingBooked => 'Nessuna prenotazione';

  @override
  String get nothingBookedAsk => 'Hai controllato sul sito del corriere che non ci sia nulla di prenotato per questo ordine?';

  @override
  String get ourWarehouses => 'I nostri magazzini';

  @override
  String get warehouse => 'Magazzino';

  @override
  String get notSet => 'Non impostato';

  @override
  String get noAddressYet => 'Indirizzo non ancora aggiunto: non inviare pacchi qui';
}
