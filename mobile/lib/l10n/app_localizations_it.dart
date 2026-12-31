// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Italian (`it`).
class AppLocalizationsIt extends AppLocalizations {
  AppLocalizationsIt([String locale = 'it']) : super(locale);

  @override
  String get appTitle => 'Kinan Shop';

  @override
  String get homeGuestGreeting => 'Naviga liberamente, senza account.';

  @override
  String homeSignedInGreeting(String name) {
    return 'Accesso eseguito come $name';
  }

  @override
  String get homeExpired =>
      'La sessione è terminata. Accedi di nuovo al momento del pagamento; puoi continuare a navigare.';

  @override
  String get accountTitle => 'Account';

  @override
  String get signOut => 'Esci';

  @override
  String get deleteAccountEntry => 'Elimina account';

  @override
  String get deleteTitle => 'Elimina il tuo account';

  @override
  String get deleteIntro =>
      'L’eliminazione dell’account è definitiva e non può essere annullata.';

  @override
  String get deleteRemovedHeading => 'Eliminato subito';

  @override
  String get deleteRemovedProfile =>
      'Il tuo profilo: nome, indirizzo e-mail e numero di telefono';

  @override
  String get deleteRemovedAddresses => 'I tuoi indirizzi di consegna salvati';

  @override
  String get deleteRemovedSignIn =>
      'Le tue sessioni di accesso e il collegamento con Apple o Google';

  @override
  String get deleteRemovedCards => 'Carte di pagamento salvate';

  @override
  String get deleteRemovedOther =>
      'La lista dei desideri, il carrello, le impostazioni delle notifiche e tutto ciò che questa app conserva su questo telefono';

  @override
  String get deleteRemovedReviews =>
      'Le recensioni che hai scritto restano sui prodotti, a nome “Cliente Kinan”';

  @override
  String get deleteKeptHeading =>
      'Conservato perché richiesto dalla legge britannica';

  @override
  String get deleteKeptBody =>
      'I dati degli ordini e dei pagamenti conclusi, compresi i dettagli di consegna, sono conservati per il tempo richiesto dalla legge fiscale e contabile britannica (di norma 6 anni). Non sono più collegati a un account a cui puoi accedere e servono solo per obblighi di legge, come i registri HMRC, i rimborsi e la prevenzione delle frodi.';

  @override
  String get deleteChecking => 'Verifica dell’account…';

  @override
  String get deleteCheckFailed =>
      'Non siamo riusciti a verificare il tuo account. Controlla la connessione e riprova.';

  @override
  String get retry => 'Riprova';

