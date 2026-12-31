// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'seller_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Italian (`it`).
class SellerLocalizationsIt extends SellerLocalizations {
  SellerLocalizationsIt([String locale = 'it']) : super(locale);

  @override
  String get configError => 'Questa versione ha una configurazione non valida. Contatta l’assistenza.';

  @override
  String get parcelTitle => 'Pacco';

  @override
  String get deadlineTitle => 'Scadenza del pagamento';

  @override
  String get trackingCollectedByCarrier => 'Ritirato dal corriere';

  @override
  String get trackingDepartedFromOrigin => 'Partito dall’origine';

  @override
  String get trackingArrivedAtDestination => 'Arrivato a destinazione';

  @override
  String get trackingOutForDelivery => 'In consegna';

  @override
  String get trackingReadyForPickup => 'Pronto per il ritiro';

  @override
  String get trackingDeliveryAttemptUnsuccessful => 'Tentativo di consegna non riuscito';

  @override
  String get trackingReturningToSender => 'In restituzione al mittente';

  @override
  String get trackingShipmentUpdate => 'Aggiornamento della spedizione';

  @override
  String get shopActive => 'attivo';

  @override
  String get shopPaused => 'in pausa';

  @override
  String get shopPending => 'in attesa';

  @override
  String get shopSuspended => 'sospeso';

  @override
  String get supplierIssue => 'Kinan sta risolvendo un problema del fornitore su questo ordine: non devi fare nulla';

  @override
  String get hideSelected => 'Rimuovere gli ordini selezionati dall’elenco? Kinan conserva i dati.';

  @override
  String get pickPage => 'Seleziona pagina';

  @override
  String get bulkWarning =>
      'Rimuovere i prodotti selezionati? Gli acquirenti non li vedranno più. Gli ordini passati non cambiano. Anche le inserzioni eBay collegate potrebbero terminare.';

  @override
  String get supplierNotice => 'Collega il tuo account fornitore';

  @override
  String get supplierRenew => 'Rinnova la connessione al fornitore';

  @override
  String get ebayNotice => 'Vendi su eBay';

  @override
  String get websiteOnlyNotice => 'Gestito sul sito del Centro venditori.';

  @override
  String get historySales => 'Vendite';

  @override
  String get historyFee => 'Commissione Kinan';

  @override
  String get historyRefund => 'Rimborso';

  @override
  String get historyNet => 'Guadagni';

  @override
  String get historyEmpty => 'Ancora nessun guadagno.';

  @override
  String get appTitle => 'Kinan Seller';

  @override
  String get brandSeller => 'Venditore';

  @override
  String get navDashboard => 'Pannello';

  @override
  String get navHome => 'Home';

  @override
  String get navProducts => 'Prodotti';

  @override
  String get navAdd => 'Aggiungi';

  @override
  String get navOrders => 'Ordini';

  @override
  String get navEarnings => 'Guadagni';

  @override
  String get navAccount => 'Account';

  @override
  String get signInTitle => 'Accedi per vendere su Kinan';

  @override
  String get signInHint => 'Acquisti già su Kinan? Puoi usare la stessa e-mail o Gmail: il tuo negozio è un account separato.';

  @override
  String get email => 'E-mail';

  @override
  String get password => 'Password';

  @override
  String get signIn => 'Accedi';

  @override
  String get forgotPassword => 'Password dimenticata?';

  @override
  String get openShop => 'Apri un negozio';

  @override
  String get openShopHint => 'I nuovi negozi si aprono sul sito: Kinan verifica ogni nuovo venditore prima che possa pubblicare.';

  @override
  String get notSeller => 'Questo non è un account venditore. I clienti acquistano nel negozio Kinan.';

  @override
  String get goToStore => 'Vai al negozio Kinan';

  @override
  String get npTitle => 'Scegli la tua password';

  @override
  String get npBody =>
      'Hai effettuato l’accesso con una password temporanea. Scegline una nuova (almeno 10 caratteri) per aprire il tuo negozio.';

  @override
  String get npCurrent => 'Password temporanea';

  @override
  String get npNew => 'Nuova password';

  @override
  String get npAgain => 'Ripeti la nuova password';

