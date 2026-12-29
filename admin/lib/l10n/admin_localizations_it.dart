// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'admin_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Italian (`it`).
class AdminLocalizationsIt extends AdminLocalizations {
  AdminLocalizationsIt([String locale = 'it']) : super(locale);

  @override
  String get appTitle => 'KINAN Admin';

  @override
  String get configError => 'Questa versione non è configurata correttamente. Installa l’app ufficiale KINAN Admin.';

  @override
  String get staffSignIn => 'Accesso del team';

  @override
  String get staffOnly => 'Per il proprietario di KINAN e il team. Il proprietario accede con Google; i dipendenti con l’e-mail e la password ricevute dal proprietario.';

  @override
  String get continueWithGoogle => 'Continua con Google';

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
  String get notStaff => 'Questo account non ha accesso a KINAN Admin. Usa l’account che il proprietario ha creato per te.';

  @override
  String get tabHome => 'Home';

  @override
  String get tabStaff => 'Personale';

  @override
  String get tabSettings => 'Impostazioni';

  @override
  String get roleOwner => 'Proprietario';

  @override
  String get roleLimited => 'Accesso limitato';

  @override
  String get roleStaff => 'Team';

  @override
  String get revenue30d => 'Ricavi · ultimi 30 giorni';

  @override
  String changeVsPrevious(String change) {
    return '$change rispetto ai 30 giorni precedenti';
  }

  @override
  String get activeOrders => 'Ordini attivi';

  @override
  String get orders30d => 'Ordini · 30 giorni';

  @override
  String get pendingProducts => 'Prodotti da verificare';

  @override
  String get activeSellers => 'Venditori attivi';

  @override
  String get dailyRevenue => 'Ricavi giornalieri · 14 giorni';

  @override
  String dailyRevenueSummary(String total, int days) {
    return 'Grafico dei ricavi giornalieri: $total in $days giorni';
  }

  @override
  String get needsAttention => 'Richiede attenzione';

  @override
  String get nothingNeedsAttention => 'Al momento nulla richiede attenzione.';

  @override
  String get limitedNote => 'Vengono mostrate solo le sezioni che puoi usare.';

  @override
  String get mySections => 'Le mie sezioni';

  @override
  String get noSectionsYet => 'Ancora nessuna sezione';

  @override
  String get askOwner => 'Chiedi al proprietario l’accesso alle sezioni che ti servono per lavorare.';

  @override
  String get money => 'Denaro';

  @override
  String get noAccess => 'Nessun accesso';

  @override
  String get view => 'Visualizza';

  @override
  String get manage => 'Gestisci';

  @override
  String get searchStaff => 'Cerca per nome o e-mail';

  @override
  String get noEmployees => 'Ancora nessun dipendente';

  @override
  String get noEmployeesBody => 'Aggiungi i dipendenti in Admin sul sito (Personale e attività); compariranno qui.';

  @override
  String get online => 'Online';

  @override
  String get offline => 'Offline';

  @override
  String get suspended => 'Sospeso';

  @override
  String get moneyGrantTitle => 'Dare accesso a una sezione Denaro?';

  @override
  String moneyGrantBody(String section) {
    return '“$section” muove o mostra denaro. Dai l’accesso solo a una persona di fiducia.';
  }

  @override
  String get cancel => 'Annulla';

  @override
  String get grant => 'Dai accesso';

  @override
  String get saved => 'Salvato';

  @override
  String get accountActive => 'Account attivo';

  @override
  String get activeBody => 'Può accedere e usare le sezioni qui sotto.';

  @override
  String get suspendedBody => 'Sospeso: disconnesso ovunque, non può accedere.';

  @override
  String get sectionAccess => 'Accesso alle sezioni';

  @override
  String get sectionAccessBody => 'Nessun accesso è dato per impostazione predefinita. Visualizza permette di leggere una sezione; Gestisci anche di agire.';

  @override
  String get fixedRoleBody => 'Questo membro del team ha un ruolo fisso precedente agli accessi per sezione; modificalo sul sito.';

  @override
  String get saveChanges => 'Salva le modifiche';

  @override
  String get activityLog => 'Registro attività';

  @override
  String get noActivity => 'Ancora nessuna attività.';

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
  String signedInAs(String email) {
    return 'Accesso eseguito come $email';
  }