  @override
  String deleteBlockedOrders(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Hai $count ordini in arrivo.',
      one: 'Hai 1 ordine in arrivo.',
    );
    return '$_temp0 Potrai eliminare l’account quando saranno consegnati o annullati.';
  }

  @override
  String get deleteBlockedReturns =>
      'Hai un reso aperto. Potrai eliminare l’account quando sarà concluso.';

  @override
  String deleteRefundBalanceNotice(String amount) {
    return 'Hai ancora un saldo rimborsi di $amount. Andrà perso quando l’account sarà eliminato.';
  }

  @override
  String get deleteRefundBalanceForfeit => 'Rinuncio al mio saldo rimborsi';

  @override
  String get deleteUnderstand =>
      'Capisco che il mio account sarà eliminato definitivamente';

  @override
  String get deletePasswordLabel => 'Password';

  @override
  String get deletePasswordHelp =>
      'Inserisci la password per confermare la tua identità.';

  @override
  String get deleteReauthHelp =>
      'Per confermare la tua identità, accedi di nuovo con il metodo che usi per KINAN.';

  @override
  String get deleteWithPassword => 'Elimina il mio account';

  @override
  String get deleteWithApple => 'Conferma con Apple ed elimina';

  @override
  String get deleteWithGoogle => 'Conferma con Google ed elimina';

  @override
  String get deletePhoneLabel => 'Numero di telefono';

  @override
  String get deleteSendCode => 'Invia codice';

  @override
  String get deleteCodeLabel => 'Codice a 6 cifre';

  @override
  String get deleteWithCode => 'Conferma con il codice ed elimina';

  @override
  String get deleteInProgress => 'Eliminazione dell’account…';

  @override
  String get deleteDone => 'Il tuo account è stato eliminato.';

  @override
  String get deleteSessionEnded =>
      'Sei stato disconnesso. Se il tuo account esiste ancora, accedi e riprova.';

  @override
  String get deleteErrWrongPassword => 'La password non è corretta.';

  @override
  String get deleteErrReauth =>
      'Conferma di nuovo la tua identità, poi elimina l’account.';

  @override
  String get deleteErrMismatch =>
      'Questo accesso appartiene a un altro account. Usa l’account con cui hai effettuato l’accesso.';

  @override
  String get deleteErrNotAllowed =>
      'Questo account non può essere eliminato dall’app. Contatta l’assistenza.';

  @override
  String get deleteErrNotSignedIn => 'Accedi per eliminare il tuo account.';

  @override
  String get deleteErrFailed =>
      'Non riusciamo a contattare KINAN. L’account potrebbe non essere stato eliminato: riprova.';

  @override
  String get deleteWebLink =>
      'Puoi eliminare l’account anche su kinan.shop (Account → Elimina account).';

  @override
  String get linkSignInTitle => 'Accedi per vedere questa pagina';

  @override
  String get linkSignInBody =>
      'Questa pagina riguarda i tuoi ordini. Accedi con l’account che ha effettuato l’ordine e si aprirà automaticamente.';

  @override
  String get linkProductTitle => 'Prodotto';

  @override
  String get linkShopTitle => 'Negozio';

  @override
  String linkOrderTitle(String id) {
    return 'Ordine $id';
  }

  @override
  String linkGroupTitle(String code) {
    return 'Gruppo di spedizione $code';
  }

  @override
  String get linkTrackingTitle => 'Tracciamento';

  @override
  String linkTrackingBody(String carrier, String number) {
    return '$carrier $number';
  }

  @override
  String linkReturnTitle(String code) {
    return 'Reso $code';
  }

  @override
  String get notificationView => 'Visualizza';

  @override
  String get errorNetwork =>
      'Nessuna connessione. Controlla Internet e riprova.';

  @override
  String get errorGeneric => 'Qualcosa è andato storto. Riprova.';

  @override
  String get ddpIncluded => 'Dazi e tasse inclusi';

  @override
  String get qtyLess => 'Meno';

  @override
  String get qtyMore => 'Di più';

  @override
  String get navHome => 'Home';

  @override
  String get navSearch => 'Cerca';

  @override
  String get navCart => 'Carrello';

  @override
  String get navCategories => 'Categorie';

  @override
  String get navAccount => 'Account';

  @override
  String get homeFeatured => 'Popolari ora';

  @override
  String get homeEmpty => 'Nuovi prodotti in arrivo.';

  @override
  String get homeTrust =>
      'Il prezzo che vedi è quello che paghi: dazi e IVA inclusi, nient’altro da pagare alla consegna.';

  @override
  String get searchHint => 'Cerca prodotti o negozi';

  @override
  String get searchStart => 'Cerca in tutto il catalogo KINAN.';

  @override
  String searchNoResults(String query) {
    return 'Nessun risultato per “$query”';
  }

  @override
  String get productNotAvailable => 'Consegna non disponibile nel tuo Paese.';

  @override
  String get productOutOfStock => 'Esaurito';

  @override
  String get productChooseOption => 'Scegli un’opzione';

  @override
  String get addToCart => 'Aggiungi al carrello';

  @override
  String get addedToCart => 'Aggiunto al carrello';

  @override
  String get viewCart => 'Vedi il carrello';

  @override
  String get productDescription => 'Descrizione';

  @override
  String productSoldBy(String shop) {
    return 'Venduto da $shop';
  }

  @override
  String deliveryBusinessDays(int min, int max) {
    return 'Consegna in $min–$max giorni lavorativi';
  }

  @override
  String deliveryCalendarDays(int min, int max) {
    return 'Consegna in $min–$max giorni';
  }

  @override
  String get returns14 => 'Resi entro 14 giorni';

  @override
  String get securePayment =>
      'Pagamento sicuro con Apple Pay, Google Pay o carta';

  @override
  String get cartTitle => 'Carrello';

  @override
  String get cartEmpty => 'Il tuo carrello è vuoto.';

  @override
  String get cartStartShopping => 'Inizia lo shopping';

  @override
  String get cartRemove => 'Rimuovi';

  @override
  String get cartSubtotal => 'Subtotale';

  @override
  String get cartSubtotalNote =>
      'La consegna e il totale finale sono confermati al pagamento.';

  @override
  String get cartCheckout => 'Vai al pagamento';

  @override
  String get cartSyncPending =>
      'Salvato su questo telefono. Si sincronizzerà con il tuo account quando torni online.';

  @override
  String get checkoutTitle => 'Pagamento';

  @override
  String get checkoutAddress => 'Indirizzo di consegna';

  @override
  String get fieldName => 'Nome completo';

  @override
  String get fieldPhone => 'Telefono (per il corriere)';

  @override
  String get fieldCountry => 'Paese';

  @override
  String get fieldCity => 'Città';

  @override
  String get fieldLine1 => 'Indirizzo, riga 1';

  @override
  String get fieldLine2 => 'Indirizzo, riga 2 (facoltativo)';

  @override
  String get fieldPostcode => 'CAP';

  @override
  String get fieldRequired => 'Obbligatorio';

  @override
  String get checkoutDelivery => 'Consegna';

  @override
  String get checkoutDeliveryFree => 'Gratis';

  @override
  String get checkoutEstimating => 'Calcolo della consegna…';

  @override
  String get checkoutTotalNote =>
      'Sulla carta viene addebitato il totale mostrato nella schermata di pagamento.';

  @override
  String get checkoutPay => 'Ordina e paga';

  @override
  String get checkoutPaid => 'Pagamento ricevuto. Grazie!';

  @override
  String get checkoutProcessing =>
      'Il pagamento è in fase di conferma. L’ordine sarà aggiornato a breve.';

  @override
  String get checkoutCancelled =>
      'Pagamento annullato. L’ordine è salvato: puoi pagarlo dai tuoi ordini.';

  @override
  String get checkoutFailed =>
      'Il pagamento non è andato a buon fine. Non ti è stato addebitato nulla.';

  @override
  String get checkoutUnavailable =>
      'Il pagamento con carta non è disponibile al momento. L’ordine è salvato: puoi pagarlo dai tuoi ordini.';

  @override
  String get signInTitle => 'Accedi per continuare';

  @override
  String get signInSubtitle =>
      'Segui gli ordini, gestisci i resi e completa gli acquisti.';

  @override
  String get signInApple => 'Continua con Apple';

  @override
  String get signInGoogle => 'Continua con Google';

  @override
  String get signInEmail => 'Continua con l’e-mail';

  @override
  String get fieldEmail => 'E-mail';

  @override
  String get fieldPassword => 'Password';

  @override
  String get signInSubmit => 'Accedi';

  @override
  String get registerSubmit => 'Crea account';

  @override
  String get signInShowRegister =>
      'Non hai ancora un account KINAN? Creane uno';

  @override
  String get signInShowLogin => 'Hai già un account? Accedi';

  @override
  String get signInFailed => 'Accesso non riuscito. Riprova.';

  @override
  String get signInWrongPassword => 'L’e-mail o la password non è corretta.';

  @override
  String get signInPasswordRule => 'Almeno 8 caratteri';

  @override
  String get ordersTitle => 'Ordini';

  @override
  String get ordersEmpty => 'Ancora nessun ordine.';

  @override
  String orderItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count articoli',
      one: '1 articolo',
    );
    return '$_temp0';
  }

  @override
  String get statusPendingPayment => 'In attesa di pagamento';

  @override
  String get statusPaid => 'Pagato';

  @override
  String get statusProcessing => 'In preparazione';

  @override
  String get statusShipped => 'In arrivo';

  @override
  String get statusDelivered => 'Consegnato';

  @override
  String get statusCancelled => 'Annullato';

  @override
  String get statusRefunded => 'Rimborsato';

  @override
  String get statusAttention => 'Richiede attenzione';

  @override
  String get orderPayNow => 'Paga ora';

  @override
  String get orderConsolidationTitle =>
      'I tuoi pacchi sono riuniti in un’unica consegna';

  @override
  String orderParcelsArrived(int arrived, int expected) {
    return '$arrived pacchi su $expected nel nostro centro';
  }

  @override
  String get consCollecting => 'Raccolta dei tuoi pacchi';

  @override
  String get consWaiting => 'In attesa dei pacchi';

  @override
  String get consReady => 'In preparazione in un unico pacco';

  @override
  String get consDispatched => 'Spedito a te';

  @override
  String get consOnHold => 'In sospeso, il nostro team sta verificando';

  @override
  String get orderShipments => 'Tracciamento del pacco';

  @override
  String get orderNoTrackingYet =>
      'Il tracciamento compare qui appena il pacco parte.';

  @override
  String get orderOpenCarrier => 'Apri la pagina del corriere';

  @override
  String get orderReturn => 'Restituisci o segnala un problema';

  @override
  String get returnsTitle => 'Resi';

  @override
  String get returnsEmpty => 'Nessun reso.';

  @override
  String get returnTypeDamaged => 'Danneggiato o difettoso';

  @override
  String get returnTypeChangeOfMind => 'Ho cambiato idea';

  @override
  String get returnEvidence => 'Foto o un breve video';

  @override
  String get returnEvidenceHint =>
      'Obbligatorio per articoli danneggiati o difettosi. Fino a 6 file.';

  @override
  String get returnAddFromLibrary => 'Scegli dalla libreria';

  @override
  String get returnTakePhoto => 'Scatta una foto';

  @override
  String get returnNote => 'Raccontaci cosa è successo (facoltativo)';

  @override
  String get returnSubmit => 'Invia richiesta';

  @override
  String returnSubmitted(String code) {
    return 'Richiesta $code inviata. Rispondiamo entro 2 giorni lavorativi.';
  }

  @override
  String get returnUploading => 'Caricamento…';

  @override
  String get returnErrNoEvidence =>
      'Aggiungi almeno una foto o un video del danno.';

  @override
  String get returnErrTooMany => 'Fino a 6 file.';

  @override
  String get returnErrTooLarge =>
      'Un file è troppo grande (foto fino a 10 MB, video fino a 50 MB).';

  @override
  String get returnErrUnsupported => 'Questo tipo di file non è supportato.';

  @override
  String get returnStatusUnderReview => 'In esame';

  @override
  String get returnStatusOffered => 'Offerta pronta';

  @override
  String get returnStatusApproved => 'Approvato';

  @override
  String get returnStatusAwaiting => 'In attesa dell’articolo';

  @override
  String get returnStatusRefunded => 'Rimborsato';

  @override
  String get returnStatusResolved => 'Risolto';

  @override
  String get returnStatusRejected => 'Non accettato';

  @override
  String get accountGuestBody => 'Accedi per vedere ordini e resi.';

  @override
  String get accountSignIn => 'Accedi';

  @override
  String get accountOrders => 'Ordini';

  @override
  String get accountReturns => 'Resi';

  @override
  String get accountCurrency => 'Valuta';

  @override
  String get accountCurrencyAuto => 'Automatico';

  @override
  String get navShop => 'Negozio';

  @override
  String get navOrders => 'Ordini';

  @override
  String get allProducts => 'Tutti i prodotti';

  @override
  String get apply => 'Applica';

  @override
  String get backToShop => 'Torna al negozio';

  @override
  String campaignSoon(int pct) {
    return 'In arrivo · fino al $pct% di sconto';
  }

  @override
  String campaignUpTo(int pct) {
    return 'Fino al $pct% di sconto · nuove offerte ogni giorno';
  }

  @override
  String get cardDays => 'giorni';

  @override
  String get cardDelivery => 'Consegna';

  @override
  String get changeCountry => 'Cambia Paese';

  @override
  String get chipAll => 'Tutti';

  @override
  String get clearSearch => 'Cancella';

  @override
  String get collectionEnded => 'Questa collezione è terminata';

  @override
  String get collectionEndedBody => 'Scopri tutto il resto del negozio.';

  @override
  String countryChanged(String name) {
    return 'Paese di consegna: $name';
  }

  @override
  String get countryConfirm => 'Conferma il Paese di consegna';

  @override
  String get countryFoot => 'Puoi cambiare Paese in qualsiasi momento.';

  @override
  String get countryNoMatch => 'Nessun Paese corrisponde alla ricerca.';

  @override
  String get countrySearch => 'Cerca Paesi';

  @override
  String get countrySub => 'Ti mostreremo i prodotti spediti nel tuo Paese.';

  @override
  String get countrySuggested => 'Suggerito';

  @override
  String get countryTitle => 'Dove dobbiamo consegnare il tuo ordine?';

  @override
  String get dealLabel => 'Offerta';

  @override
  String get dealsDaily => 'Nuove offerte ogni giorno a mezzanotte';

  @override
  String get dealsFailed => 'Impossibile caricare le offerte';

  @override
  String get deliverTo => 'Consegna a';

  @override
  String get deliveryCountry => 'Paese di consegna';

  @override
  String get departmentFast => 'Consegna rapida in Europa e Regno Unito';

  @override
  String get departmentLine =>
      'Prodotti popolari spediti rapidamente da magazzini europei e britannici.';

  @override
  String get endsIn => 'Termina tra';

  @override
  String get loadingMore => 'Caricamento di altri prodotti…';

  @override
  String maxPrice(String symbol) {
    return 'Max $symbol';
  }

  @override
  String minPrice(String symbol) {
    return 'Min $symbol';
  }

  @override
  String get newProductsSoon => 'Nuovi prodotti in arrivo';

  @override
  String get newProductsSoonBody =>
      'I venditori stanno aggiungendo i primi articoli. Torna presto.';

  @override
  String get noDeals => 'Nessuna offerta al momento';

  @override
  String get noProductsCountry =>
      'Al momento nessun prodotto viene spedito in questo Paese.';

  @override
  String get noProductsMatch => 'Nessun prodotto corrispondente';

  @override
  String get noProductsMatchBody => 'Prova un’altra parola o fascia di prezzo.';

  @override
  String get noShops => 'Ancora nessun negozio';

  @override
  String get noShopsBody => 'I venditori si stanno preparando. Torna presto.';

  @override
  String get priceCalculatingShipping => 'Calcolo della spedizione…';

  @override
  String get priceInclShipping => 'Spedizione inclusa';

  @override
  String get pricePlusShipping => '+ spedizione';

  @override
  String get priceProductOnly => 'Prezzo del prodotto · spedizione esclusa';

  @override
  String productCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count prodotti',
      one: '1 prodotto',
    );
    return '$_temp0';
  }

  @override
  String get productsLoadFailed => 'Impossibile caricare i prodotti';

  @override
  String get productsTitle => 'Prodotti';

  @override
  String get productsWord => 'prodotti';

  @override
  String get regionAmericas => 'Nord America';

  @override
  String get regionEurope => 'Europa';

  @override
  String get regionOceania => 'Oceania';

  @override
  String get regionOther => 'Altri Paesi';

  @override
  String resultsFor(String query) {
    return 'Risultati per “$query”';
  }

  @override
  String get returnPolicy => 'Politica di reso';

  @override
  String get searchAction => 'Cerca';

  @override
  String get seeAll => 'Vedi tutto';

  @override
  String get sellerCenter => 'Centro venditori';

  @override
  String get share => 'Condividi';

  @override
  String get shipsFromEurope => 'Spedito dall’Europa';

  @override
  String get shipsFromUk => 'Spedito dal Regno Unito';

  @override
  String get shopByDepartment => 'Acquista per reparto';

  @override
  String get shopTheSale => 'Vai ai saldi';

  @override
  String get shopsIntro =>
      'Venditori Kinan indipendenti. Unisci prodotti di ognuno in un solo carrello.';

  @override
  String get shopsTitle => 'Negozi';

  @override
  String get sortLabel => 'Ordina';

  @override
  String get sortNewest => 'Più recenti';

  @override
  String get sortPriceAsc => 'Prezzo: crescente';

  @override
  String get sortPriceDesc => 'Prezzo: decrescente';

  @override
  String get themeDark => 'Modalità scura';

  @override
  String get themeLight => 'Modalità chiara';

  @override
  String get todaysDeals => 'Offerte di oggi';

  @override
  String get savedAdded => 'Salvato: ti avviseremo se il prezzo scende';

  @override
  String get savedRemoved => 'Rimosso dagli articoli salvati';

  @override
  String get priceIncludingShipping => 'spedizione compresa';

  @override
  String get priceShippingIncluded => 'spedizione inclusa';

  @override
  String pieces(int count) {
    return '$count pezzi';
  }

  @override
  String onlyLeft(int count) {
    return 'Ne restano solo $count';
  }

  @override
  String get inStock => 'Disponibile';

  @override
  String photoN(int n) {
    return 'Foto $n';
  }

  @override
  String get soldBy => 'Venduto da';

  @override
  String get todaysDealEndsIn => 'Offerta di oggi · termina tra';

  @override
  String get optionLabel => 'Opzione';

  @override
  String get buyNow => 'Acquista ora';

  @override
  String get saveLabel => 'Salva';

  @override
  String get savedLabel => 'Salvato';

  @override
  String get defaultReturnPolicy =>
      'I resi sono accettati solo per articoli arrivati danneggiati o diversi dall’inserzione. Contatta l’assistenza Kinan entro 7 giorni dalla consegna, allegando foto.';

  @override
  String get aboutProduct => 'Informazioni sul prodotto';

  @override
  String get arrives => 'Arriva';

  @override
  String get shippingLabel => 'Spedizione:';

  @override
  String get shippingPriced =>
      'calcolata per il tuo indirizzo · tracciamento incluso';

  @override
  String get deliveryLabel => 'Consegna';

  @override
  String daysRange(String range) {
    return '$range giorni';
  }

  @override
  String get trackingLabel => 'Tracciamento';

  @override
  String get trackingIncluded => 'Incluso';

  @override
  String get preparingOrder => 'Preparazione dell’ordine';

  @override
  String get shippingDirectNote =>
      'Questo articolo viaggia in un pacco a parte, quindi può arrivare separatamente dagli altri.';

  @override
  String get shippingHubNote =>
      'Ogni articolo viene controllato prima della spedizione. Ricevi un numero di tracciamento appena il pacco parte.';

  @override
  String get reviewsTitle => 'Recensioni';

  @override
  String get verifiedPurchase => 'Acquisto verificato';

  @override
  String get similarProducts => 'Prodotti simili';

  @override
  String landedItemShipping(String item, String fee) {
    return 'Articolo $item + spedizione $fee';
  }

  @override
  String get arrivesInAbout => 'arriva in circa';

  @override
  String get shippingIncludedTitle => 'Spedizione inclusa';

  @override
  String get dutiesMayApply =>
      'Alla consegna la dogana del tuo Paese può richiedere dazi o IVA.';

  @override
  String get taxesIncludedNote =>
      'Dazi e tasse di importazione per il tuo Paese sono inclusi nel prezzo: nient’altro da pagare alla consegna.';

  @override
  String get priceIncludes => 'Il prezzo include';

  @override
  String get importDuty => 'dazi di importazione';

  @override
  String get customsHandlingFee => 'spese di gestione doganale';

  @override
  String get vatTax => 'IVA / tasse';

  @override
  String get nothingMoreOnDelivery => 'nient’altro da pagare alla consegna.';

  @override
  String get chargesIncludedNote =>
      'Spedizione e oneri di importazione approvati sono inclusi nel prezzo.';

  @override
  String euImportDutyNote(String fee) {
    return 'La consegna include il dazio UE ($fee): nient’altro da pagare alla consegna.';
  }

  @override
  String get mayArriveAfterChristmas => 'Potrebbe arrivare dopo Natale';

  @override
  String get arrivesBeforeChristmas => 'Arriva prima di Natale';

  @override
  String get orderBy => 'ordina entro il';

  @override
  String cartItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count articoli',
      one: '1 articolo',
    );
    return '$_temp0';
  }

  @override
  String cartShippingTo(String country) {
    return 'Spedizione: $country';
  }

  @override
  String get cartShippingLabel => 'Spedizione';

  @override
  String get cartAtCheckout => 'Al pagamento';

  @override
  String get cartTotal => 'Totale';

  @override
  String get cartPlusShipping => '+ spedizione';

  @override
  String get cartShippingIncluded => 'Incluso';

  @override
  String get cartDeliveryEstimates => 'Tempi di consegna stimati';

  @override
  String get cartWarehouseDelivery => 'Consegna tramite magazzino';

  @override
  String get cartDirectDelivery => 'Consegna diretta';

  @override
  String get cartDeliveryUnknown => 'Tempo di consegna non disponibile';

  @override
  String get cartKeepShopping => 'Continua lo shopping';

  @override
  String get cartShipsSeparately => 'Spedito separatamente';

  @override
  String get cartEmptyTitle => 'Il tuo carrello è vuoto';

  @override
  String get cartEmptyBody => 'Sfoglia i prodotti ora';

  @override
  String get cartBrowse => 'Sfoglia i prodotti';

  @override
  String cartBlocked(String country) {
    return 'Alcuni articoli non possono essere consegnati qui: $country. Rimuovili o cambia Paese per completare l’ordine.';
  }

  @override
  String get whyUnavailable =>
      'Questo prodotto non può essere spedito in questo Paese.';

  @override
  String get whyOverLimit =>
      'La consegna in questo Paese richiede più tempo di quanto consentiamo.';

  @override
  String get whyPendingVerification =>
      'Stiamo ancora verificando la consegna in questo Paese.';

  @override
  String get whyOutOfStock => 'Questo prodotto è esaurito.';

  @override
  String get whyMarketNotOpen => 'Non vendiamo ancora in questo Paese.';

  @override
  String get whyNotAvailable => 'Questo prodotto non è più disponibile.';

  @override
  String get whyVariantNotFound => 'Questa opzione non è più disponibile.';

  @override
  String get signInToKinan => 'Accedi a Kinan';

  @override
  String get createKinanAccount => 'Crea il tuo account Kinan';

  @override
  String get signInTab => 'Accedi';

  @override
  String get createAccountTab => 'Crea account';

  @override
  String get forgotPassword => 'Password dimenticata?';

  @override
  String get registerAgree =>
      'Almeno 8 caratteri. Creando un account accetti i';

  @override
  String get termsOfService => 'Termini di servizio';

  @override
  String get andWord => 'e';

  @override
  String get privacyPolicy => 'Informativa sulla privacy';

  @override
  String get fieldNameShort => 'Nome';

  @override
  String get signedInToast => 'Accesso eseguito';

  @override
  String get welcomeToast => 'Benvenuto su Kinan';

  @override
  String get orWithEmail => 'o con l’e-mail';

  @override
  String get acKinanCustomer => 'Cliente Kinan';

  @override
  String get acKinanId => 'ID Kinan';

  @override
  String get acKinanIdCopied => 'ID Kinan copiato';

  @override
  String get acYourOrders => 'I tuoi ordini';

  @override
  String get acProfileSecurity => 'Profilo e sicurezza';

  @override
  String get acYourName => 'Il tuo nome';

  @override
  String get acEmail => 'E-mail';

  @override
  String get acSaveName => 'Salva nome';

  @override
  String get acChangePassword => 'Cambia password';

  @override
  String get acCurrentPassword => 'Password attuale';

  @override
  String get acNewPassword => 'Nuova password';

  @override
  String get acPasswordHint =>
      'Almeno 8 caratteri. Qui resti connesso; gli altri dispositivi vengono disconnessi.';

  @override
  String get acPasswordChanged => 'Password modificata';

  @override
  String get acDeleteMyAccount => 'Elimina il mio account';

  @override
  String get acDeliveryAddresses => 'Indirizzi di consegna';

  @override
  String get acAddressesIntro =>
      'Scegli dove inviare i tuoi ordini. I prezzi con spedizione dipendono dall’indirizzo scelto.';

  @override
  String get acShippingHere => 'Spedizione qui';

  @override
  String get acAddAddress => '+ Aggiungi un indirizzo';

  @override
  String get acNoAddress => 'Ancora nessun indirizzo.';

  @override
  String get acRemoveAddress => 'Rimuovere questo indirizzo?';

  @override
  String get acShipsHereToast =>
      'Gli ordini saranno spediti a questo indirizzo';

  @override
  String get acEditAddress => 'Modifica indirizzo';

  @override
  String get acSaveAddress => 'Salva indirizzo';

  @override
  String get acAddressLabel => 'Nome di questo indirizzo (facoltativo)';

  @override
  String get acAddressLabelHint => 'Casa, Lavoro…';

  @override
  String get acEdit => 'Modifica';

  @override
  String get acLine1 => 'Via e numero civico';

  @override
  String get acLine2 => 'Interno, edificio (facoltativo)';

  @override
  String get acState => 'Stato / provincia (facoltativo)';

  @override
  String get acPostcode => 'CAP';

  @override
  String get acSavedShops => 'Articoli e negozi salvati';

  @override
  String get acShops => 'Negozi';

  @override
  String get acAllShops => 'Tutti i negozi Kinan';

  @override
  String get acSavedItems => 'Articoli salvati';

  @override
  String get acSavedItemsSub =>
      'Ti scriviamo quando un prezzo scende o un articolo torna disponibile';

  @override
  String get acPreferences => 'Preferenze';

  @override
  String get acLanguage => 'Lingua';

  @override
  String get acLanguageSub => 'L’app usa questa lingua.';

  @override
  String get acCurrency => 'Valuta';

  @override
  String get acCurrencySub =>
      'I prezzi sono mostrati e addebitati in questa valuta.';

  @override
  String get acAuto => 'Auto';

  @override
  String get acHelp => 'Aiuto e assistenza';

  @override
  String get acTrackOrReturn => 'Segui un ordine o chiedi un reso';

  @override
  String get acTrackOrReturnSub => 'Apri l’ordine, poi Segui il pacco o Reso';

  @override
  String get acEmailSupport => 'Assistenza via e-mail';

  @override
  String get acLegal => 'Termini e privacy';

  @override
  String get acTermsSub => 'Ordini, consegna, resi e rimborsi';

  @override
  String get acPrivacySub => 'Cosa conserviamo su di te e perché';

  @override
  String get acLegalNotice => 'Note legali';

  @override
  String get acLegalNoticeSub => 'Chi gestisce Kinan';

  @override
  String get acWantToSell => 'Vuoi vendere su Kinan?';

  @override
  String get acOpenSellerCenter => 'Apri il Centro venditori';

  @override
  String get acSaved => 'Salvato';

  @override
  String get acNothingSaved => 'Ancora nulla di salvato';

  @override
  String get acNothingSavedSub => 'Tocca Salva su un prodotto per tenerlo qui.';

  @override
  String get acSavedIntro =>
      'Ti scriviamo quando uno di questi costa meno o torna disponibile.';

  @override
  String acPriceDropped(String price) {
    return 'Prezzo sceso da $price';
  }

  @override
  String get acCancel => 'Annulla';

  @override
  String get acBackToAccount => 'Account';

  @override
  String get ordYourOrders => 'I tuoi ordini';

  @override
  String get ordEmptyTitle => 'Ancora nessun ordine';

  @override
  String get ordEmptyBody => 'Quando effettui un ordine, puoi seguirlo qui.';

  @override
  String get ordStartShopping => 'Inizia lo shopping';

  @override
  String get ordAwaitingPayment => 'Questo ordine è in attesa di pagamento.';

  @override
  String ordPlaced(String date) {
    return 'Effettuato il $date';
  }

  @override
  String get ordDiscount => 'Sconto';

  @override
  String get ordDeliveryAddress => 'Indirizzo di consegna';

  @override
  String get ordCancel => 'Annulla ordine';

  @override
  String get ordCancelConfirm =>
      'Annullare questo ordine? Se hai già pagato, sarai rimborsato.';

  @override
  String get ordCancelled => 'Ordine annullato';

  @override
  String get ordKeep => 'Mantieni ordine';

  @override
  String get journeyPaid => 'Ordine confermato';

  @override
  String get journeyPrep => 'Preparazione dell’ordine';

  @override
  String get journeyCheck => 'Controllo qualità';

  @override
  String get journeyPacked => 'Controllato e imballato';

  @override
  String get journeySent => 'Spedito, in viaggio verso di te';

  @override
  String get journeyDirect => 'In viaggio verso di te';

  @override
  String get parcelSeparate => 'Pacco separato';

  @override
  String get parcelDelivery => 'Consegna';

  @override
  String get parcelTrack => 'Segui il pacco';

  @override
  String get orderHeld => 'Conservato nel nostro magazzino';

  @override
  String get qcTitle => 'Foto dal nostro magazzino';

  @override
  String get qcWait => 'Controllo fotografico richiesto';

  @override
  String get qcAccept => 'Tutto bene, spedisci';

  @override
  String get qcProblem => 'Segnala un problema';

  @override
  String get deliveryIssue => 'Segnala un problema di consegna';

  @override
  String get parcelLate => 'Pacco in ritardo';

  @override
  String get parcelMissing => 'Risulta consegnato ma non ricevuto';

  @override
  String get parcelDamage => 'Pacco arrivato danneggiato';

  @override
  String get parcelOther => 'Altro problema di consegna';

  @override
  String get parcelAll => 'Intero ordine';

  @override
  String get orderChat => 'Messaggi';

  @override
  String get orderSupport => 'Assistenza Kinan';

  @override
  String get orderSend => 'Invia';

  @override
  String get orderReview => 'Scrivi una recensione';

  @override
  String get orderGallery => 'Dalla galleria';

  @override
  String get orderInvoice => 'Fattura (PDF)';

  @override
  String get orderSent => 'Inviato';

  @override
  String get checkoutRegion => 'Stato / provincia (facoltativo)';

  @override
  String get checkoutCoupon => 'Codice coupon (facoltativo)';

  @override
  String get ordersSelect => 'Seleziona';

  @override
  String get ordersAll => 'Seleziona tutto';

  @override
  String get ordersHide => 'Elimina';

  @override
  String get ordersConfirm =>
      'Eliminare gli ordini selezionati dall’elenco? Ricevute e registrazioni restano conservate.';

  @override
  String get ordersHidden => 'Eliminato dall’elenco';

  @override
  String get ordersStored => 'Conservato';

  @override
  String get offlineBanner => 'Sei offline';

  @override
  String get guestTrack => 'Segui l’ordine';

  @override
  String get guestRef => 'Riferimento ordine';

  @override
  String get guestInvalid =>
      'Inserisci sia il riferimento dell’ordine sia la tua e-mail.';

  @override
  String get guestNoParcel => 'Nessun pacco è ancora partito.';

  @override
  String get guestHistory => 'Cronologia dell’ordine';

  @override
  String get photoSearch => 'Cerca con una foto';

  @override
  String get assistantTitle => 'Assistente acquisti';

  @override
  String get assistantIntro =>
      'Ciao! Dimmi cosa cerchi, per esempio “un regalo per mia madre sotto i 30”, e lo troverò su KINAN.';

  @override
  String get assistantHint => 'Scrivi un messaggio';

  @override
  String get assistantSend => 'Invia';

  @override
  String get photoCamera => 'Scatta una foto';

  @override
  String get photoGallery => 'Scegli dalla galleria';

  @override
  String get photoCameraUnavailable =>
      'La fotocamera non è disponibile su questo dispositivo. Scegli una foto dalla galleria.';

  @override
  String get photoEmpty => 'Nessun prodotto corrispondente';

  @override
  String get photoUnavailable => 'Prezzo non disponibile';

  @override
  String get photoDetails => 'Vedi prodotto';

  @override
  String get reqTitle => 'Richiedi un prodotto';

  @override
  String get reqLink => 'Link del prodotto';

  @override
  String get reqName => 'Nome del prodotto (facoltativo)';

  @override
  String get reqPrice => 'Prezzo sulla pagina (¥)';

  @override
  String get reqQty => 'Quantità';

  @override
  String get reqVariant => 'Taglia, colore o opzione';

  @override
  String get reqNotes => 'Note per Kinan (facoltativo)';

  @override
  String get reqList => 'Le tue richieste';

  @override
  String get reqEmpty => 'Ancora nessuna richiesta';

  @override
  String get reqWait => 'In attesa del prezzo di Kinan';

  @override
  String get reqReady => 'Prezzo pronto';

  @override
  String get reqListed => 'Ora nel negozio';

  @override
  String get reqDeclined => 'Non disponibile';

  @override
  String get reqBuy => 'Acquista ora';

  @override
  String get recentLabel => 'Ricerche recenti';

  @override
  String get pairLabel => 'Acquistati insieme';

  @override
  String get footerCatalog => 'Catalogo';

  @override
  String get footerAbout => 'Informazioni su Kinan';

  @override
  String get footerSeller => 'Termini per i venditori';

  @override
  String get pushChoice => 'Notifiche';

  @override
  String get onboardingSkip => 'Salta';

  @override
  String get launchGoodMorning => 'Buongiorno';

  @override
  String get launchGoodAfternoon => 'Buon pomeriggio';

  @override
  String get launchGoodEvening => 'Buonasera';

  @override
  String get launchWait => 'Un momento, il negozio si sta preparando';

  @override
  String get onboardingNext => 'Avanti';

  @override
  String get onboardingStart => 'Inizia lo shopping';

  @override
  String get onboardingDdpTitle => 'Dazi inclusi, dove indicato';

  @override
  String get onboardingDdpBody =>
      'I prodotti con l’etichetta DDP mostrano al pagamento il prezzo completo: dazi e tasse inclusi, nessuna spesa alla consegna.';

  @override
  String get onboardingCartTitle => 'Un carrello, tanti negozi';

  @override
  String get onboardingCartBody =>
      'Aggiungi prodotti di venditori diversi e paga una volta sola. Raggruppiamo noi la consegna.';

  @override
  String get onboardingTrackTitle => 'Segui ogni passaggio';

  @override
  String get onboardingTrackBody =>
      'Pagato, in preparazione, spedito, consegnato: sai sempre dov’è il tuo ordine.';

  @override
  String onboardingProgress(int current, int total) {
    return 'Passaggio $current di $total';
  }

  @override
  String get signInGuestTrack => 'Segui un ordine senza accedere';

  @override
  String get reportProduct => 'Segnala questo prodotto';

  @override
  String get aiConsentTitle => 'Prima di usare l’IA';

  @override
  String get aiConsentBody =>
      'Per trovare i prodotti, Kinan invia ciò che scrivi qui e le foto che scegli a servizi di IA: OpenAI, Anthropic o Google. Non inserire dati personali. Le risposte dell’IA possono essere sbagliate.';

  @override
  String get aiConsentPrivacy => 'Leggi l’informativa sulla privacy';

  @override
  String get aiConsentAgree => 'Accetta e continua';

  @override
  String get aiNote =>
      'Le risposte dell’IA possono essere sbagliate. I messaggi vengono inviati a OpenAI, Anthropic o Google.';

  @override
  String get weeklyOffers => 'Offerte settimanali nell’app';

  @override
  String get qaTitle => 'Domande e risposte';

  @override
  String get qaHint => 'Taglia, materiale, consegna…';

  @override
  String get qaAsk => 'Chiedi';

  @override
  String get qaNote =>
      'L’assistente di Kinan risponde subito dai dettagli del prodotto; se non può, risponde presto Kinan.';

  @override
  String get qaByAssistant => 'Risposta dell’assistente di Kinan';

  @override
  String get qaByKinan => 'Risposta di Kinan';

  @override
  String get qaWaiting => 'In attesa di risposta';

  @override
  String get qaTooShort => 'Scrivi la tua domanda';

  @override
  String get emailCodeTitle => 'Conferma la tua e-mail';

  @override
  String get emailCodeSentTo => 'Abbiamo inviato un codice a';

  @override
  String get emailCodeHint =>
      'Il codice vale 10 minuti. Se non vedi l’e-mail, controlla lo spam.';

  @override
  String get emailCodeAgain => 'Invia un nuovo codice';

  @override
  String get emailCodeNew => 'Abbiamo inviato un nuovo codice';

  @override
  String get emailCodeOther => 'Usa un’altra e-mail';

  @override
  String get storedNote =>
      'Lo conserviamo e lo spediamo in una scatola con gli altri ordini in deposito.';

  @override
  String get storedShip => 'Spedisci ora i miei ordini in deposito';

  @override
  String storedShipped(String count) {
    return 'Ordini in deposito spediti insieme: $count';
  }

  @override
  String get homeHeroTitle => 'Tutti i negozi in un solo carrello';

  @override
  String get homeHeroBody =>
      'Ordina da venditori diversi e paga una volta sola. Riuniamo il tuo ordine e tu segui ogni passaggio.';

  @override
  String get homeStart => 'Inizia lo shopping';

  @override
  String get homePriceTitle => 'Vedi il costo di spedizione prima di pagare';

  @override
  String get homePriceBody =>
      'I prodotti con il marchio DDP includono dazi e tasse: niente da pagare alla consegna.';

  @override
  String get homeCartTitle => 'Un carrello per tanti negozi';

  @override
  String get homeCartBody =>
      'Paghi una volta sola e noi riuniamo i tuoi pacchi.';

  @override
  String get homeTrackTitle => 'Segui ogni passaggio';

  @override
  String get homeTrackBody => 'Dal pagamento fino a casa tua.';

  @override
  String get savedUndo => 'Annulla';

  @override
  String get savedPriceDropped => 'Prezzo sceso';

  @override
  String savedCheaperBy(String amount) {
    return 'È sceso di $amount da quando lo hai salvato';
  }

  @override
  String get savedEmailWhenBack => 'Ti scriviamo quando torna';

  @override
  String get savedRemoveLabel => 'Rimuovi dagli articoli salvati';
}