  @override
  String get npMismatch => 'Le due nuove password non coincidono';

  @override
  String get npShort => 'Almeno 10 caratteri';

  @override
  String get npSave => 'Salva e continua';

  @override
  String get npSaved => 'Password salvata';

  @override
  String get termsTitle => 'Accetta i Termini per i venditori';

  @override
  String termsBody(String version) {
    return 'Per continuare a vendere su Kinan, leggi e accetta i Termini per i venditori in vigore (versione $version). Spiegano cosa puoi vendere, come funzionano ordini, commissione e pagamenti, e i tuoi diritti.';
  }

  @override
  String get termsCheck =>
      'Ho letto e accetto i Termini per i venditori e l’Informativa sulla privacy, e confermo che venderò solo prodotti legali, sicuri e autentici.';

  @override
  String get termsRead => 'Leggi i Termini per i venditori';

  @override
  String get privacyRead => 'Leggi l’Informativa sulla privacy';

  @override
  String get termsAccept => 'Accetta e continua';

  @override
  String get termsTick => 'Spunta la casella per accettare i Termini per i venditori';

  @override
  String get verifyReviewTitle => 'La tua richiesta è in esame';

  @override
  String get verifyReviewBody =>
      'Kinan verifica i tuoi dati e documenti, di solito entro 1–2 giorni lavorativi. Ti scriveremo e potrai aggiungere prodotti appena il negozio sarà approvato.';

  @override
  String get verifyTitle => 'Conferma la tua identità';

  @override
  String get verifyBody =>
      'Per la sicurezza dei clienti, ogni venditore conferma la propria identità prima di aprire un negozio. Bastano circa 3 minuti.';

  @override
  String get verifyRejected => 'Correggi la tua richiesta';

  @override
  String get verifyOnWeb => 'Verifica sul sito';

  @override
  String get checkAgain => 'Controlla di nuovo';

  @override
  String get bannerPaused => 'Il tuo negozio è in pausa';

  @override
  String get bannerPausedBody =>
      'Kinan ha disattivato per ora il tuo negozio: i tuoi prodotti sono nascosti agli acquirenti. Ordini e guadagni sono al sicuro. Contatta l’assistenza Kinan per riattivarlo.';

  @override
  String get bannerSuspended => 'Il tuo negozio è sospeso';

  @override
  String get bannerSuspendedBody => 'I tuoi prodotti sono nascosti agli acquirenti. Contatta l’assistenza Kinan per i dettagli.';

  @override
  String hello(String name) {
    return 'Ciao, $name';
  }

  @override
  String get helloSub => 'Ecco cosa richiede la tua attenzione oggi.';

  @override
  String get kpiLive => 'Prodotti online';

  @override
  String get kpiReview => 'In verifica';

  @override
  String get kpiChanges => 'Da modificare';

  @override
  String get kpiOrders => 'Ordini';

  @override
  String get kpiAvailable => 'Disponibile per il pagamento';

  @override
  String get kpiOnTheWay => 'In arrivo';

  @override
  String get attention => 'Richiede attenzione';

  @override
  String attnOpen(int count) {
    return '$count aperti';
  }

  @override
  String get attnNone => 'Al momento non c’è nulla da fare.';

  @override
  String get attnPay => 'Ordini in attesa del tuo pagamento al fornitore';

  @override
  String get attnProblems => 'Ordini con un problema di acquisto';

  @override
  String get attnRejected => 'Prodotti da modificare';

  @override
  String get attnUnavailable => 'Prodotti non disponibili presso il fornitore';

  @override
  String get attnSync => 'Prodotti il cui ultimo aggiornamento di prezzo o scorte non è riuscito';

  @override
  String get attnPreparing => 'Ordini in preparazione';

  @override
  String get attnReview => 'Prodotti in verifica';

  @override
  String attnMoney(String amount) {
    return 'Denaro disponibile per il prelievo: $amount';
  }

  @override
  String get withdraw => 'Preleva';

  @override
  String get recentOrders => 'Ordini recenti';

  @override
  String get seeAll => 'Vedi tutto';

  @override
  String get noOrdersYet => 'Ancora nessun ordine. Quando gli acquirenti ordineranno i tuoi prodotti, compariranno qui.';