  @override
  String get signOut => 'Esci';

  @override
  String get legal => 'Note legali';

  @override
  String get privacy => 'Privacy';

  @override
  String get secOverview => 'Panoramica';

  @override
  String get secNotifications => 'Notifiche';

  @override
  String get secTasks => 'Attività';

  @override
  String get secExceptions => 'Anomalie';

  @override
  String get secOrders => 'Ordini';

  @override
  String get secProcurement => 'Acquisto degli ordini dai fornitori';

  @override
  String get secCancellations => 'Annullare e rimborsare ordini';

  @override
  String get secReturns => 'Resi';

  @override
  String get secRequests => 'Richieste di articoli';

  @override
  String get secReviews => 'Recensioni';

  @override
  String get secListings => 'Verifica dei prodotti';

  @override
  String get secSellers => 'Venditori e verifiche d’identità';

  @override
  String get secUsers => 'Elenco utenti';

  @override
  String get secWallets => 'Portafogli dei clienti';

  @override
  String get secPayouts => 'Prelievi dei venditori';

  @override
  String get secReports => 'Report e libro mastro';

  @override
  String get secCoupons => 'Codici sconto';

  @override
  String get secDeals => 'Offerte e campagne';

  @override
  String get secDeliveryAudit => 'Verifica delle consegne';

  @override
  String get secActivity => 'Registro attività di clienti e venditori';

  @override
  String get tabOrders => 'Ordini';

  @override
  String get tabInbox => 'Posta in arrivo';

  @override
  String get tabMore => 'Altro';

  @override
  String get filterAll => 'Tutti';

  @override
  String get statusPaid => 'Pagato';

  @override
  String get statusProcuring => 'In acquisto';

  @override
  String get statusAttention => 'Richiede attenzione';

  @override
  String get statusShipped => 'Spedito';

  @override
  String get statusDelivered => 'Consegnato';

  @override
  String get statusCancelled => 'Annullato';

  @override
  String get noOrders => 'Nessun ordine qui';

  @override
  String get noOrdersBody => 'Gli ordini con questo stato compariranno qui.';

