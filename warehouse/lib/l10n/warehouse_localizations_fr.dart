// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'warehouse_localizations.dart';

// ignore_for_file: type=lint

/// The translations for French (`fr`).
class WarehouseLocalizationsFr extends WarehouseLocalizations {
  WarehouseLocalizationsFr([String locale = 'fr']) : super(locale);

  @override
  String get appTitle => 'Kinan Warehouse';

  @override
  String get brandName => 'Entrepôt';

  @override
  String get configError => 'Cette copie de Kinan Warehouse a été créée pour un autre serveur. Installez l’application officielle.';

  @override
  String get footer => '© 2026 KINAN COMMERCE LTD. Tous droits réservés. Société n° 17613327.';

  @override
  String get signInTitle => 'Se connecter à l’entrepôt';

  @override
  String get signInHint => 'Pour le personnel d’entrepôt et l’administrateur Kinan.';

  @override
  String get continueWithGoogle => 'Continuer avec Google';

  @override
  String get googleOwner => 'La connexion Google est réservée au propriétaire. Le personnel utilise son e-mail et son mot de passe.';

  @override
  String get googleWaiting => 'Terminez la connexion avec Google dans le navigateur, puis revenez ici.';

  @override
  String get orEmail => 'ou par e-mail';

  @override
  String get email => 'E-mail';

  @override
  String get password => 'Mot de passe';

  @override
  String get signIn => 'Se connecter';

  @override
  String get forgotPassword => 'Mot de passe oublié ?';

  @override
  String get noWarehouseAccess => 'Ce compte n’a pas accès à l’entrepôt';

  @override
  String get account => 'Compte';

  @override
  String get signOut => 'Se déconnecter';

  @override
  String get settings => 'Réglages';

  @override
  String get language => 'Langue';

  @override
  String get theme => 'Apparence';

  @override
  String get light => 'Clair';

  @override
  String get dark => 'Sombre';

  @override
  String get legal => 'Mentions légales';

  @override
  String get privacy => 'Confidentialité';

  @override
  String get operations => 'Opérations d’entrepôt';

  @override
  String get refresh => 'Actualiser l’entrepôt';

  @override
  String get loadingData => 'Chargement des données de l’entrepôt…';

  @override
  String lastUpdated(String time) {
    return 'Dernière mise à jour · $time';
  }

  @override
  String get refreshFailed => 'Impossible d’actualiser les données de l’entrepôt. Réessayez.';

  @override
  String get expectedParcels => 'Colis attendus';

  @override
  String get inStock => 'En stock';

  @override
  String get readyOrders => 'Commandes prêtes à expédier';

  @override
  String get qcFailed => 'Contrôle qualité échoué';

  @override
  String get unmatched => 'Non associé';

  @override
  String get inTransitShipments => 'Envois en transit';

  @override
  String get receiveParcel => 'Réceptionner un colis';

  @override
  String get trackingNumber => 'Numéro de suivi';

  @override
  String get trackingHint => 'Scannez ou saisissez le numéro de suivi';

  @override
  String get scanCamera => 'Scanner avec l’appareil photo';

  @override
  String get kinanId => 'ID Kinan (colis client)';

  @override
  String get location => 'Emplacement';

  @override
  String get weightG => 'Poids (g)';

  @override
  String get qualityCheck => 'Contrôle qualité';

  @override
  String get qcPassed => 'Contrôle qualité réussi';

  @override
  String get receive => 'Réceptionner';

  @override
  String get receiveNote => 'Les marchandises sont légalement considérées comme livrées une fois signées ici. Après leur départ de cet entrepôt, elles ne peuvent plus être retournées au vendeur d’origine ; contrôlez-les donc avant l’emballage.';

  @override
  String get trackingRequired => 'Saisissez ou scannez le numéro de suivi';

  @override
  String get weightInvalid => 'Le poids doit être en grammes, entre 1 et 70000 g';