  @override
  String get productsTitle => 'Prodotti';

  @override
  String get fAll => 'Tutti';

  @override
  String get fLive => 'Online';

  @override
  String get fReview => 'In verifica';

  @override
  String get fChanges => 'Da modificare';

  @override
  String get fPaused => 'In pausa';

  @override
  String get stUnavailable => 'Non disponibile dal fornitore';

  @override
  String options(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count opzioni', one: '1 opzione');
    return '$_temp0';
  }

  @override
  String kinanNote(String note) {
    return 'Nota di Kinan: $note';
  }

  @override
  String get pause => 'Metti in pausa';

  @override
  String get goLive => 'Pubblica';

  @override
  String get removeProduct => 'Rimuovi dal negozio';

  @override
  String get productLive => 'Il prodotto è online';

  @override
  String get productPaused => 'Prodotto in pausa';

  @override
  String get removeConfirm => 'Rimuovere questo prodotto dal negozio? Gli acquirenti non lo vedranno più; gli ordini passati non cambiano.';

  @override
  String get removed => 'Prodotto rimosso';

  @override
  String get cancel => 'Annulla';

  @override
  String get kinanCatalogue => 'Catalogo Kinan · spedito da Kinan';

  @override
  String get productsEmpty => 'Ancora nessun prodotto';

  @override
  String get productsEmptyFiltered => 'Nulla in questo elenco';

  @override
  String get productsReviewNote =>
      'I nuovi prodotti e le modifiche a titolo, descrizione o foto sono verificati da Kinan prima di essere visibili. Le modifiche di prezzo sono immediate.';

  @override
  String get previous => 'Precedente';

  @override
  String get next => 'Avanti';

  @override
  String pageOf(int page, int pages) {
    return 'Pagina $page / $pages';
  }

  @override
  String get ordersTitle => 'Ordini';

  @override
  String get ordersPrivacy => 'Nomi e indirizzi degli acquirenti restano privati. Kinan si occupa della consegna.';

  @override
  String get ordersEmpty => 'Ancora nessun ordine';

  @override
  String get ordersEmptyBody => 'Gli ordini pagati dei tuoi prodotti compaiono qui.';

  @override
  String get noOpenOrders => 'Nessun ordine aperto';

  @override
  String get cancelledOrders => 'Ordini annullati';

  @override
  String supplierStatus(String status) {
    return 'Fornitore: $status';
  }

  @override
  String items(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count articoli', one: '1 articolo');
    return '$_temp0';
  }

  @override
  String get earningsTitle => 'Guadagni';

  @override
  String get eOnTheWay => 'In arrivo (ordine non ancora consegnato)';

  @override
  String get eAvailable => 'Disponibile per il prelievo';

  @override
  String get eInProgress => 'Prelievo in corso';

  @override
  String get eWithdrawn => 'Prelevato';

  @override
  String get flowOnTheWay => 'In arrivo';

  @override
  String get flowOnTheWayBody => 'Ordine pagato, non ancora consegnato';

  @override
  String get flowAvailable => 'Disponibile';

  @override
  String get flowAvailableBody => 'Consegnato e periodo di reso terminato';

  @override
  String get flowInProgress => 'Prelievo in corso';

  @override
  String get flowInProgressBody => 'Hai richiesto un pagamento; Kinan lo sta inviando';

  @override
  String get flowWithdrawn => 'Prelevato';

  @override
  String get flowWithdrawnBody => 'Inviato al tuo conto di accredito';

  @override
  String get payoutsTitle => 'Pagamenti';

  @override
  String get psRequested => 'Richiesto';

  @override
  String get psProcessing => 'Invio in corso';

  @override
  String get psPaid => 'Inviato';

  @override
  String get psDeclined => 'Rifiutato';

  @override
  String get entriesTitle => 'Guadagni recenti';

  @override
  String get esPending => 'In arrivo';

  @override
  String get esPayable => 'Disponibile';

  @override
  String get esPaid => 'Versato';

  @override
  String get payoutsOnWeb => 'I conti di accredito e i prelievi si gestiscono nel Centro venditori sul sito.';

  @override
  String get openPayouts => 'Apri i pagamenti sul sito';

