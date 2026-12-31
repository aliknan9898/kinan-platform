// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'seller_localizations.dart';

// ignore_for_file: type=lint

/// The translations for French (`fr`).
class SellerLocalizationsFr extends SellerLocalizations {
  SellerLocalizationsFr([String locale = 'fr']) : super(locale);

  @override
  String get configError => 'Cette version a une configuration invalide. Contactez l’assistance.';

  @override
  String get parcelTitle => 'Colis';

  @override
  String get deadlineTitle => 'Date limite de paiement';

  @override
  String get trackingCollectedByCarrier => 'Pris en charge par le transporteur';

  @override
  String get trackingDepartedFromOrigin => 'Parti du lieu d’origine';

  @override
  String get trackingArrivedAtDestination => 'Arrivé à destination';

  @override
  String get trackingOutForDelivery => 'En cours de livraison';

  @override
  String get trackingReadyForPickup => 'Prêt à être retiré';

  @override
  String get trackingDeliveryAttemptUnsuccessful => 'Tentative de livraison infructueuse';

  @override
  String get trackingReturningToSender => 'Retour à l’expéditeur';

  @override
  String get trackingShipmentUpdate => 'Mise à jour de l’expédition';

  @override
  String get shopActive => 'active';

  @override
  String get shopPaused => 'en pause';

  @override
  String get shopPending => 'en attente';

  @override
  String get shopSuspended => 'suspendue';

  @override
  String get supplierIssue => 'Kinan règle un problème fournisseur sur cette commande ; vous n’avez rien à faire';

  @override
  String get hideSelected => 'Retirer les commandes sélectionnées de votre liste ? Kinan conserve les données.';

  @override
  String get pickPage => 'Sélectionner la page';

  @override
  String get bulkWarning =>
      'Retirer les produits sélectionnés ? Les acheteurs ne les verront plus. Les commandes passées ne changent pas. Les annonces eBay liées peuvent aussi prendre fin.';

  @override
  String get supplierNotice => 'Connectez votre compte fournisseur';

  @override
  String get supplierRenew => 'Renouvelez la connexion à votre fournisseur';

  @override
  String get ebayNotice => 'Vendre sur eBay';

  @override
  String get websiteOnlyNotice => 'Géré sur le site de l’Espace vendeur.';

  @override
  String get historySales => 'Ventes';

  @override
  String get historyFee => 'Commission Kinan';

  @override
  String get historyRefund => 'Remboursement';

  @override
  String get historyNet => 'Vous gagnez';

  @override
  String get historyEmpty => 'Aucun revenu pour l’instant.';

  @override
  String get appTitle => 'Kinan Seller';

  @override
  String get brandSeller => 'Vendeur';

  @override
  String get navDashboard => 'Tableau de bord';

  @override
  String get navHome => 'Accueil';

  @override
  String get navProducts => 'Produits';

  @override
  String get navAdd => 'Ajouter';

  @override
  String get navOrders => 'Commandes';

  @override
  String get navEarnings => 'Revenus';

  @override
  String get navAccount => 'Compte';

  @override
  String get signInTitle => 'Connectez-vous pour vendre sur Kinan';

  @override
  String get signInHint =>
      'Vous achetez déjà sur Kinan ? Vous pouvez utiliser le même e-mail ou Gmail ; votre boutique est un compte distinct.';

  @override
  String get email => 'E-mail';

  @override
  String get password => 'Mot de passe';

  @override
  String get signIn => 'Se connecter';

  @override
  String get forgotPassword => 'Mot de passe oublié ?';

  @override
  String get openShop => 'Ouvrir une boutique';

  @override
  String get openShopHint =>
      'Les nouvelles boutiques s’ouvrent sur le site : Kinan vérifie chaque nouveau vendeur avant toute publication.';

  @override
  String get notSeller => 'Ce n’est pas un compte vendeur. Les clients achètent dans la boutique Kinan.';

  @override
  String get goToStore => 'Aller à la boutique Kinan';

  @override
  String get npTitle => 'Choisissez votre mot de passe';

  @override
  String get npBody =>
      'Vous vous êtes connecté avec un mot de passe temporaire. Choisissez-en un nouveau (au moins 10 caractères) pour ouvrir votre boutique.';

