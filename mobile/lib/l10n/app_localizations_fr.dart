// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for French (`fr`).
class AppLocalizationsFr extends AppLocalizations {
  AppLocalizationsFr([String locale = 'fr']) : super(locale);

  @override
  String get appTitle => 'Kinan Shop';

  @override
  String get homeGuestGreeting => 'Parcourez librement, sans compte.';

  @override
  String homeSignedInGreeting(String name) {
    return 'Connecté en tant que $name';
  }

  @override
  String get homeExpired =>
      'Votre session a pris fin. Reconnectez-vous au moment de payer ; vous pouvez continuer à parcourir la boutique.';

  @override
  String get accountTitle => 'Compte';

  @override
  String get signOut => 'Se déconnecter';

  @override
  String get deleteAccountEntry => 'Supprimer le compte';

  @override
  String get deleteTitle => 'Supprimer votre compte';

  @override
  String get deleteIntro =>
      'La suppression de votre compte est définitive. Elle ne peut pas être annulée.';

  @override
  String get deleteRemovedHeading => 'Supprimé immédiatement';

  @override
  String get deleteRemovedProfile =>
      'Votre profil : nom, adresse e-mail et numéro de téléphone';

  @override
  String get deleteRemovedAddresses => 'Vos adresses de livraison enregistrées';

  @override
  String get deleteRemovedSignIn =>
      'Vos sessions de connexion et le lien avec Apple ou Google';

  @override
  String get deleteRemovedCards => 'Cartes de paiement enregistrées';

  @override
  String get deleteRemovedOther =>
      'Votre liste d’envies, votre panier, vos réglages de notifications et tout ce que cette application conserve sur ce téléphone';

  @override
  String get deleteRemovedReviews =>
      'Les avis que vous avez écrits restent sur les produits, au nom de « Client Kinan »';

  @override
  String get deleteKeptHeading => 'Conservé car la loi britannique l’exige';

  @override
  String get deleteKeptBody =>
      'Les données des commandes et paiements terminés, y compris les informations de livraison, sont conservées aussi longtemps que l’exige la loi fiscale et comptable britannique (6 ans en général). Elles ne sont plus liées à un compte auquel vous pouvez vous connecter et servent uniquement à respecter des obligations légales, comme les registres HMRC, les remboursements et la prévention de la fraude.';

  @override
  String get deleteChecking => 'Vérification de votre compte…';

  @override
  String get deleteCheckFailed =>
      'Nous n’avons pas pu vérifier votre compte. Vérifiez votre connexion et réessayez.';

  @override
  String get retry => 'Réessayer';