  @override
  String get accountTitle => 'Account';

  @override
  String get language => 'Lingua';

  @override
  String get theme => 'Tema';

  @override
  String get themeSystem => 'Sistema';

  @override
  String get themeLight => 'Chiaro';

  @override
  String get themeDark => 'Scuro';

  @override
  String get openSellerCenter => 'Apri il Centro venditori sul sito';

  @override
  String get sellerTerms => 'Termini per i venditori';

  @override
  String get privacy => 'Informativa sulla privacy';

  @override
  String get signOut => 'Esci';

  @override
  String get retry => 'Riprova';

  @override
  String get shopSettings => 'Impostazioni del negozio';

  @override
  String get shopName => 'Nome del negozio';

  @override
  String get shopNameRequired => 'Inserisci il nome del negozio';

  @override
  String get shopDescription => 'Descrizione del negozio';

  @override
  String get shopDescriptionHint => 'Cosa vendi e perché piacerà ai clienti';

  @override
  String get returnPolicy => 'Politica di reso';

  @override
  String get returnPolicyNote => 'Mostrato sulla pagina del negozio e su ogni prodotto. Sii chiaro: i resi internazionali sono costosi.';

  @override
  String get defaultMarkup => 'Ricarico predefinito sul costo del fornitore (%)';

  @override
  String get markupInvalid => 'Inserisci un ricarico da 0 a 500';

  @override
  String get save => 'Salva';

  @override
  String get settingsSaved => 'Impostazioni salvate';

  @override
  String commissionLine(String profit, String price, String status) {
    return 'Commissione: $profit% del profitto ($price% del prezzo sui prodotti che spedisci tu) · Stato: $status';
  }

  @override
  String get shopMediaOnWeb => 'Logo, copertina e sezioni del negozio si modificano nel Centro venditori sul sito.';

  @override
  String get yourShopInKinan => 'Il tuo negozio in Kinan Shop';

  @override
  String get yourShopInKinanBody => 'Guarda il tuo negozio come lo vedono i clienti.';

  @override
  String get viewShop => 'Vedi il negozio';

  @override
  String get displayPrefs => 'Preferenze di visualizzazione';

  @override
  String get statsTitle => 'Ultimi 30 giorni';

  @override
  String statsLine(int views, int orders, String revenue) {
    return '$views visualizzazioni · $orders ordini · $revenue';
  }

  @override
  String get statProduct => 'Prodotto';

  @override
  String get statViews => 'Visualizzazioni';

  @override
  String get statOrders => 'Ordini';

  @override
  String get statConversion => 'Conversione';

  @override
  String get statsEmpty => 'Le visualizzazioni dei tuoi prodotti compariranno qui.';

  @override
  String get statsChartLabel => 'Visualizzazioni al giorno';

  @override
  String get removeFromList => 'Rimuovi dal mio elenco';

  @override
  String get removedFromList => 'Rimosso dall’elenco';

  @override
  String get removeAllCancelled => 'Rimuovi tutti gli annullati dal mio elenco';

  @override
  String get removeAllCancelledConfirm =>
      'Rimuovere tutti gli ordini annullati dall’elenco? Kinan conserva i dati; semplicemente non compariranno più qui.';

  @override
  String removedCount(int count) {
    return '$count rimossi dall’elenco';
  }

  @override
  String get statementTitle => 'Estratto conto';

  @override
  String get statementBody => 'Un PDF con vendite, commissione Kinan, rimborsi e prelievi di un periodo, con il tuo saldo.';

  @override
  String get periodThisMonth => 'Questo mese';

  @override
  String get periodLastMonth => 'Mese scorso';

  @override
  String get periodLast3Months => 'Ultimi 3 mesi';

  @override
  String get periodThisYear => 'Quest’anno';

  @override
  String get dateFrom => 'Da';

  @override
  String get dateTo => 'A';

  @override
  String get downloadPdf => 'Scarica PDF';

  @override
  String get statementFailed => 'Impossibile creare l’estratto conto';

  @override
  String get statementDates => 'La data di inizio è successiva a quella di fine';

  @override
  String get messages => 'Messaggi';

  @override
  String get send => 'Invia';

  @override
  String get you => 'Tu';