  @override
  String get npCurrent => 'Mot de passe temporaire';

  @override
  String get npNew => 'Nouveau mot de passe';

  @override
  String get npAgain => 'Nouveau mot de passe, encore une fois';

  @override
  String get npMismatch => 'Les deux nouveaux mots de passe ne sont pas identiques';

  @override
  String get npShort => 'Au moins 10 caractères';

  @override
  String get npSave => 'Enregistrer et continuer';

  @override
  String get npSaved => 'Mot de passe enregistré';

  @override
  String get termsTitle => 'Veuillez accepter les Conditions vendeur';

  @override
  String termsBody(String version) {
    return 'Pour continuer à vendre sur Kinan, lisez et acceptez les Conditions vendeur en vigueur (version $version). Elles expliquent ce que vous pouvez vendre, le fonctionnement des commandes, de la commission et des versements, et vos droits.';
  }

  @override
  String get termsCheck =>
      'J’ai lu et j’accepte les Conditions vendeur et la Politique de confidentialité, et je confirme que je ne vendrai que des produits légaux, sûrs et authentiques.';

  @override
  String get termsRead => 'Lire les Conditions vendeur';

  @override
  String get privacyRead => 'Lire la Politique de confidentialité';

  @override
  String get termsAccept => 'Accepter et continuer';

  @override
  String get termsTick => 'Cochez la case pour accepter les Conditions vendeur';

  @override
  String get verifyReviewTitle => 'Votre demande est en cours d’examen';

  @override
  String get verifyReviewBody =>
      'Kinan vérifie vos informations et documents, en général sous 1 à 2 jours ouvrés. Nous vous écrirons et vous pourrez ajouter des produits dès que votre boutique sera approuvée.';

  @override
  String get verifyTitle => 'Confirmez votre identité';

  @override
  String get verifyBody =>
      'Pour la sécurité des clients, chaque vendeur confirme son identité avant d’ouvrir une boutique. Cela prend environ 3 minutes.';

  @override
  String get verifyRejected => 'Veuillez corriger votre demande';

  @override
  String get verifyOnWeb => 'Vérifier sur le site';

  @override
  String get checkAgain => 'Vérifier à nouveau';

  @override
  String get bannerPaused => 'Votre boutique est en pause';

  @override
  String get bannerPausedBody =>
      'Kinan a désactivé votre boutique pour le moment : vos produits sont masqués aux acheteurs. Vos commandes et revenus sont en sécurité. Contactez l’assistance Kinan pour la réactiver.';

  @override
  String get bannerSuspended => 'Votre boutique est suspendue';

  @override
  String get bannerSuspendedBody => 'Vos produits sont masqués aux acheteurs. Contactez l’assistance Kinan pour en savoir plus.';

  @override
  String hello(String name) {
    return 'Bonjour, $name';
  }

  @override
  String get helloSub => 'Voici ce qui demande votre attention aujourd’hui.';

  @override
  String get kpiLive => 'Produits en ligne';

  @override
  String get kpiReview => 'En vérification';

  @override
  String get kpiChanges => 'À modifier';

  @override
  String get kpiOrders => 'Commandes';

  @override
  String get kpiAvailable => 'Disponible au versement';

  @override
  String get kpiOnTheWay => 'En route';

  @override
  String get attention => 'À traiter';

  @override
  String attnOpen(int count) {
    return '$count en cours';
  }

  @override
  String get attnNone => 'Rien ne vous attend pour le moment.';

  @override
  String get attnPay => 'Commandes en attente de votre paiement au fournisseur';

  @override
  String get attnProblems => 'Commandes avec un problème d’achat';

  @override
  String get attnRejected => 'Produits à modifier';

  @override
  String get attnUnavailable => 'Produits indisponibles chez le fournisseur';

  @override
  String get attnSync => 'Produits dont la dernière mise à jour du prix ou du stock a échoué';

  @override
  String get attnPreparing => 'Commandes en préparation';

  @override
  String get attnReview => 'Produits en vérification';

  @override
  String attnMoney(String amount) {
    return 'Argent disponible au retrait : $amount';
  }