  @override
  String weightSmall(String grams) {
    return '$grams g, est-ce correct ? Les poids sont en grammes.';
  }

  @override
  String get yes => 'Oui';

  @override
  String get cancel => 'Annuler';

  @override
  String get close => 'Fermer';

  @override
  String get ok => 'OK';

  @override
  String get alreadyReceived => 'Déjà réceptionné';

  @override
  String get updateParcel => 'Mettre à jour emplacement / poids / contrôle';

  @override
  String get keepFirst => 'Garder le premier scan';

  @override
  String get customerParcel => 'Colis client réceptionné';

  @override
  String get unknownParcel => 'Colis inconnu, enregistré pour association manuelle';

  @override
  String get recordedQcFail => 'Enregistré avec échec du contrôle qualité';

  @override
  String get updated => 'Mis à jour';

  @override
  String get received => 'Reçu';

  @override
  String get customer => 'Client';

  @override
  String orderParcels(String ref, num n, num m) {
    return 'Commande $ref · $n/$m colis ici';
  }

  @override
  String get noOrderLinked => 'Aucune commande liée';

  @override
  String locationIs(String place) {
    return 'emplacement $place';
  }

  @override
  String get next => 'Suivant';

  @override
  String nextStoreMore(String count) {
    return 'À stocker : encore $count colis attendus pour cette commande';
  }

  @override
  String get queues => 'Files de l’entrepôt';

  @override
  String get expected => 'Attendu';

  @override
  String get orders => 'Commandes';

  @override
  String get shipments => 'Envois';

  @override
  String get searchQueue => 'Rechercher dans cette file';

  @override
  String get status => 'Statut';

  @override
  String get allStatuses => 'Tous les statuts';

  @override
  String get clearFilters => 'Effacer les filtres';

  @override
  String get noMatches => 'Aucun élément ne correspond à ces filtres';

  @override
  String get noExpected => 'Aucun colis attendu';

  @override
  String get emptyWarehouse => 'L’entrepôt est vide';

  @override
  String get noOrders => 'Aucune commande';

  @override
  String get noShipments => 'Aucun envoi';

  @override
  String get readyToShip => 'Prêt à expédier';

  @override
  String get awaitingParcels => 'En attente des colis';

  @override
  String get needsAttention => 'À traiter';

  @override
  String get storedWait => 'Stocké, attendre le client';

  @override
  String get inTransit => 'En transit';

  @override
  String get delivered => 'Livré';

  @override
  String get carrier => 'Transporteur';

  @override
  String get shop => 'Boutique';

  @override
  String get order => 'Commande';

  @override
  String get product => 'Produit';

  @override
  String get receivedAt => 'Reçu le';

  @override
  String get recipient => 'Destinataire';

  @override
  String get destination => 'Destination';

  @override
  String get items => 'Articles';

  @override
  String get parcels => 'Colis';

  @override
  String get shippedAt => 'Expédié le';

  @override
  String get orderId => 'N° de commande';

  @override
  String get link => 'Associer';

  @override
  String stepIn(num n, num m) {
    return '$n/$m arrivés';
  }

  @override
  String get stepPhotos => 'Photos';

  @override
  String get stepChecked => 'Vérifié';

  @override
  String get stepPack => 'Emballer et expédier';

  @override
  String get extraProtection => 'Protection renforcée';

  @override
  String get removeBoxes => 'Retirer les boîtes';

  @override
  String get photoRequested => 'Contrôle photo demandé';

  @override
  String get awaitingApproval => 'En attente de l’accord de l’acheteur';

  @override
  String get buyerApproved => 'Photos approuvées par l’acheteur';

  @override
  String get buyerProblem => 'L’acheteur a signalé un problème';

  @override
  String get resolved => 'Résolu';

  @override
  String moreReady(String count) {
    return '+$count autres prêtes pour ce client';
  }