  @override
  String get writeToCustomer => 'Scrivi al cliente';

  @override
  String get noOrderMessages => 'Ancora nessun messaggio. I clienti possono scriverti su questo ordine.';

  @override
  String get editPrices => 'Modifica prezzi';

  @override
  String get changePrice => 'Cambia prezzo';

  @override
  String get prices => 'Prezzi';

  @override
  String get markup => 'Ricarico';

  @override
  String get applyToAll => 'Applica a tutti';

  @override
  String get supplierCost => 'Costo fornitore';

  @override
  String get kinanPrice => 'Prezzo Kinan';

  @override
  String get stock => 'Scorte';

  @override
  String get standardOption => 'Standard';

  @override
  String yourPrice(String currency) {
    return 'Il tuo prezzo ($currency)';
  }

  @override
  String marginNote(String pct, String rate, String currency) {
    return 'Il margine è prima della commissione Kinan ($pct% del profitto). Costo calcolato con ¥$rate = 1 $currency.';
  }

  @override
  String get everyOptionNeedsPrice => 'Ogni opzione deve avere un prezzo.';

  @override
  String priceAboveKinan(String price) {
    return 'Il prezzo deve essere superiore al prezzo Kinan ($price)';
  }

  @override
  String get saveChanges => 'Salva le modifiche';

  @override
  String get pricesUpdated => 'Prezzi aggiornati';

  @override
  String get pricesGoLive => 'Le modifiche di prezzo sono immediate. Cambiare titolo, descrizione o foto rimanda il prodotto in verifica.';

  @override
  String get refreshCostStock => 'Aggiorna costo e scorte';

  @override
  String get costStockUpdated => 'Costo e scorte aggiornati';

  @override
  String get editDetailsOnWeb => 'Modifica titolo, descrizione e foto sul sito';

  @override
  String get kinanCatalogTitle => 'Catalogo Kinan';

  @override
  String catalogIntro(int count) {
    return '$count prodotti pronti da vendere. Paghi il prezzo Kinan solo quando un cliente acquista; il tuo profitto è il tuo prezzo − il prezzo Kinan − la commissione Kinan. La consegna si aggiunge al pagamento.';
  }

  @override
  String get searchProducts => 'Cerca prodotti';

  @override
  String get search => 'Cerca';

  @override
  String get allDepartments => 'Tutti i reparti';

  @override
  String get nothingFound => 'Nessun risultato';

  @override
  String get catalogEmptyHint => 'Prova un’altra parola o un altro reparto.';

  @override
  String get priceFrom => '(da)';

  @override
  String deliveryDays(int days) {
    return 'consegna $days giorni';
  }

  @override
  String get inYourShop => 'Nel tuo negozio';

  @override
  String get addToMyShop => 'Aggiungi al mio negozio';

  @override
  String get addedToShop => 'Aggiunto al tuo negozio: è online';

  @override
  String get otherStoresSelling => 'Altri negozi che vendono questo prodotto';

  @override
  String get youCanStillAdd => 'Puoi comunque aggiungerlo e stabilire il tuo prezzo.';

  @override
  String get yourProfit => 'Il tuo profitto*';

  @override
  String profitNote(String pct) {
    return '*Prima della commissione Kinan: $pct% di questo profitto.';
  }

  @override
  String deliveryToCustomer(int days) {
    return 'Consegna al cliente: circa $days giorni.';
  }

  @override
  String get addManually => 'Aggiungi un prodotto manualmente';

  @override
  String get editProduct => 'Modifica prodotto';

  @override
  String get shopNotActiveForProducts => 'Il negozio deve essere approvato prima di aggiungere prodotti.';

  @override
  String get photoLinkHttps => 'I link delle foto devono iniziare con https://';

  @override
  String get upToSixPhotos => 'Fino a 6 foto';

  @override
  String get enterTitle => 'Inserisci un titolo per il prodotto';

  @override
  String get addOnePhoto => 'Aggiungi almeno una foto';

  @override
  String get chooseCategory => 'Scegli una categoria';

  @override
  String get invalidWeight => 'Peso non valido';

  @override
  String enterPriceFor(String name) {
    return 'Inserisci un prezzo per $name';
  }