  @override
  String get withdraw => 'Retirer';

  @override
  String get recentOrders => 'Commandes récentes';

  @override
  String get seeAll => 'Tout voir';

  @override
  String get noOrdersYet => 'Aucune commande pour l’instant. Dès que des acheteurs commandent vos produits, elles apparaissent ici.';

  @override
  String get productsTitle => 'Produits';

  @override
  String get fAll => 'Tout';

  @override
  String get fLive => 'En ligne';

  @override
  String get fReview => 'En vérification';

  @override
  String get fChanges => 'À modifier';

  @override
  String get fPaused => 'En pause';

  @override
  String get stUnavailable => 'Indisponible chez le fournisseur';

  @override
  String options(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count options', one: '1 option');
    return '$_temp0';
  }

  @override
  String kinanNote(String note) {
    return 'Note de Kinan : $note';
  }

  @override
  String get pause => 'Mettre en pause';

  @override
  String get goLive => 'Mettre en ligne';

  @override
  String get removeProduct => 'Retirer de la boutique';

  @override
  String get productLive => 'Le produit est en ligne';

  @override
  String get productPaused => 'Produit mis en pause';

  @override
  String get removeConfirm =>
      'Retirer ce produit de votre boutique ? Les acheteurs ne le verront plus ; les commandes passées ne changent pas.';

  @override
  String get removed => 'Produit retiré';

  @override
  String get cancel => 'Annuler';

  @override
  String get kinanCatalogue => 'Catalogue Kinan · expédié par Kinan';

  @override
  String get productsEmpty => 'Aucun produit pour l’instant';

  @override
  String get productsEmptyFiltered => 'Rien dans cette liste';

  @override
  String get productsReviewNote =>
      'Les nouveaux produits et les changements de titre, description ou photos sont vérifiés par Kinan avant d’être visibles. Les changements de prix sont immédiats.';

  @override
  String get previous => 'Précédent';

  @override
  String get next => 'Suivant';

  @override
  String pageOf(int page, int pages) {
    return 'Page $page / $pages';
  }

  @override
  String get ordersTitle => 'Commandes';

  @override
  String get ordersPrivacy => 'Les noms et adresses des acheteurs restent privés. Kinan se charge de la livraison.';

  @override
  String get ordersEmpty => 'Aucune commande pour l’instant';

  @override
  String get ordersEmptyBody => 'Les commandes payées de vos produits apparaissent ici.';

  @override
  String get noOpenOrders => 'Aucune commande en cours';

  @override
  String get cancelledOrders => 'Commandes annulées';

  @override
  String supplierStatus(String status) {
    return 'Fournisseur : $status';
  }

  @override
  String items(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count articles', one: '1 article');
    return '$_temp0';
  }

  @override
  String get earningsTitle => 'Revenus';

  @override
  String get eOnTheWay => 'En route (commande pas encore livrée)';

  @override
  String get eAvailable => 'Disponible au retrait';

  @override
  String get eInProgress => 'Retrait en cours';

  @override
  String get eWithdrawn => 'Retiré';

  @override
  String get flowOnTheWay => 'En route';

  @override
  String get flowOnTheWayBody => 'Commande payée, pas encore livrée';

  @override
  String get flowAvailable => 'Disponible';

  @override
  String get flowAvailableBody => 'Livrée et délai de retour terminé';

  @override
  String get flowInProgress => 'Retrait en cours';

  @override
  String get flowInProgressBody => 'Vous avez demandé un versement ; Kinan l’envoie';

  @override
  String get flowWithdrawn => 'Retiré';

  @override
  String get flowWithdrawnBody => 'Envoyé sur votre compte de versement';

  @override
  String get payoutsTitle => 'Versements';

  @override
  String get psRequested => 'Demandé';

  @override
  String get psProcessing => 'Envoi en cours';

  @override
  String get psPaid => 'Envoyé';

  @override
  String get psDeclined => 'Refusé';

  @override
  String get entriesTitle => 'Revenus récents';

  @override
  String get esPending => 'En route';

  @override
  String get esPayable => 'Disponible';

  @override
  String get esPaid => 'Versé';