  @override
  String deleteBlockedOrders(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Vous avez $count commandes en route.',
      one: 'Vous avez 1 commande en route.',
    );
    return '$_temp0 Vous pourrez supprimer le compte une fois qu’elles seront livrées ou annulées.';
  }

  @override
  String get deleteBlockedReturns =>
      'Vous avez un retour en cours. Vous pourrez supprimer le compte une fois qu’il sera terminé.';

  @override
  String deleteRefundBalanceNotice(String amount) {
    return 'Il vous reste un solde de remboursement de $amount. Il sera perdu à la suppression du compte.';
  }

  @override
  String get deleteRefundBalanceForfeit =>
      'Je renonce à mon solde de remboursement';

  @override
  String get deleteUnderstand =>
      'Je comprends que mon compte sera supprimé définitivement';

  @override
  String get deletePasswordLabel => 'Mot de passe';

  @override
  String get deletePasswordHelp =>
      'Saisissez votre mot de passe pour confirmer votre identité.';

  @override
  String get deleteReauthHelp =>
      'Pour confirmer votre identité, reconnectez-vous avec la méthode que vous utilisez pour KINAN.';

  @override
  String get deleteWithPassword => 'Supprimer mon compte';

  @override
  String get deleteWithApple => 'Confirmer avec Apple et supprimer';

  @override
  String get deleteWithGoogle => 'Confirmer avec Google et supprimer';

  @override
  String get deletePhoneLabel => 'Numéro de téléphone';

  @override
  String get deleteSendCode => 'Envoyer le code';

  @override
  String get deleteCodeLabel => 'Code à 6 chiffres';

  @override
  String get deleteWithCode => 'Confirmer avec le code et supprimer';

  @override
  String get deleteInProgress => 'Suppression de votre compte…';

  @override
  String get deleteDone => 'Votre compte a été supprimé.';

  @override
  String get deleteSessionEnded =>
      'Vous avez été déconnecté. Si votre compte existe encore, connectez-vous et réessayez.';

  @override
  String get deleteErrWrongPassword => 'Ce mot de passe n’est pas correct.';

  @override
  String get deleteErrReauth =>
      'Confirmez de nouveau votre identité, puis supprimez le compte.';

  @override
  String get deleteErrMismatch =>
      'Cette connexion correspond à un autre compte. Utilisez le compte avec lequel vous êtes connecté.';

  @override
  String get deleteErrNotAllowed =>
      'Ce compte ne peut pas être supprimé depuis l’application. Contactez l’assistance.';

  @override
  String get deleteErrNotSignedIn =>
      'Connectez-vous pour supprimer votre compte.';

  @override
  String get deleteErrFailed =>
      'Impossible de joindre KINAN. Votre compte n’a peut-être pas été supprimé ; réessayez.';

  @override
  String get deleteWebLink =>
      'Vous pouvez aussi supprimer votre compte sur kinan.shop (Compte → Supprimer le compte).';

  @override
  String get linkSignInTitle => 'Connectez-vous pour voir cette page';

  @override
  String get linkSignInBody =>
      'Cette page concerne vos commandes. Connectez-vous avec le compte qui a passé la commande et elle s’ouvrira automatiquement.';

  @override
  String get linkProductTitle => 'Produit';

  @override
  String get linkShopTitle => 'Boutique';

  @override
  String linkOrderTitle(String id) {
    return 'Commande $id';
  }

  @override
  String linkGroupTitle(String code) {
    return 'Groupe d’expédition $code';
  }

  @override
  String get linkTrackingTitle => 'Suivi';

  @override
  String linkTrackingBody(String carrier, String number) {
    return '$carrier $number';
  }

  @override
  String linkReturnTitle(String code) {
    return 'Retour $code';
  }

  @override
  String get notificationView => 'Voir';

  @override
  String get errorNetwork =>
      'Pas de connexion. Vérifiez votre accès Internet et réessayez.';

  @override
  String get errorGeneric => 'Une erreur s’est produite. Veuillez réessayer.';

  @override
  String get ddpIncluded => 'Droits et taxes inclus';

  @override
  String get qtyLess => 'Moins';

  @override
  String get qtyMore => 'Plus';

  @override
  String get navHome => 'Accueil';

  @override
  String get navSearch => 'Rechercher';

  @override
  String get navCart => 'Panier';

  @override
  String get navCategories => 'Catégories';

  @override
  String get navAccount => 'Compte';

  @override
  String get homeFeatured => 'Populaire en ce moment';

  @override
  String get homeEmpty => 'De nouveaux produits arrivent.';

  @override
  String get homeTrust =>
      'Le prix affiché est celui que vous payez : droits d’importation et TVA compris, rien de plus à payer à la livraison.';

  @override
  String get searchHint => 'Rechercher des produits ou boutiques';

  @override
  String get searchStart => 'Recherchez dans tout le catalogue KINAN.';

  @override
  String searchNoResults(String query) {
    return 'Aucun résultat pour « $query »';
  }

  @override
  String get productNotAvailable => 'Livraison indisponible dans votre pays.';

  @override
  String get productOutOfStock => 'En rupture de stock';

  @override
  String get productChooseOption => 'Choisissez une option';

  @override
  String get addToCart => 'Ajouter au panier';

  @override
  String get addedToCart => 'Ajouté à votre panier';

  @override
  String get viewCart => 'Voir le panier';

  @override
  String get productDescription => 'Description';

  @override
  String productSoldBy(String shop) {
    return 'Vendu par $shop';
  }

  @override
  String deliveryBusinessDays(int min, int max) {
    return 'Livré en $min à $max jours ouvrés';
  }

  @override
  String deliveryCalendarDays(int min, int max) {
    return 'Livré en $min à $max jours';
  }

  @override
  String get returns14 => 'Retours sous 14 jours';

  @override
  String get securePayment =>
      'Paiement sécurisé avec Apple Pay, Google Pay ou carte';

  @override
  String get cartTitle => 'Panier';

  @override
  String get cartEmpty => 'Votre panier est vide.';

  @override
  String get cartStartShopping => 'Commencer mes achats';

  @override
  String get cartRemove => 'Supprimer';

  @override
  String get cartSubtotal => 'Sous-total';

  @override
  String get cartSubtotalNote =>
      'La livraison et le total final sont confirmés au moment du paiement.';

  @override
  String get cartCheckout => 'Passer commande';

  @override
  String get cartSyncPending =>
      'Enregistré sur ce téléphone. Sera synchronisé avec votre compte dès que vous serez en ligne.';

  @override
  String get checkoutTitle => 'Paiement';

  @override
  String get checkoutAddress => 'Adresse de livraison';

  @override
  String get fieldName => 'Nom complet';

  @override
  String get fieldPhone => 'Téléphone (pour le livreur)';

  @override
  String get fieldCountry => 'Pays';

  @override
  String get fieldCity => 'Ville';

  @override
  String get fieldLine1 => 'Adresse, ligne 1';

  @override
  String get fieldLine2 => 'Adresse, ligne 2 (facultatif)';

  @override
  String get fieldPostcode => 'Code postal';

  @override
  String get fieldRequired => 'Obligatoire';

  @override
  String get checkoutDelivery => 'Livraison';

  @override
  String get checkoutDeliveryFree => 'Gratuit';

  @override
  String get checkoutEstimating => 'Calcul de la livraison…';

  @override
  String get checkoutTotalNote =>
      'Votre carte est débitée du total affiché sur l’écran de paiement.';

  @override
  String get checkoutPay => 'Commander et payer';

  @override
  String get checkoutPaid => 'Paiement reçu. Merci !';

  @override
  String get checkoutProcessing =>
      'Votre paiement est en cours de confirmation. Votre commande sera bientôt mise à jour.';

  @override
  String get checkoutCancelled =>
      'Paiement annulé. Votre commande est enregistrée : vous pouvez la payer depuis vos commandes.';

  @override
  String get checkoutFailed =>
      'Le paiement n’a pas abouti. Vous n’avez pas été débité.';

  @override
  String get checkoutUnavailable =>
      'Le paiement par carte est indisponible pour le moment. Votre commande est enregistrée : vous pouvez la payer depuis vos commandes.';

  @override
  String get signInTitle => 'Connectez-vous pour continuer';

  @override
  String get signInSubtitle =>
      'Suivez vos commandes, gérez vos retours et passez commande.';

  @override
  String get signInApple => 'Continuer avec Apple';

  @override
  String get signInGoogle => 'Continuer avec Google';

  @override
  String get signInEmail => 'Continuer par e-mail';

  @override
  String get fieldEmail => 'E-mail';

  @override
  String get fieldPassword => 'Mot de passe';

  @override
  String get signInSubmit => 'Se connecter';

  @override
  String get registerSubmit => 'Créer un compte';

  @override
  String get signInShowRegister => 'Nouveau sur KINAN ? Créer un compte';

  @override
  String get signInShowLogin => 'Déjà un compte ? Se connecter';

  @override
  String get signInFailed => 'La connexion a échoué. Veuillez réessayer.';

  @override
  String get signInWrongPassword =>
      'L’e-mail ou le mot de passe est incorrect.';

  @override
  String get signInPasswordRule => 'Au moins 8 caractères';

  @override
  String get ordersTitle => 'Commandes';

  @override
  String get ordersEmpty => 'Aucune commande pour l’instant.';

  @override
  String orderItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count articles',
      one: '1 article',
    );
    return '$_temp0';
  }

  @override
  String get statusPendingPayment => 'En attente de paiement';

  @override
  String get statusPaid => 'Payé';

  @override
  String get statusProcessing => 'En préparation';

  @override
  String get statusShipped => 'En route';

  @override
  String get statusDelivered => 'Livré';

  @override
  String get statusCancelled => 'Annulé';

  @override
  String get statusRefunded => 'Remboursé';

  @override
  String get statusAttention => 'À traiter';

  @override
  String get orderPayNow => 'Payer maintenant';

  @override
  String get orderConsolidationTitle =>
      'Vos colis sont regroupés en une seule livraison';

  @override
  String orderParcelsArrived(int arrived, int expected) {
    return '$arrived colis sur $expected à notre centre';
  }

  @override
  String get consCollecting => 'Regroupement de vos colis';

  @override
  String get consWaiting => 'En attente des colis';

  @override
  String get consReady => 'Emballage en un seul colis';

  @override
  String get consDispatched => 'Expédié vers vous';

  @override
  String get consOnHold => 'En attente, notre équipe vérifie';

  @override
  String get orderShipments => 'Suivi du colis';

  @override
  String get orderNoTrackingYet =>
      'Le suivi apparaît ici dès l’expédition de votre colis.';

  @override
  String get orderOpenCarrier => 'Ouvrir la page du transporteur';

  @override
  String get orderReturn => 'Retourner ou signaler un problème';

  @override
  String get returnsTitle => 'Retours';

  @override
  String get returnsEmpty => 'Aucun retour.';

  @override
  String get returnTypeDamaged => 'Endommagé ou défectueux';

  @override
  String get returnTypeChangeOfMind => 'J’ai changé d’avis';

  @override
  String get returnEvidence => 'Photos ou courte vidéo';

  @override
  String get returnEvidenceHint =>
      'Obligatoire pour les articles endommagés ou défectueux. 6 fichiers maximum.';

  @override
  String get returnAddFromLibrary => 'Choisir dans la photothèque';

  @override
  String get returnTakePhoto => 'Prendre une photo';

  @override
  String get returnNote => 'Dites-nous ce qui s’est passé (facultatif)';

  @override
  String get returnSubmit => 'Envoyer la demande';

  @override
  String returnSubmitted(String code) {
    return 'Demande $code envoyée. Nous répondons sous 2 jours ouvrés.';
  }

  @override
  String get returnUploading => 'Envoi en cours…';

  @override
  String get returnErrNoEvidence =>
      'Ajoutez au moins une photo ou vidéo du dommage.';

  @override
  String get returnErrTooMany => '6 fichiers maximum.';

  @override
  String get returnErrTooLarge =>
      'Un fichier est trop volumineux (photos jusqu’à 10 Mo, vidéos jusqu’à 50 Mo).';

  @override
  String get returnErrUnsupported =>
      'Ce type de fichier n’est pas pris en charge.';

  @override
  String get returnStatusUnderReview => 'En cours d’examen';

  @override
  String get returnStatusOffered => 'Offre prête';

  @override
  String get returnStatusApproved => 'Approuvé';

  @override
  String get returnStatusAwaiting => 'En attente de l’article';

  @override
  String get returnStatusRefunded => 'Remboursé';

  @override
  String get returnStatusResolved => 'Résolu';

  @override
  String get returnStatusRejected => 'Non accepté';

  @override
  String get accountGuestBody =>
      'Connectez-vous pour voir vos commandes et retours.';

  @override
  String get accountSignIn => 'Se connecter';

  @override
  String get accountOrders => 'Commandes';

  @override
  String get accountReturns => 'Retours';

  @override
  String get accountCurrency => 'Devise';

  @override
  String get accountCurrencyAuto => 'Automatique';

  @override
  String get navShop => 'Boutique';

  @override
  String get navOrders => 'Commandes';

  @override
  String get allProducts => 'Tous les produits';

  @override
  String get apply => 'Appliquer';

  @override
  String get backToShop => 'Retour à la boutique';

  @override
  String campaignSoon(int pct) {
    return 'Bientôt · jusqu’à $pct % de réduction';
  }

  @override
  String campaignUpTo(int pct) {
    return 'Jusqu’à $pct % de réduction · nouvelles offres chaque jour';
  }

  @override
  String get cardDays => 'jours';

  @override
  String get cardDelivery => 'Livraison';

  @override
  String get changeCountry => 'Changer de pays';

  @override
  String get chipAll => 'Tout';

  @override
  String get clearSearch => 'Effacer';

  @override
  String get collectionEnded => 'Cette collection est terminée';

  @override
  String get collectionEndedBody => 'Découvrez tout le reste de la boutique.';

  @override
  String countryChanged(String name) {
    return 'Pays de livraison : $name';
  }

  @override
  String get countryConfirm => 'Confirmer le pays de livraison';

  @override
  String get countryFoot => 'Vous pouvez changer de pays à tout moment.';

  @override
  String get countryNoMatch => 'Aucun pays ne correspond à votre recherche.';

  @override
  String get countrySearch => 'Rechercher un pays';

  @override
  String get countrySub =>
      'Nous vous montrerons les produits livrés dans votre pays.';

  @override
  String get countrySuggested => 'Suggéré';

  @override
  String get countryTitle => 'Où devons-nous livrer votre commande ?';

  @override
  String get dealLabel => 'Offre';

  @override
  String get dealsDaily => 'De nouvelles offres chaque jour à minuit';

  @override
  String get dealsFailed => 'Impossible de charger les offres';

  @override
  String get deliverTo => 'Livrer à';

  @override
  String get deliveryCountry => 'Pays de livraison';

  @override
  String get departmentFast => 'Livraison rapide en Europe et au Royaume-Uni';

  @override
  String get departmentLine =>
      'Produits populaires expédiés rapidement depuis des entrepôts européens et britanniques.';

  @override
  String get endsIn => 'Se termine dans';

  @override
  String get loadingMore => 'Chargement d’autres produits…';

  @override
  String maxPrice(String symbol) {
    return 'Max. $symbol';
  }

  @override
  String minPrice(String symbol) {
    return 'Min. $symbol';
  }

  @override
  String get newProductsSoon => 'De nouveaux produits arrivent';

  @override
  String get newProductsSoonBody =>
      'Les vendeurs ajoutent leurs premiers articles. Revenez bientôt.';

  @override
  String get noDeals => 'Aucune offre pour le moment';

  @override
  String get noProductsCountry =>
      'Aucun produit n’est actuellement livré dans ce pays.';

  @override
  String get noProductsMatch => 'Aucun produit correspondant';

  @override
  String get noProductsMatchBody =>
      'Essayez un autre mot ou une autre fourchette de prix.';

  @override
  String get noShops => 'Aucune boutique pour l’instant';

  @override
  String get noShopsBody => 'Les vendeurs s’installent. Revenez bientôt.';

  @override
  String get priceCalculatingShipping => 'Calcul des frais de livraison…';

  @override
  String get priceInclShipping => 'Livraison incluse';

  @override
  String get pricePlusShipping => '+ livraison';

  @override
  String get priceProductOnly => 'Prix du produit · hors livraison';

  @override
  String productCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count produits',
      one: '1 produit',
    );
    return '$_temp0';
  }

  @override
  String get productsLoadFailed => 'Impossible de charger les produits';

  @override
  String get productsTitle => 'Produits';

  @override
  String get productsWord => 'produits';

  @override
  String get regionAmericas => 'Amérique du Nord';

  @override
  String get regionEurope => 'Europe';

  @override
  String get regionOceania => 'Océanie';

  @override
  String get regionOther => 'Autres pays';

  @override
  String resultsFor(String query) {
    return 'Résultats pour « $query »';
  }

  @override
  String get returnPolicy => 'Politique de retour';

  @override
  String get searchAction => 'Rechercher';

  @override
  String get seeAll => 'Tout voir';

  @override
  String get sellerCenter => 'Espace vendeur';

  @override
  String get share => 'Partager';

  @override
  String get shipsFromEurope => 'Expédié d’Europe';

  @override
  String get shipsFromUk => 'Expédié du Royaume-Uni';

  @override
  String get shopByDepartment => 'Acheter par rayon';

  @override
  String get shopTheSale => 'Voir les promotions';

  @override
  String get shopsIntro =>
      'Des vendeurs Kinan indépendants. Mélangez leurs produits dans un seul panier.';

  @override
  String get shopsTitle => 'Boutiques';

  @override
  String get sortLabel => 'Trier';

  @override
  String get sortNewest => 'Les plus récents';

  @override
  String get sortPriceAsc => 'Prix : croissant';

  @override
  String get sortPriceDesc => 'Prix : décroissant';

  @override
  String get themeDark => 'Mode sombre';

  @override
  String get themeLight => 'Mode clair';

  @override
  String get todaysDeals => 'Offres du jour';

  @override
  String get savedAdded =>
      'Enregistré ; nous vous préviendrons si le prix baisse';

  @override
  String get savedRemoved => 'Retiré des articles enregistrés';

  @override
  String get priceIncludingShipping => 'livraison comprise';

  @override
  String get priceShippingIncluded => 'livraison incluse';

  @override
  String pieces(int count) {
    return '$count pièces';
  }

  @override
  String onlyLeft(int count) {
    return 'Plus que $count';
  }

  @override
  String get inStock => 'En stock';

  @override
  String photoN(int n) {
    return 'Photo $n';
  }

  @override
  String get soldBy => 'Vendu par';

  @override
  String get todaysDealEndsIn => 'Offre du jour · se termine dans';

  @override
  String get optionLabel => 'Option';

  @override
  String get buyNow => 'Acheter maintenant';

  @override
  String get saveLabel => 'Enregistrer';

  @override
  String get savedLabel => 'Enregistré';

  @override
  String get defaultReturnPolicy =>
      'Les retours sont acceptés uniquement pour les articles arrivés endommagés ou différents de l’annonce. Contactez l’assistance Kinan dans les 7 jours suivant la livraison, avec des photos.';

  @override
  String get aboutProduct => 'À propos de ce produit';

  @override
  String get arrives => 'Arrive';

  @override
  String get shippingLabel => 'Livraison :';

  @override
  String get shippingPriced => 'prix calculé pour votre adresse · suivi inclus';

  @override
  String get deliveryLabel => 'Livraison';

  @override
  String daysRange(String range) {
    return '$range jours';
  }

  @override
  String get trackingLabel => 'Suivi';

  @override
  String get trackingIncluded => 'Inclus';

  @override
  String get preparingOrder => 'Préparation de votre commande';

  @override
  String get shippingDirectNote =>
      'Cet article est envoyé dans son propre colis ; il peut donc arriver séparément des autres.';

  @override
  String get shippingHubNote =>
      'Chaque article est vérifié avant l’expédition. Vous recevez un numéro de suivi dès le départ de votre colis.';

  @override
  String get reviewsTitle => 'Avis';

  @override
  String get verifiedPurchase => 'Achat vérifié';

  @override
  String get similarProducts => 'Produits similaires';

  @override
  String landedItemShipping(String item, String fee) {
    return 'Article $item + livraison $fee';
  }

  @override
  String get arrivesInAbout => 'arrive dans environ';

  @override
  String get shippingIncludedTitle => 'Livraison incluse';

  @override
  String get dutiesMayApply =>
      'Des droits d’importation ou la TVA peuvent être facturés par la douane de votre pays à la livraison.';

  @override
  String get taxesIncludedNote =>
      'Les droits et taxes d’importation de votre pays sont inclus dans ce prix ; rien de plus à payer à la livraison.';

  @override
  String get priceIncludes => 'Le prix comprend';

  @override
  String get importDuty => 'droits d’importation';

  @override
  String get customsHandlingFee => 'frais de dossier de douane';

  @override
  String get vatTax => 'TVA / taxe';

  @override
  String get nothingMoreOnDelivery => 'rien de plus à payer à la livraison.';

  @override
  String get chargesIncludedNote =>
      'La livraison et les frais d’importation approuvés sont inclus dans ce prix.';

  @override
  String euImportDutyNote(String fee) {
    return 'La livraison comprend le droit d’importation de l’UE ($fee) ; rien de plus à payer à la livraison.';
  }

  @override
  String get mayArriveAfterChristmas => 'Peut arriver après Noël';

  @override
  String get arrivesBeforeChristmas => 'Arrive avant Noël';

  @override
  String get orderBy => 'commandez avant le';

  @override
  String cartItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count articles',
      one: '1 article',
    );
    return '$_temp0';
  }

  @override
  String cartShippingTo(String country) {
    return 'Livraison : $country';
  }

  @override
  String get cartShippingLabel => 'Livraison';

  @override
  String get cartAtCheckout => 'Au paiement';

  @override
  String get cartTotal => 'Total';

  @override
  String get cartPlusShipping => '+ livraison';

  @override
  String get cartShippingIncluded => 'Inclus';

  @override
  String get cartDeliveryEstimates => 'Délais de livraison estimés';

  @override
  String get cartWarehouseDelivery => 'Livraison via l’entrepôt';

  @override
  String get cartDirectDelivery => 'Livraison directe';

  @override
  String get cartDeliveryUnknown => 'Délai de livraison indisponible';

  @override
  String get cartKeepShopping => 'Continuer mes achats';

  @override
  String get cartShipsSeparately => 'Expédié séparément';

  @override
  String get cartEmptyTitle => 'Votre panier est vide';

  @override
  String get cartEmptyBody => 'Voir les produits';

  @override
  String get cartBrowse => 'Parcourir les produits';

  @override
  String cartBlocked(String country) {
    return 'Certains articles ne peuvent pas être livrés ici : $country. Retirez-les ou changez de pays pour commander.';
  }

  @override
  String get whyUnavailable =>
      'Ce produit ne peut pas être expédié dans ce pays.';

  @override
  String get whyOverLimit =>
      'La livraison dans ce pays prend plus de temps que nous ne l’acceptons.';

  @override
  String get whyPendingVerification =>
      'Nous vérifions encore la livraison dans ce pays.';

  @override
  String get whyOutOfStock => 'Ce produit est en rupture de stock.';

  @override
  String get whyMarketNotOpen => 'Nous ne vendons pas encore dans ce pays.';

  @override
  String get whyNotAvailable => 'Ce produit n’est plus disponible.';

  @override
  String get whyVariantNotFound => 'Cette option n’est plus disponible.';

  @override
  String get signInToKinan => 'Se connecter à Kinan';

  @override
  String get createKinanAccount => 'Créer votre compte Kinan';

  @override
  String get signInTab => 'Se connecter';

  @override
  String get createAccountTab => 'Créer un compte';

  @override
  String get forgotPassword => 'Mot de passe oublié ?';

  @override
  String get registerAgree =>
      'Au moins 8 caractères. En créant un compte, vous acceptez les';

  @override
  String get termsOfService => 'Conditions d’utilisation';

  @override
  String get andWord => 'et';

  @override
  String get privacyPolicy => 'Politique de confidentialité';

  @override
  String get fieldNameShort => 'Nom';

  @override
  String get signedInToast => 'Connecté';

  @override
  String get welcomeToast => 'Bienvenue chez Kinan';

  @override
  String get orWithEmail => 'ou par e-mail';

  @override
  String get acKinanCustomer => 'Client Kinan';

  @override
  String get acKinanId => 'Identifiant Kinan';

  @override
  String get acKinanIdCopied => 'Identifiant Kinan copié';

  @override
  String get acYourOrders => 'Vos commandes';

  @override
  String get acProfileSecurity => 'Profil et sécurité';

  @override
  String get acYourName => 'Votre nom';

  @override
  String get acEmail => 'E-mail';

  @override
  String get acSaveName => 'Enregistrer le nom';

  @override
  String get acChangePassword => 'Changer le mot de passe';

  @override
  String get acCurrentPassword => 'Mot de passe actuel';

  @override
  String get acNewPassword => 'Nouveau mot de passe';

  @override
  String get acPasswordHint =>
      'Au moins 8 caractères. Vous restez connecté ici ; les autres appareils sont déconnectés.';

  @override
  String get acPasswordChanged => 'Mot de passe modifié';

  @override
  String get acDeleteMyAccount => 'Supprimer mon compte';

  @override
  String get acDeliveryAddresses => 'Adresses de livraison';

  @override
  String get acAddressesIntro =>
      'Choisissez où vont vos commandes. Les prix livraison comprise suivent l’adresse choisie.';

  @override
  String get acShippingHere => 'Livraison ici';

  @override
  String get acAddAddress => '+ Ajouter une adresse';

  @override
  String get acNoAddress => 'Aucune adresse pour l’instant.';

  @override
  String get acRemoveAddress => 'Supprimer cette adresse ?';

  @override
  String get acShipsHereToast => 'Les commandes seront livrées à cette adresse';

  @override
  String get acEditAddress => 'Modifier l’adresse';

  @override
  String get acSaveAddress => 'Enregistrer l’adresse';

  @override
  String get acAddressLabel => 'Nom de cette adresse (facultatif)';

  @override
  String get acAddressLabelHint => 'Maison, Travail…';

  @override
  String get acEdit => 'Modifier';

  @override
  String get acLine1 => 'Rue et numéro';

  @override
  String get acLine2 => 'Appartement, bâtiment (facultatif)';

  @override
  String get acState => 'État / province (facultatif)';

  @override
  String get acPostcode => 'Code postal';

  @override
  String get acSavedShops => 'Articles et boutiques enregistrés';

  @override
  String get acShops => 'Boutiques';

  @override
  String get acAllShops => 'Toutes les boutiques Kinan';

  @override
  String get acSavedItems => 'Articles enregistrés';

  @override
  String get acSavedItemsSub =>
      'Nous vous écrivons quand un prix baisse ou qu’un article revient';

  @override
  String get acPreferences => 'Préférences';

  @override
  String get acLanguage => 'Langue';

  @override
  String get acLanguageSub => 'L’application utilise cette langue.';

  @override
  String get acCurrency => 'Devise';

  @override
  String get acCurrencySub =>
      'Les prix sont affichés et facturés dans cette devise.';

  @override
  String get acAuto => 'Auto';

  @override
  String get acHelp => 'Aide et assistance';

  @override
  String get acTrackOrReturn => 'Suivre une commande ou demander un retour';

  @override
  String get acTrackOrReturnSub =>
      'Ouvrez la commande, puis Suivre le colis ou Retour';

  @override
  String get acEmailSupport => 'Assistance par e-mail';

  @override
  String get acLegal => 'Conditions et confidentialité';

  @override
  String get acTermsSub => 'Commandes, livraison, retours et remboursements';

  @override
  String get acPrivacySub => 'Ce que nous conservons sur vous et pourquoi';

  @override
  String get acLegalNotice => 'Mentions légales';

  @override
  String get acLegalNoticeSub => 'Qui gère Kinan';

  @override
  String get acWantToSell => 'Envie de vendre sur Kinan ?';

  @override
  String get acOpenSellerCenter => 'Ouvrir l’Espace vendeur';

  @override
  String get acSaved => 'Enregistré';

  @override
  String get acNothingSaved => 'Rien d’enregistré pour l’instant';

  @override
  String get acNothingSavedSub =>
      'Touchez Enregistrer sur un produit pour le garder ici.';

  @override
  String get acSavedIntro =>
      'Nous vous écrivons quand l’un d’eux baisse de prix ou revient en stock.';

  @override
  String acPriceDropped(String price) {
    return 'Prix en baisse, avant $price';
  }

  @override
  String get acCancel => 'Annuler';

  @override
  String get acBackToAccount => 'Compte';

  @override
  String get ordYourOrders => 'Vos commandes';

  @override
  String get ordEmptyTitle => 'Aucune commande pour l’instant';

  @override
  String get ordEmptyBody =>
      'Quand vous passez une commande, vous pouvez la suivre ici.';

  @override
  String get ordStartShopping => 'Commencer mes achats';

  @override
  String get ordAwaitingPayment => 'Cette commande est en attente de paiement.';

  @override
  String ordPlaced(String date) {
    return 'Passée le $date';
  }

  @override
  String get ordDiscount => 'Réduction';

  @override
  String get ordDeliveryAddress => 'Adresse de livraison';

  @override
  String get ordCancel => 'Annuler la commande';

  @override
  String get ordCancelConfirm =>
      'Annuler cette commande ? Si vous avez déjà payé, vous serez remboursé.';

  @override
  String get ordCancelled => 'Commande annulée';

  @override
  String get ordKeep => 'Garder la commande';

  @override
  String get journeyPaid => 'Commande confirmée';

  @override
  String get journeyPrep => 'Préparation de votre commande';

  @override
  String get journeyCheck => 'Contrôle qualité';

  @override
  String get journeyPacked => 'Vérifiée et emballée';

  @override
  String get journeySent => 'Expédiée, en transit vers vous';

  @override
  String get journeyDirect => 'En route vers vous';

  @override
  String get parcelSeparate => 'Colis séparé';

  @override
  String get parcelDelivery => 'Livraison';

  @override
  String get parcelTrack => 'Suivre le colis';

  @override
  String get orderHeld => 'Stockée dans notre entrepôt';

  @override
  String get qcTitle => 'Photos de notre entrepôt';

  @override
  String get qcWait => 'Contrôle photo demandé';

  @override
  String get qcAccept => 'C’est parfait, expédiez';

  @override
  String get qcProblem => 'Signaler un problème';

  @override
  String get deliveryIssue => 'Signaler un problème de livraison';

  @override
  String get parcelLate => 'Colis en retard';

  @override
  String get parcelMissing => 'Marqué livré mais non reçu';

  @override
  String get parcelDamage => 'Colis arrivé endommagé';

  @override
  String get parcelOther => 'Autre problème de livraison';

  @override
  String get parcelAll => 'Commande entière';

  @override
  String get orderChat => 'Messages';

  @override
  String get orderSupport => 'Assistance Kinan';

  @override
  String get orderSend => 'Envoyer';

  @override
  String get orderReview => 'Écrire un avis';

  @override
  String get orderGallery => 'Depuis la galerie';

  @override
  String get orderInvoice => 'Facture (PDF)';

  @override
  String get orderSent => 'Envoyé';

  @override
  String get checkoutRegion => 'État / province (facultatif)';

  @override
  String get checkoutCoupon => 'Code promo (facultatif)';

  @override
  String get ordersSelect => 'Sélectionner';

  @override
  String get ordersAll => 'Tout sélectionner';

  @override
  String get ordersHide => 'Supprimer';

  @override
  String get ordersConfirm =>
      'Supprimer les commandes sélectionnées de votre liste ? Vos reçus et vos données sont conservés.';

  @override
  String get ordersHidden => 'Supprimé de votre liste';

  @override
  String get ordersStored => 'Stocké';

  @override
  String get offlineBanner => 'Vous êtes hors ligne';

  @override
  String get guestTrack => 'Suivre la commande';

  @override
  String get guestRef => 'Référence de commande';

  @override
  String get guestInvalid =>
      'Saisissez la référence de commande et votre e-mail.';

  @override
  String get guestNoParcel => 'Aucun colis n’est encore parti.';

  @override
  String get guestHistory => 'Historique de la commande';

  @override
  String get photoSearch => 'Rechercher par photo';

  @override
  String get assistantTitle => 'Assistant d’achat';

  @override
  String get assistantIntro =>
      'Bonjour ! Dites-moi ce que vous cherchez, par exemple « un cadeau pour ma mère à moins de 30 », et je le trouverai dans KINAN.';

  @override
  String get assistantHint => 'Écrivez un message';

  @override
  String get assistantSend => 'Envoyer';

  @override
  String get photoCamera => 'Prendre une photo';

  @override
  String get photoGallery => 'Choisir dans la galerie';

  @override
  String get photoCameraUnavailable =>
      'L’appareil photo n’est pas disponible sur cet appareil. Choisissez une photo dans la galerie.';

  @override
  String get photoEmpty => 'Aucun produit correspondant';

  @override
  String get photoUnavailable => 'Prix indisponible';

  @override
  String get photoDetails => 'Voir le produit';

  @override
  String get reqTitle => 'Demander un produit';

  @override
  String get reqLink => 'Lien du produit';

  @override
  String get reqName => 'Nom du produit (facultatif)';

  @override
  String get reqPrice => 'Prix sur la page (¥)';

  @override
  String get reqQty => 'Quantité';

  @override
  String get reqVariant => 'Taille, couleur ou option';

  @override
  String get reqNotes => 'Notes pour Kinan (facultatif)';

  @override
  String get reqList => 'Vos demandes';

  @override
  String get reqEmpty => 'Aucune demande pour l’instant';

  @override
  String get reqWait => 'En attente du prix de Kinan';

  @override
  String get reqReady => 'Prix prêt';

  @override
  String get reqListed => 'Maintenant dans la boutique';

  @override
  String get reqDeclined => 'Indisponible';

  @override
  String get reqBuy => 'Acheter maintenant';

  @override
  String get recentLabel => 'Recherches récentes';

  @override
  String get pairLabel => 'Achetés ensemble';

  @override
  String get footerCatalog => 'Catalogue';

  @override
  String get footerAbout => 'À propos de Kinan';

  @override
  String get footerSeller => 'Conditions vendeur';

  @override
  String get pushChoice => 'Notifications';

  @override
  String get onboardingSkip => 'Passer';

  @override
  String get launchGoodMorning => 'Bonjour';

  @override
  String get launchGoodAfternoon => 'Bon après-midi';

  @override
  String get launchGoodEvening => 'Bonsoir';

  @override
  String get launchWait => 'Un instant, la boutique se prépare';

  @override
  String get onboardingNext => 'Suivant';

  @override
  String get onboardingStart => 'Commencer mes achats';

  @override
  String get onboardingDdpTitle => 'Droits inclus, si indiqué';

  @override
  String get onboardingDdpBody =>
      'Les produits marqués DDP affichent le prix complet au paiement : droits et taxes inclus, aucun frais à la livraison.';

  @override
  String get onboardingCartTitle => 'Un panier, plusieurs boutiques';

  @override
  String get onboardingCartBody =>
      'Ajoutez des produits de différents vendeurs et payez une seule fois. Nous regroupons la livraison pour vous.';

  @override
  String get onboardingTrackTitle => 'Suivez chaque étape';

  @override
  String get onboardingTrackBody =>
      'Payée, en préparation, expédiée, livrée : vous savez toujours où en est votre commande.';

  @override
  String onboardingProgress(int current, int total) {
    return 'Étape $current sur $total';
  }

  @override
  String get signInGuestTrack => 'Suivre une commande sans se connecter';

  @override
  String get reportProduct => 'Signaler ce produit';

  @override
  String get aiConsentTitle => 'Avant d’utiliser l’IA';

  @override
  String get aiConsentBody =>
      'Pour trouver des produits, Kinan envoie ce que vous écrivez ici et les photos que vous choisissez à des services d’IA : OpenAI, Anthropic ou Google. N’indiquez pas de données personnelles. Les réponses de l’IA peuvent être fausses.';

  @override
  String get aiConsentPrivacy => 'Lire la politique de confidentialité';

  @override
  String get aiConsentAgree => 'Accepter et continuer';

  @override
  String get aiNote =>
      'Les réponses de l’IA peuvent être fausses. Les messages sont envoyés à OpenAI, Anthropic ou Google.';

  @override
  String get weeklyOffers => 'Offres de la semaine dans l’application';

  @override
  String get qaTitle => 'Questions et réponses';

  @override
  String get qaHint => 'Taille, matière, livraison…';

  @override
  String get qaAsk => 'Demander';

  @override
  String get qaNote =>
      'L’assistant de Kinan répond tout de suite à partir de la fiche du produit ; sinon, Kinan répond bientôt.';

  @override
  String get qaByAssistant => 'Réponse de l’assistant de Kinan';

  @override
  String get qaByKinan => 'Réponse de Kinan';

  @override
  String get qaWaiting => 'En attente d’une réponse';

  @override
  String get qaTooShort => 'Écrivez votre question';

  @override
  String get emailCodeTitle => 'Confirmez votre e-mail';

  @override
  String get emailCodeSentTo => 'Nous avons envoyé un code à';

  @override
  String get emailCodeHint =>
      'Le code est valable 10 minutes. Si vous ne voyez pas l’e-mail, regardez dans vos spams.';

  @override
  String get emailCodeAgain => 'Envoyer un nouveau code';

  @override
  String get emailCodeNew => 'Nous avons envoyé un nouveau code';

  @override
  String get emailCodeOther => 'Utiliser une autre adresse';

  @override
  String get storedNote =>
      'Nous la gardons et l’expédions dans un seul carton avec vos autres commandes stockées.';

  @override
  String get storedShip => 'Expédier mes commandes stockées';

  @override
  String storedShipped(String count) {
    return 'Commandes stockées expédiées ensemble : $count';
  }

  @override
  String get homeHeroTitle => 'Toutes les boutiques dans un seul panier';

  @override
  String get homeHeroBody =>
      'Commandez chez différents vendeurs et payez une seule fois. Nous regroupons votre commande et vous suivez chaque étape.';

  @override
  String get homeStart => 'Commencer mes achats';

  @override
  String get homePriceTitle => 'Voyez les frais de livraison avant de payer';

  @override
  String get homePriceBody =>
      'Les produits marqués DDP incluent droits et taxes : rien à payer à la livraison.';

  @override
  String get homeCartTitle => 'Un seul panier pour plusieurs boutiques';

  @override
  String get homeCartBody => 'Payez une fois, nous regroupons vos colis.';

  @override
  String get homeTrackTitle => 'Suivez chaque étape';

  @override
  String get homeTrackBody => 'Du paiement jusqu’à votre porte.';

  @override
  String get savedUndo => 'Annuler';

  @override
  String get savedPriceDropped => 'Prix en baisse';

  @override
  String savedCheaperBy(String amount) {
    return 'A baissé de $amount depuis l’enregistrement';
  }

  @override
  String get savedEmailWhenBack => 'Nous vous écrivons dès son retour';

  @override
  String get savedRemoveLabel => 'Retirer des articles enregistrés';
}