  @override
  String optionNumber(int n) {
    return 'opzione $n';
  }

  @override
  String get nameEveryOption => 'Dai un nome a ogni opzione (es. taglia o colore)';

  @override
  String get invalidStock => 'Scorte non valide';

  @override
  String get invalidCost => 'Costo non valido';

  @override
  String get sentForReview => 'Inviato a Kinan per la verifica';

  @override
  String get saved => 'Salvato';

  @override
  String aliexpressShipsDirect(String days, String currency) {
    return 'Spedito direttamente da AliExpress al cliente (circa $days giorni). Il costo è in $currency.';
  }

  @override
  String get taobaoShipsWarehouse =>
      'Arriva al magazzino Kinan in Cina, viene controllato e poi spedito al cliente con gli altri articoli. Il costo è in CNY (¥).';

  @override
  String get whereFrom => 'Da dove arriva?';

  @override
  String get taobao => 'Taobao';

  @override
  String get supplierPlatform => 'Piattaforma del fornitore';

  @override
  String get aliexpress => 'AliExpress';

  @override
  String get aliexpressLink => 'Link AliExpress';

  @override
  String get taobaoLink => 'Link Taobao / Tmall';

  @override
  String get supplierLink => 'Link del fornitore';

  @override
  String get pasteProductLink => 'Incolla il link del prodotto o il testo di condivisione';

  @override
  String get onlyKinanSeesLink => 'Lo vede solo Kinan: lo usiamo per comprare l’articolo quando viene venduto.';

  @override
  String get titleForCustomers => 'Titolo (visibile ai clienti)';

  @override
  String get photos => 'Foto';

  @override
  String get photosHint => 'Fino a 6. Usa foto tue o di cui hai i diritti.';

  @override
  String get noPhotosYet => 'Ancora nessuna foto';

  @override
  String get removePhoto => 'Rimuovi foto';

  @override
  String get photoLinkHint => 'https://… link della foto';

  @override
  String get addPhotoLink => 'Aggiungi foto';

  @override
  String get photoRights => 'Aggiungi un link alla foto (https). Per ora le foto dal telefono si aggiungono sul sito.';

  @override
  String get optionsAndPrices => 'Opzioni e prezzi';

  @override
  String get optionsHint => 'Una riga per taglia o colore. Il tuo costo è facoltativo e privato: aiuta Kinan a verificare il margine.';

  @override
  String get addOption => '+ Aggiungi opzione';

  @override
  String get category => 'Categoria';

  @override
  String get choose => 'Scegli…';

  @override
  String get weightPerItem => 'Peso per articolo (kg)';

  @override
  String get weightHint => 'Serve per calcolare la spedizione. Lascia vuoto per usare 0,5 kg.';

  @override
  String get description => 'Descrizione';

  @override
  String get searchKeywords => 'Parole chiave';

  @override
  String get keywordsHint => 'Separale con virgole. I clienti che cercano queste parole trovano il tuo prodotto.';

  @override
  String get arabicTitleDescription => 'Titolo e descrizione in arabo (facoltativo)';

  @override
  String get arabicHint => 'Lascia vuoto e Kinan traduce il prodotto in arabo automaticamente. Scrivilo tu per un risultato migliore.';

  @override
  String get arabicTitle => 'Titolo in arabo';

  @override
  String get arabicDescription => 'Descrizione in arabo';

  @override
  String get submitForReview => 'Invia per la verifica';

  @override
  String get kinanReviewsNew => 'Kinan verifica i nuovi prodotti prima che i clienti li vedano.';

  @override
  String get cost => 'Costo';

  @override
  String get option => 'Opzione';

  @override
  String get optional => '(facoltativo)';

  @override
  String get optionHint => 'es. Nero / XL';

  @override
  String get removeOption => 'Rimuovi opzione';

  @override
  String get price => 'Prezzo';

  @override
  String get optShort => 'facolt.';

  @override
  String get editDetails => 'Modifica titolo, descrizione e foto';

  @override
  String get slAwaitingPayment => 'In attesa di pagamento';

  @override
  String get slPaid => 'Pagato';

  @override
  String get slPreparingYourOrder => 'Preparazione dell’ordine';