  @override
  String get payoutsOnWeb => 'Les comptes de versement et les retraits se gèrent dans l’Espace vendeur sur le site.';

  @override
  String get openPayouts => 'Ouvrir les versements sur le site';

  @override
  String get accountTitle => 'Compte';

  @override
  String get language => 'Langue';

  @override
  String get theme => 'Thème';

  @override
  String get themeSystem => 'Système';

  @override
  String get themeLight => 'Clair';

  @override
  String get themeDark => 'Sombre';

  @override
  String get openSellerCenter => 'Ouvrir l’Espace vendeur sur le site';

  @override
  String get sellerTerms => 'Conditions vendeur';

  @override
  String get privacy => 'Politique de confidentialité';

  @override
  String get signOut => 'Se déconnecter';

  @override
  String get retry => 'Réessayer';

  @override
  String get shopSettings => 'Réglages de la boutique';

  @override
  String get shopName => 'Nom de la boutique';

  @override
  String get shopNameRequired => 'Saisissez le nom de votre boutique';

  @override
  String get shopDescription => 'Description de la boutique';

  @override
  String get shopDescriptionHint => 'Ce que vous vendez et pourquoi les clients vont l’adorer';

  @override
  String get returnPolicy => 'Politique de retour';

  @override
  String get returnPolicyNote =>
      'Affiché sur la page de votre boutique et sur chaque produit. Restez clair : les retours internationaux coûtent cher.';

  @override
  String get defaultMarkup => 'Majoration par défaut sur le coût fournisseur (%)';

  @override
  String get markupInvalid => 'Saisissez une majoration de 0 à 500';

  @override
  String get save => 'Enregistrer';

  @override
  String get settingsSaved => 'Réglages enregistrés';

  @override
  String commissionLine(String profit, String price, String status) {
    return 'Commission : $profit % du bénéfice ($price % du prix pour les produits que vous expédiez vous-même) · Statut : $status';
  }

  @override
  String get shopMediaOnWeb => 'Le logo, la couverture et les sections de la boutique se modifient dans l’Espace vendeur sur le site.';

  @override
  String get yourShopInKinan => 'Votre boutique dans Kinan Shop';

  @override
  String get yourShopInKinanBody => 'Voyez votre boutique comme vos clients.';

  @override
  String get viewShop => 'Voir la boutique';

  @override
  String get displayPrefs => 'Préférences d’affichage';

  @override
  String get statsTitle => '30 derniers jours';

  @override
  String statsLine(int views, int orders, String revenue) {
    return '$views vues · $orders commandes · $revenue';
  }

  @override
  String get statProduct => 'Produit';

  @override
  String get statViews => 'Vues';

  @override
  String get statOrders => 'Commandes';

  @override
  String get statConversion => 'Conversion';

  @override
  String get statsEmpty => 'Les vues de vos produits apparaîtront ici.';

  @override
  String get statsChartLabel => 'Vues par jour';

  @override
  String get removeFromList => 'Retirer de ma liste';

  @override
  String get removedFromList => 'Retiré de votre liste';

  @override
  String get removeAllCancelled => 'Retirer toutes les commandes annulées de ma liste';

  @override
  String get removeAllCancelledConfirm =>
      'Retirer toutes les commandes annulées de votre liste ? Kinan conserve ses données ; elles ne s’afficheront simplement plus ici.';

  @override
  String removedCount(int count) {
    return '$count retirées de votre liste';
  }

  @override
  String get statementTitle => 'Relevé de compte';

  @override
  String get statementBody =>
      'Un PDF de vos ventes, de la commission Kinan, des remboursements et des retraits sur une période, avec votre solde.';

  @override
  String get periodThisMonth => 'Ce mois-ci';

  @override
  String get periodLastMonth => 'Le mois dernier';

  @override
  String get periodLast3Months => '3 derniers mois';

  @override
  String get periodThisYear => 'Cette année';

  @override
  String get dateFrom => 'De';

  @override
  String get dateTo => 'À';

  @override
  String get downloadPdf => 'Télécharger le PDF';

  @override
  String get statementFailed => 'Impossible de créer le relevé';

  @override
  String get statementDates => 'La date de début est après la date de fin';

  @override
  String get messages => 'Messages';