  @override
  String get ship => 'Expédier…';

  @override
  String get addPhotos => 'Ajouter des photos de contrôle';

  @override
  String get replacePhotos => 'Remplacer les photos de contrôle';

  @override
  String get inspectionPhotos => 'Photos de contrôle';

  @override
  String get takePhoto => 'Prendre une photo';

  @override
  String get choosePhotos => 'Choisir des photos';

  @override
  String get sendPhotos => 'Envoyer les photos à l’acheteur';

  @override
  String get remove => 'Supprimer';

  @override
  String get maxPhotos => '8 photos maximum par commande';

  @override
  String get photoTooLarge => 'Une photo est trop volumineuse';

  @override
  String get photoUnreadable => 'Impossible de lire la photo';

  @override
  String get photosSent => 'Photos envoyées à l’acheteur';

  @override
  String shipOrder(String ref) {
    return 'Expédier la commande $ref';
  }

  @override
  String itemsCount(String count) {
    return '$count article(s)';
  }

  @override
  String get sameBox => 'Même client et même adresse : dans le même carton ?';

  @override
  String get oneBox => 'Un seul carton coûte moins cher : le client récupère automatiquement l’économie de port.';

  @override
  String get boxCm => 'Carton L×l×H (cm)';

  @override
  String get length => 'Longueur';

  @override
  String get width => 'Largeur';

  @override
  String get height => 'Hauteur';

  @override
  String get getPrices => 'Obtenir les prix des transporteurs';

  @override
  String get askingCouriers => 'Demande aux transporteurs…';

  @override
  String get orByHand => 'Ou expédier manuellement';

  @override
  String get courierDetails => 'Détails du transporteur';

  @override
  String get courier => 'Transporteur';

  @override
  String get courierCost => 'Coût du transport (ce que vous avez payé)';

  @override
  String get costHint => 'pour les rapports de bénéfice';

  @override
  String get shipByHand => 'Expédier manuellement';

  @override
  String get weightFirst => 'Saisissez d’abord le poids';

  @override
  String get noPrices => 'Aucun prix reçu.';

  @override
  String arrives(String date) {
    return 'Arrivée le $date';
  }

  @override
  String via(String name) {
    return 'via $name';
  }

  @override
  String get priceOnly => 'Prix seulement';

  @override
  String get buyLabel => 'Acheter l’étiquette';

  @override
  String get booking => 'Réservation…';

  @override
  String confirmLabel(String service, String price) {
    return 'Réserver $service pour $price ? Le transporteur débitera votre compte.';
  }

  @override
  String get labelUnsure => 'Le transporteur n’a pas répondu à temps. L’étiquette est peut-être déjà réservée : vérifiez la liste des envois avant de réessayer.';

  @override
  String get shippedDone => 'Expédié ✓';

  @override
  String get printLabel => 'Imprimer l’étiquette';

  @override
  String get noLabel => 'Le transporteur n’a pas renvoyé d’étiquette ; imprimez-la depuis son site.';

  @override
  String get label => 'Étiquette';

  @override
  String cost(String amount) {
    return 'coût $amount';
  }

  @override
  String get other => 'Autre';

  @override
  String get confirmDelivery => 'Confirmer la livraison';

  @override
  String get confirmDeliveryAsk => 'Confirmer que cette commande a été livrée à l’acheteur ?';

  @override
  String get scanBarcode => 'Scanner le code-barres';

  @override
  String get pointCamera => 'Pointez l’appareil photo vers le code-barres du colis.';

  @override
  String get cameraRefused => 'L’accès à l’appareil photo a été refusé. Autorisez-le pour Kinan Warehouse dans les réglages du téléphone ou saisissez le numéro.';

  @override
  String get cameraError => 'L’appareil photo n’a pas pu démarrer. Saisissez le numéro ou utilisez un lecteur Bluetooth.';

  @override
  String get torch => 'Clair';
}