  @override
  String get slQualityCheck => 'Controllo qualità';

  @override
  String get slReadyToShip => 'Pronto per la spedizione';

  @override
  String get slShipped => 'Spedito';

  @override
  String get slDelivered => 'Consegnato';

  @override
  String get slCancelled => 'Annullato';

  @override
  String get slRefunded => 'Rimborsato';

  @override
  String get slNeedsAttention => 'Richiede attenzione';

  @override
  String get slKinanIsOrderingIt => 'Kinan lo sta ordinando';

  @override
  String get slOrderedByKinan => 'Ordinato da Kinan';

  @override
  String get slBeingPrepared => 'In preparazione';

  @override
  String get slShippedToTheCustomer => 'Spedito al cliente';

  @override
  String get slKinanIsReplacingTheSupplierOrder => 'Kinan sta sostituendo l’ordine al fornitore';

  @override
  String get slToBuyManuallyFromTheSupplier => 'Da acquistare manualmente dal fornitore';

  @override
  String get slBoughtWaitingForSupplierShipment => 'Acquistato, in attesa di spedizione dal fornitore';

  @override
  String get slSubmitting => 'Invio in corso';

  @override
  String get slBeingCreated => 'In creazione';

  @override
  String get slAwaitingSellerPayment => 'In attesa del pagamento del venditore';

  @override
  String get slPaidAwaitingSupplierShipment => 'Pagato, in attesa di spedizione dal fornitore';

  @override
  String get slShippedToWarehouse => 'Spedito al magazzino';

  @override
  String get slClosed => 'Chiuso';

  @override
  String get slCreationFailed => 'Creazione non riuscita';

  @override
  String get slToOrderOnAliexpress => 'Da ordinare su AliExpress';

  @override
  String get slOrderedPayItOnAliexpress => 'Ordinato, da pagare su AliExpress';

  @override
  String get slPaidAliexpressPreparing => 'Pagato, AliExpress sta preparando';

  @override
  String get slCancelledOnAliexpress => 'Annullato su AliExpress';

  @override
  String get slToOrderOnCj => 'Da ordinare su CJ';

  @override
  String get slCreatedOnCjWaitingForPayment => 'Creato su CJ, in attesa di pagamento';

  @override
  String get slPaidCjIsPreparingIt => 'Pagato, CJ lo sta preparando';

  @override
  String get slCancelledOnCj => 'Annullato su CJ';

  @override
  String get slToOrderOnBanggood => 'Da ordinare su Banggood';

  @override
  String get slCreatedOnBanggoodPayItOnBanggoodComApiorderlist => 'Creato su Banggood: pagalo su banggood.com → ApiOrderList';

  @override
  String get slPaidBanggoodIsPreparingIt => 'Pagato, Banggood lo sta preparando';

  @override
  String get slCancelledOnBanggood => 'Annullato su Banggood';

  @override
  String get slKinanIsHandlingIt => 'Se ne occupa Kinan';

  @override
  String get addProduct => 'Aggiungi prodotto';

  @override
  String orderCost(String cost) {
    return 'costo ¥$cost';
  }

  @override
  String get openKinanShop => 'Kinan Shop';

  @override
  String get continueWithGoogle => 'Continua con Google';

  @override
  String get googleWaiting => 'Completa l’accesso con Google nel browser. Tornerai qui automaticamente.';

  @override
  String get orEmail => 'Oppure con e-mail e password';

  @override
  String get googleExpired => 'Il link di accesso è scaduto. Riprova.';

  @override
  String get googleNoSeller => 'Questo account Google non ha ancora un account venditore. Apri prima un negozio sul sito.';

  @override
  String kinanCommissionLine(String pct, String amount) {
    return 'Commissione Kinan ($pct%): $amount';
  }

  @override
  String get netProfitLabel => 'Il tuo profitto netto per vendita (stima)';

  @override
  String get navMore => 'Altro';

  @override
  String get orderPrivacyNote =>
      'Solo l’indirizzo del magazzino: il nome e l’indirizzo dell’acquirente non ti vengono mai comunicati. I pacchi dei fornitori vanno al magazzino di Kinan.';

  @override
  String get addFromLink => 'Aggiungi da un link prodotto';