  @override
  String get send => 'Envoyer';

  @override
  String get you => 'Vous';

  @override
  String get writeToCustomer => 'Écrire au client';

  @override
  String get noOrderMessages => 'Aucun message pour l’instant. Les clients peuvent vous écrire au sujet de cette commande.';

  @override
  String get editPrices => 'Modifier les prix';

  @override
  String get changePrice => 'Changer le prix';

  @override
  String get prices => 'Prix';

  @override
  String get markup => 'Majoration';

  @override
  String get applyToAll => 'Appliquer à tout';

  @override
  String get supplierCost => 'Coût fournisseur';

  @override
  String get kinanPrice => 'Prix Kinan';

  @override
  String get stock => 'Stock';

  @override
  String get standardOption => 'Standard';

  @override
  String yourPrice(String currency) {
    return 'Votre prix ($currency)';
  }

  @override
  String marginNote(String pct, String rate, String currency) {
    return 'La marge est avant la commission Kinan ($pct % du bénéfice). Coût calculé avec ¥$rate = 1 $currency.';
  }

  @override
  String get everyOptionNeedsPrice => 'Chaque option doit avoir un prix.';

  @override
  String priceAboveKinan(String price) {
    return 'Le prix doit être supérieur au prix Kinan ($price)';
  }

  @override
  String get saveChanges => 'Enregistrer les modifications';

  @override
  String get pricesUpdated => 'Prix mis à jour';

  @override
  String get pricesGoLive =>
      'Les changements de prix sont immédiats. Modifier le titre, la description ou les photos renvoie le produit en vérification.';

  @override
  String get refreshCostStock => 'Actualiser le coût et le stock';

  @override
  String get costStockUpdated => 'Coût et stock mis à jour';

  @override
  String get editDetailsOnWeb => 'Modifier le titre, la description et les photos sur le site';

  @override
  String get kinanCatalogTitle => 'Catalogue Kinan';

  @override
  String catalogIntro(int count) {
    return '$count produits prêts à vendre. Vous payez le prix Kinan seulement quand un client achète ; votre bénéfice = votre prix − le prix Kinan − la commission Kinan. La livraison s’ajoute au paiement.';
  }

  @override
  String get searchProducts => 'Rechercher des produits';

  @override
  String get search => 'Rechercher';

  @override
  String get allDepartments => 'Tous les rayons';

  @override
  String get nothingFound => 'Aucun résultat';

  @override
  String get catalogEmptyHint => 'Essayez un autre mot ou rayon.';

  @override
  String get priceFrom => '(à partir de)';

  @override
  String deliveryDays(int days) {
    return 'livraison $days jours';
  }

  @override
  String get inYourShop => 'Dans votre boutique';

  @override
  String get addToMyShop => 'Ajouter à ma boutique';

  @override
  String get addedToShop => 'Ajouté à votre boutique ; il est en ligne';

  @override
  String get otherStoresSelling => 'Autres boutiques vendant ce produit';

  @override
  String get youCanStillAdd => 'Vous pouvez quand même l’ajouter et fixer votre prix.';

  @override
  String get yourProfit => 'Votre bénéfice*';

  @override
  String profitNote(String pct) {
    return '*Avant la commission Kinan : $pct % de ce bénéfice.';
  }

  @override
  String deliveryToCustomer(int days) {
    return 'Livraison au client : environ $days jours.';
  }

  @override
  String get addManually => 'Ajouter un produit manuellement';

  @override
  String get editProduct => 'Modifier le produit';

  @override
  String get shopNotActiveForProducts => 'Votre boutique doit être approuvée avant d’ajouter des produits.';

  @override
  String get photoLinkHttps => 'Les liens des photos doivent commencer par https://';

  @override
  String get upToSixPhotos => '6 photos maximum';

  @override
  String get enterTitle => 'Saisissez un titre de produit';

  @override
  String get addOnePhoto => 'Ajoutez au moins une photo';

  @override
  String get chooseCategory => 'Choisissez une catégorie';

  @override
  String get invalidWeight => 'Poids invalide';

  @override
  String enterPriceFor(String name) {
    return 'Saisissez un prix pour $name';
  }