  @override
  String itemsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count articoli', one: '1 articolo');
    return '$_temp0';
  }

  @override
  String get testPayment => 'Pagamento di prova';

  @override
  String get orderItems => 'Articoli';

  @override
  String get subtotal => 'Subtotale';

  @override
  String get shipping => 'Spedizione';

  @override
  String get total => 'Totale';

  @override
  String get deliverTo => 'Consegna a';

  @override
  String get subOrders => 'Per negozio';

  @override
  String get history => 'Cronologia';

  @override
  String get websiteOnlyNote => 'Annullamenti, rimborsi, acquisti dai fornitori e pagamenti ai venditori restano sul sito finché il proprietario non li approva nell’app.';

  @override
  String get openOnWebsite => 'Apri sul sito';

  @override
  String get notificationsTitle => 'Notifiche';

  @override
  String get exceptionsTitle => 'Anomalie';

  @override
  String get tasksTitle => 'Attività';

  @override
  String unreadCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count non lette', one: '1 non letta', zero: 'Tutto letto');
    return '$_temp0';
  }

  @override
  String get markAllRead => 'Segna tutto come letto';

  @override
  String get noNotifications => 'Nessuna notifica';

  @override
  String get critical => 'Critico';

  @override
  String get warning => 'Avviso';

  @override
  String get noExceptions => 'Nulla è bloccato';

  @override
  String get noExceptionsBody => 'Acquisti non riusciti, ordini bloccati e problemi di magazzino compaiono qui.';

  @override
  String exceptionsSummary(int total, int urgent) {
    return '$total aperti · $urgent urgenti';
  }

  @override
  String get urgent => 'Urgente';

  @override
  String assignedTo(String name) {
    return 'Assegnato a $name';
  }

  @override
  String get taskPending => 'Da fare';

  @override
  String get taskInProgress => 'In corso';

  @override
  String get taskBlocked => 'Bloccato';

  @override
  String get taskCompleted => 'Fatto';

  @override
  String get priorityHigh => 'Alta';

  @override
  String get priorityMedium => 'Media';

  @override
  String get priorityLow => 'Bassa';

  @override
  String get overdue => 'In ritardo';

  @override
  String get newTask => 'Nuova attività';

  @override
  String get taskTitle => 'Cosa c’è da fare';

  @override
  String get create => 'Crea';

  @override
  String get taskStart => 'Inizia';

  @override
  String get taskDone => 'Segna come fatto';

  @override
  String get noTasks => 'Nessuna attività aperta';

  @override
  String get noTasksBody => 'Le attività che aggiungi e quelle create dalle anomalie compaiono qui.';

  @override
  String get approvalsTitle => 'Approvazioni';

  @override
  String waitingReview(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count prodotti in attesa di verifica', one: '1 prodotto in attesa di verifica');
    return '$_temp0';
  }

  @override
  String get noApprovals => 'Nulla da approvare';

  @override
  String get noApprovalsBody => 'I prodotti inviati dai venditori per la verifica compaiono qui.';

  @override
  String variantsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count varianti', one: '1 variante');
    return '$_temp0';
  }

  @override
  String marginPct(String pct) {
    return 'Margine minimo $pct';
  }

  @override
  String get approve => 'Approva';

  @override
  String get reject => 'Rifiuta';

  @override
  String get approveTitle => 'Pubblicare questo prodotto?';

  @override
  String approveBody(String title) {
    return '“$title” sarà visibile ai clienti nel negozio.';
  }

  @override
  String get approved => 'Approvato e pubblicato';

  @override
  String get rejectTitle => 'Rifiuta questo prodotto';

  @override
  String get rejectReason => 'Motivo';

  @override
  String get rejectReasonHelp => 'Il venditore legge questo testo per correggere il prodotto.';

  @override
  String get rejected => 'Rifiutato; il motivo è stato comunicato al venditore';

  @override
  String get returnsTitle => 'Resi';

  @override
  String get noReturns => 'Nessun reso';

  @override
  String get returnRequested => 'In attesa di una decisione';

  @override
  String get returnApproved => 'Approvato';

  @override
  String get returnRejected => 'Rifiutato';

  @override
  String get returnRefunding => 'Rimborso in corso';

  @override
  String get returnRefunded => 'Rimborsato';

  @override
  String get requestsTitle => 'Richieste di articoli';

  @override
  String get noRequests => 'Nessuna richiesta di articoli';

  @override
  String get untitledRequest => 'Richiesta di prodotto';

  @override
  String get requestNew => 'Nuovo';

  @override
  String get requestQuoted => 'Prezzo inviato';

  @override
  String get requestListed => 'Nel negozio';

  @override
  String get requestDeclined => 'Rifiutato';

  @override
  String get requestAccepted => 'Accettato';

  @override
  String ourReply(String reply) {
    return 'La nostra risposta: $reply';
  }

  @override
  String qtyCount(int count) {
    return 'Qtà $count';
  }

  @override
  String get answer => 'Rispondi';

  @override
  String get replyToCustomer => 'Rispondi al cliente';

  @override
  String get replyHelp => 'I preventivi si fanno sul sito.';

  @override
  String get declineRequest => 'Rifiuta questa richiesta';

  @override
  String get send => 'Invia';

  @override
  String get moneyTitle => 'Denaro';

  @override
  String get ledgerTitle => 'Libro mastro';

  @override
  String get ledgerBalanced => 'In pareggio';

  @override
  String get ledgerUnbalanced => 'Non in pareggio';

  @override
  String get debits => 'Dare';

  @override
  String get credits => 'Avere';

  @override
  String get postings => 'Registrazioni';

  @override
  String pendingPurchaseApprovals(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count acquisti dai fornitori attendono il proprietario', one: '1 acquisto dal fornitore attende il proprietario');
    return '$_temp0';
  }

  @override
  String get withdrawalsTitle => 'Prelievi dei venditori';

  @override
  String get noWithdrawalsWaiting => 'Nessun prelievo in attesa';

  @override
  String withdrawalsWaiting(int count, String amount) {
    return '$count in attesa · $amount';
  }

  @override
  String netAfterFee(String amount) {
    return 'Netto $amount';
  }

  @override
  String get payoutRequested => 'In attesa';

  @override
  String get payoutPaid => 'Pagato';

  @override
  String get payoutRejected => 'Rifiutato';
}