  @override
  String get productLink => 'Link del prodotto';

  @override
  String get linkSuppliers => 'Kinan, Taobao, Tmall, AliExpress, CJdropshipping, Banggood o la pagina di un altro negozio.';

  @override
  String get getProductDetails => 'Ottieni i dettagli del prodotto';

  @override
  String get pasteValidLink => 'Incolla un link prodotto valido.';

  @override
  String get pasteKinanProductPage => 'Incolla il link di una pagina prodotto su kinan.shop.';

  @override
  String get kinanNotForResale => 'Questo prodotto Kinan non è disponibile per la rivendita.';

  @override
  String get supplierImportOff => 'L’importazione dai fornitori è disattivata per questo account.';

  @override
  String get supplierUnavailable => 'Il collegamento con il fornitore non è disponibile.';

  @override
  String get alreadyHaveProduct => 'Hai già questo prodotto — apertura in corso';

  @override
  String get sourcePrice => 'Prezzo sul sito d’origine';

  @override
  String get continueManually => 'Continua con il modulo manuale';

  @override
  String get searchToAdd => 'Oppure cerca prodotti da aggiungere';

  @override
  String get searchToAddHint => 'Parole chiave, es. lampada da scrivania';

  @override
  String get editBeforePublishing => 'Modifica prima di pubblicare';

  @override
  String shipsFromWarehouse(String name) {
    return 'Spedito dal magazzino $name';
  }

  @override
  String get clearTitleHint => 'Scrivi un titolo chiaro in inglese. I titoli dei fornitori sono spesso in cinese e pieni di parole chiave.';

  @override
  String get noSupplierPhotos =>
      'Questo articolo proviene dal catalogo generale del fornitore, quindi le foto originali non si possono usare. Aggiungi le tue foto: senza, gli acquirenti non vedranno il prodotto.';

  @override
  String get ownPhotoLinks => 'Le tue foto (un link https per riga, mostrate per prime)';

  @override
  String get ownPhotosConfirm => 'Queste foto sono mie o ho il permesso di usarle.';

  @override
  String get confirmPhotoRights => 'Conferma che le foto sono tue oppure rimuovile.';

  @override
  String get addOwnPhoto => 'Aggiungi almeno una tua foto per questo prodotto.';

  @override
  String get marginLabel => 'Margine';

  @override
  String get uploadSpreadsheet => 'Carica un foglio di calcolo';

  @override
  String get csvIntro => 'Molti prodotti insieme da Excel o Google Sheets (salvati come CSV).';

  @override
  String get csvColumns =>
      'Colonne: title, price, stock, option, cost_cny, category, weight_kg, source_link, image_urls, description. Le righe con lo stesso titolo diventano un solo prodotto con opzioni. Lascia vuoto il prezzo per applicare il tuo ricarico a cost_cny.';

  @override
  String get csvTemplate => 'Scarica il modello';

  @override
  String get csvChoose => 'Scegli il file CSV';

  @override
  String get csvNoRows => 'Nessuna riga trovata. Controlla che la prima riga contenga i nomi delle colonne.';

  @override
  String csvTooMany(String max) {
    return 'Fino a $max righe alla volta. Dividi il file e carica le parti una alla volta.';
  }

  @override
  String get csvNotText => 'Impossibile leggere questo file. Salva il foglio come CSV (UTF-8), massimo 2 MB, e sceglilo di nuovo.';

  @override
  String csvFound(String name, String rows, String products) {
    return '$name: righe: $rows, prodotti: $products';
  }

  @override
  String get csvUnsure =>
      'Non è arrivata alcuna risposta: alcuni prodotti potrebbero essere stati aggiunti. Controlla i tuoi prodotti prima di ricaricare il file.';

  @override
  String csvCreated(String count) {
    return 'Prodotti inviati per la revisione: $count';
  }

  @override
  String csvFailed(String count) {
    return 'Prodotti con problemi: $count';
  }

  @override
  String csvRow(String row, String title, String error) {
    return 'Riga $row, $title: $error';
  }

  @override
  String get linkBandTitle => 'Aggiungi prodotto';

  @override
  String get linkBandBody => 'Incolla un link e Kinan compila foto e dettagli per te.';
}