  @override
  String optionNumber(int n) {
    return 'option $n';
  }

  @override
  String get nameEveryOption => 'Donnez un nom à chaque option (ex. taille ou couleur)';

  @override
  String get invalidStock => 'Stock invalide';

  @override
  String get invalidCost => 'Coût invalide';

  @override
  String get sentForReview => 'Envoyé à Kinan pour vérification';

  @override
  String get saved => 'Enregistré';

  @override
  String aliexpressShipsDirect(String days, String currency) {
    return 'Expédié directement d’AliExpress au client (environ $days jours). Le coût est en $currency.';
  }

  @override
  String get taobaoShipsWarehouse =>
      'Expédié à l’entrepôt Kinan en Chine, contrôlé, puis envoyé au client avec ses autres articles. Le coût est en CNY (¥).';

  @override
  String get whereFrom => 'D’où vient-il ?';

  @override
  String get taobao => 'Taobao';

  @override
  String get supplierPlatform => 'Plateforme fournisseur';

  @override
  String get aliexpress => 'AliExpress';

  @override
  String get aliexpressLink => 'Lien AliExpress';

  @override
  String get taobaoLink => 'Lien Taobao / Tmall';

  @override
  String get supplierLink => 'Lien du fournisseur';

  @override
  String get pasteProductLink => 'Collez le lien du produit ou le texte de partage';

  @override
  String get onlyKinanSeesLink => 'Seul Kinan le voit ; nous l’utilisons pour acheter l’article quand il se vend.';

  @override
  String get titleForCustomers => 'Titre (visible par les clients)';

  @override
  String get photos => 'Photos';

  @override
  String get photosHint => '6 maximum. Utilisez vos propres photos ou des photos dont vous avez les droits.';

  @override
  String get noPhotosYet => 'Aucune photo pour l’instant';

  @override
  String get removePhoto => 'Retirer la photo';

  @override
  String get photoLinkHint => 'https://… lien de la photo';

  @override
  String get addPhotoLink => 'Ajouter une photo';

  @override
  String get photoRights => 'Ajoutez un lien de photo (https). L’ajout depuis le téléphone se fait sur le site pour le moment.';

  @override
  String get optionsAndPrices => 'Options et prix';

  @override
  String get optionsHint => 'Une ligne par taille ou couleur. Votre coût est facultatif et privé ; il aide Kinan à vérifier votre marge.';

  @override
  String get addOption => '+ Ajouter une option';

  @override
  String get category => 'Catégorie';

  @override
  String get choose => 'Choisir…';

  @override
  String get weightPerItem => 'Poids par article (kg)';

  @override
  String get weightHint => 'Sert à calculer la livraison. Laissez vide pour utiliser 0,5 kg.';

  @override
  String get description => 'Description';

  @override
  String get searchKeywords => 'Mots-clés de recherche';

  @override
  String get keywordsHint => 'Séparez-les par des virgules. Les clients qui cherchent ces mots trouvent votre produit.';

  @override
  String get arabicTitleDescription => 'Titre et description en arabe (facultatif)';

  @override
  String get arabicHint =>
      'Laissez vide et Kinan traduit votre produit en arabe automatiquement. Rédigez-le vous-même pour un meilleur résultat.';

  @override
  String get arabicTitle => 'Titre en arabe';

  @override
  String get arabicDescription => 'Description en arabe';

  @override
  String get submitForReview => 'Envoyer pour vérification';

  @override
  String get kinanReviewsNew => 'Kinan vérifie les nouveaux produits avant que les clients les voient.';

  @override
  String get cost => 'Coût';

  @override
  String get option => 'Option';

  @override
  String get optional => '(facultatif)';

  @override
  String get optionHint => 'ex. Noir / XL';

  @override
  String get removeOption => 'Retirer l’option';

  @override
  String get price => 'Prix';

  @override
  String get optShort => 'facult.';

  @override
  String get editDetails => 'Modifier le titre, la description et les photos';

  @override
  String get slAwaitingPayment => 'En attente de paiement';

  @override
  String get slPaid => 'Payé';

  @override
  String get slPreparingYourOrder => 'Préparation de votre commande';

  @override
  String get slQualityCheck => 'Contrôle qualité';

  @override
  String get slReadyToShip => 'Prêt à expédier';

  @override
  String get slShipped => 'Expédié';

  @override
  String get slDelivered => 'Livré';

  @override
  String get slCancelled => 'Annulé';

  @override
  String get slRefunded => 'Remboursé';

  @override
  String get slNeedsAttention => 'À traiter';

  @override
  String get slKinanIsOrderingIt => 'Kinan le commande';

  @override
  String get slOrderedByKinan => 'Commandé par Kinan';

  @override
  String get slBeingPrepared => 'En préparation';

  @override
  String get slShippedToTheCustomer => 'Expédié au client';

  @override
  String get slKinanIsReplacingTheSupplierOrder => 'Kinan remplace la commande fournisseur';

  @override
  String get slToBuyManuallyFromTheSupplier => 'À acheter manuellement chez le fournisseur';

  @override
  String get slBoughtWaitingForSupplierShipment => 'Acheté, en attente d’expédition du fournisseur';

  @override
  String get slSubmitting => 'Envoi en cours';

  @override
  String get slBeingCreated => 'Création en cours';

  @override
  String get slAwaitingSellerPayment => 'En attente du paiement du vendeur';

  @override
  String get slPaidAwaitingSupplierShipment => 'Payé, en attente d’expédition du fournisseur';

  @override
  String get slShippedToWarehouse => 'Expédié à l’entrepôt';

  @override
  String get slClosed => 'Fermé';

  @override
  String get slCreationFailed => 'Échec de la création';

  @override
  String get slToOrderOnAliexpress => 'À commander sur AliExpress';

  @override
  String get slOrderedPayItOnAliexpress => 'Commandé, à payer sur AliExpress';

  @override
  String get slPaidAliexpressPreparing => 'Payé, AliExpress prépare';

  @override
  String get slCancelledOnAliexpress => 'Annulé sur AliExpress';

  @override
  String get slToOrderOnCj => 'À commander sur CJ';

  @override
  String get slCreatedOnCjWaitingForPayment => 'Créé sur CJ, en attente de paiement';

  @override
  String get slPaidCjIsPreparingIt => 'Payé, CJ le prépare';

  @override
  String get slCancelledOnCj => 'Annulé sur CJ';

  @override
  String get slToOrderOnBanggood => 'À commander sur Banggood';

  @override
  String get slCreatedOnBanggoodPayItOnBanggoodComApiorderlist => 'Créé sur Banggood ; à payer sur banggood.com → ApiOrderList';

  @override
  String get slPaidBanggoodIsPreparingIt => 'Payé, Banggood le prépare';

  @override
  String get slCancelledOnBanggood => 'Annulé sur Banggood';

  @override
  String get slKinanIsHandlingIt => 'Kinan s’en occupe';

  @override
  String get addProduct => 'Ajouter un produit';

  @override
  String orderCost(String cost) {
    return 'coût ¥$cost';
  }

  @override
  String get openKinanShop => 'Kinan Shop';

  @override
  String get continueWithGoogle => 'Continuer avec Google';

  @override
  String get googleWaiting => 'Terminez la connexion avec Google dans le navigateur. Vous reviendrez ici automatiquement.';

  @override
  String get orEmail => 'Ou avec e-mail et mot de passe';

  @override
  String get googleExpired => 'Le lien de connexion a expiré. Veuillez réessayer.';

  @override
  String get googleNoSeller => 'Ce compte Google n’a pas encore de compte vendeur. Ouvrez d’abord une boutique sur le site.';

  @override
  String kinanCommissionLine(String pct, String amount) {
    return 'Commission Kinan ($pct %) : $amount';
  }

  @override
  String get netProfitLabel => 'Votre bénéfice net par vente (estimation)';

  @override
  String get navMore => 'Plus';

  @override
  String get orderPrivacyNote =>
      'Adresse de l’entrepôt uniquement ; le nom et l’adresse de l’acheteur ne vous sont jamais communiqués. Les colis fournisseurs vont à l’entrepôt de Kinan.';

  @override
  String get addFromLink => 'Ajouter depuis un lien produit';

  @override
  String get productLink => 'Lien du produit';

  @override
  String get linkSuppliers => 'Kinan, Taobao, Tmall, AliExpress, CJdropshipping, Banggood ou la page d’une autre boutique.';

  @override
  String get getProductDetails => 'Obtenir les détails du produit';

  @override
  String get pasteValidLink => 'Collez un lien de produit valide.';

  @override
  String get pasteKinanProductPage => 'Collez le lien d’une page produit de kinan.shop.';

  @override
  String get kinanNotForResale => 'Ce produit Kinan n’est pas disponible à la revente.';

  @override
  String get supplierImportOff => 'L’import depuis les fournisseurs est désactivé pour ce compte.';

  @override
  String get supplierUnavailable => 'La connexion au fournisseur est indisponible.';

  @override
  String get alreadyHaveProduct => 'Vous avez déjà ce produit — ouverture en cours';

  @override
  String get sourcePrice => 'Prix d’origine';

  @override
  String get continueManually => 'Continuer avec le formulaire manuel';

  @override
  String get searchToAdd => 'Ou cherchez des produits à ajouter';

  @override
  String get searchToAddHint => 'Mots-clés, p. ex. lampe de bureau';

  @override
  String get editBeforePublishing => 'Modifier avant de publier';

  @override
  String shipsFromWarehouse(String name) {
    return 'Expédié depuis l’entrepôt $name';
  }

  @override
  String get clearTitleHint =>
      'Écrivez un titre anglais clair. Les titres des fournisseurs sont souvent en chinois et remplis de mots-clés.';

  @override
  String get noSupplierPhotos =>
      'Cet article vient du catalogue général du fournisseur : ses photos d’origine ne peuvent pas être utilisées. Ajoutez vos propres photos, sinon les acheteurs ne verront pas le produit.';

  @override
  String get ownPhotoLinks => 'Vos propres photos (un lien https par ligne, affichées en premier)';

  @override
  String get ownPhotosConfirm => 'Ces photos m’appartiennent ou j’ai l’autorisation de les utiliser.';

  @override
  String get confirmPhotoRights => 'Confirmez que les photos vous appartiennent ou retirez-les.';

  @override
  String get addOwnPhoto => 'Ajoutez au moins une photo à vous pour ce produit.';

  @override
  String get marginLabel => 'Marge';

  @override
  String get uploadSpreadsheet => 'Importer une feuille de calcul';

  @override
  String get csvIntro => 'Beaucoup de produits à la fois depuis Excel ou Google Sheets (enregistrés en CSV).';

  @override
  String get csvColumns =>
      'Colonnes : title, price, stock, option, cost_cny, category, weight_kg, source_link, image_urls, description. Les lignes au même titre forment un seul produit avec des options. Laissez le prix vide pour appliquer votre marge à cost_cny.';

  @override
  String get csvTemplate => 'Télécharger le modèle';

  @override
  String get csvChoose => 'Choisir un fichier CSV';

  @override
  String get csvNoRows => 'Aucune ligne trouvée. Vérifiez que la première ligne contient les noms des colonnes.';

  @override
  String csvTooMany(String max) {
    return 'Jusqu’à $max lignes à la fois. Divisez le fichier et importez les parties une par une.';
  }

  @override
  String get csvNotText =>
      'Impossible de lire ce fichier. Enregistrez la feuille en CSV (UTF-8), 2 Mo au maximum, puis choisissez-la à nouveau.';

  @override
  String csvFound(String name, String rows, String products) {
    return '$name : lignes : $rows, produits : $products';
  }

  @override
  String get csvUnsure =>
      'Aucune réponse n’est revenue : certains produits ont peut-être été ajoutés. Vérifiez vos produits avant de renvoyer le fichier.';

  @override
  String csvCreated(String count) {
    return 'Produits envoyés en vérification : $count';
  }

  @override
  String csvFailed(String count) {
    return 'Produits avec des problèmes : $count';
  }

  @override
  String csvRow(String row, String title, String error) {
    return 'Ligne $row, $title : $error';
  }

  @override
  String get linkBandTitle => 'Ajouter un produit';

  @override
  String get linkBandBody => 'Collez un lien et Kinan remplit les photos et les détails pour vous.';
}
