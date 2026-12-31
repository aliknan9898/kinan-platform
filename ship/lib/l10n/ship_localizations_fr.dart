// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'ship_localizations.dart';

// ignore_for_file: type=lint

/// The translations for French (`fr`).
class ShipLocalizationsFr extends ShipLocalizations {
  ShipLocalizationsFr([String locale = 'fr']) : super(locale);

  @override
  String get appTitle => 'Kinan Ship';

  @override
  String get brandShip => 'Ship';

  @override
  String get configError => 'Cette copie de Kinan Ship a été créée pour un autre serveur. Installez l’application officielle.';

  @override
  String get demoNotice => 'Aperçu : les transporteurs et les prix sont des exemples, pas de vraies offres.';

  @override
  String get sendParcel => 'Envoyer un colis';

  @override
  String get from => 'De';

  @override
  String get to => 'À';

  @override
  String get country => 'Pays';

  @override
  String get city => 'Ville ou commune';

  @override
  String get postcodeOptional => 'Code postal (facultatif)';

  @override
  String get swap => 'Inverser les deux lieux';

  @override
  String get addParcel => 'Ajouter un autre colis';

  @override
  String get removeParcel => 'Retirer ce colis';

  @override
  String parcelN(num n) {
    return 'Colis $n';
  }

  @override
  String get weightKg => 'Poids (kg)';

  @override
  String get lengthCm => 'Longueur (cm)';

  @override
  String get widthCm => 'Largeur (cm)';

  @override
  String get heightCm => 'Hauteur (cm)';

  @override
  String get whatInside => 'Contenu';

  @override
  String get goodsDescription => 'Description des marchandises';

  @override
  String get goodsValue => 'Valeur des marchandises (€)';

  @override
  String get goodsItems => 'Types de marchandises';

  @override
  String get customsNote =>
      'Nécessaire pour la douane. Kinan paie les droits et taxes d’importation : le destinataire ne paie rien à la livraison.';

  @override
  String get compare => 'Comparer les prix';

  @override
  String get comparing => 'Comparaison des prix…';

  @override
  String get offersTitle => 'Offres de livraison';

  @override
  String get fillIn => 'Renseignez l’envoi pour voir les prix et délais.';

  @override
  String get noOffers =>
      'Aucun transporteur ne propose de livraison porte-à-porte droits payés pour cet envoi. Essayez des colis plus petits ou plus légers.';

  @override
  String offersCount(num count, String kg) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count offres', one: '1 offre');
    return '$_temp0 · poids facturé $kg kg';
  }

  @override
  String get lowestPrice => 'Prix le plus bas';

  @override
  String get fastest => 'Livraison la plus rapide';

  @override
  String get termsAll => 'Chaque offre a ses conditions d’expédition : elles indiquent qui paie les droits et taxes d’importation.';

  @override
  String get included => 'Inclus';

  @override
  String get notIncluded => 'Non inclus';

  @override
  String get notConfirmed => 'Non confirmé';

  @override
  String get dropOff => 'Vous déposez le colis au bureau de poste';

  @override
  String get collectionNotConfirmed => 'L’enlèvement chez l’expéditeur n’est pas confirmé';

  @override
  String get cannotBookYet => 'Pas encore réservable';

  @override
  String get bookOnWebsite => 'Réserver cette offre sur le site';

  @override
  String get bestValue => 'Meilleur rapport qualité-prix';

  @override
  String get acceptDuties =>
      'Je comprends que les droits et taxes d’importation ne sont pas inclus : le destinataire devra peut-être les payer, avec des frais de douane, à la livraison.';

  @override
  String get acceptExw => 'Je comprends que je dois organiser et payer les services non inclus.';

  @override
  String get dutiesEstimated => 'Droits et taxes sont estimés pour des marchandises ordinaires ; Kinan prend en charge toute différence.';

  @override
  String get shipping => 'Livraison';

  @override
  String get dutiesTaxes => 'Droits et taxes';

  @override
  String get total => 'Total';

  @override
  String get doorToDoor => 'Porte-à-porte : enlevé chez l’expéditeur, livré au destinataire';

  @override
  String workingDays(num min) {
    String _temp0 = intl.Intl.pluralLogic(min, locale: localeName, other: '$min jours ouvrés', one: '1 jour ouvré');
    return '$_temp0';
  }

  @override
  String workingDaysRange(num min, num max) {
    return '$min à $max jours ouvrés';
  }

  @override
  String get chooseOffer => 'Choisir cette offre';

  @override
  String get chosen => 'Choisie';

  @override
  String get bookTitle => 'Réserver cette offre';

  @override
  String get sender => 'Expéditeur';

  @override
  String get receiver => 'Destinataire';

  @override
  String get fullName => 'Nom complet';

  @override
  String get phone => 'Téléphone avec indicatif du pays';

  @override
  String get email => 'E-mail';

  @override
  String get emailOptional => 'E-mail (facultatif)';

  @override
  String get street => 'Rue et numéro';

  @override
  String get flat => 'Appartement, étage (facultatif)';

  @override
  String get postcode => 'Code postal';

  @override
  String get noProhibited =>
      'Le colis ne contient aucune marchandise interdite ou dangereuse (batteries seules, liquides inflammables, armes, espèces, médicaments sans ordonnance).';

  @override
  String get acceptTerms => 'J’accepte les conditions et l’avis de confidentialité.';

  @override
  String get readTerms => 'Conditions';

  @override
  String get readPrivacy => 'Avis de confidentialité';

  @override
  String get bookAndPay => 'Réserver et payer';

  @override
  String get yourBooking => 'Votre réservation';

  @override
  String get sendAnother => 'Envoyer un autre colis';

  @override
  String get stepPayment => 'Paiement';

  @override
  String get stepPaid => 'Payé';

  @override
  String get stepBooked => 'Transporteur réservé';

  @override
  String get stepDelivered => 'Livré';

  @override
  String get reference => 'Référence';

  @override
  String get termsShort => 'Comparez les transporteurs, les prix et les conditions d’expédition.';

  @override
  String get followParcel => 'Suivre le colis';

  @override
  String get printLabel => 'Imprimer l’étiquette';

  @override
  String get labelHint => 'Collez l’étiquette sur le colis avant le passage du transporteur.';

  @override
  String get collection => 'Le transporteur viendra chercher le colis à votre adresse. Numéro d’enlèvement :';

  @override
  String get invoice => 'Télécharger la facture (PDF)';

  @override
  String get bookingCarrier => 'Nous réservons le transporteur. Vous recevrez l’étiquette et le jour d’enlèvement par e-mail.';

  @override
  String get payNow => 'Payer maintenant';

  @override
  String get payNowHint => 'Le paiement ouvre la page sécurisée de Stripe dans le navigateur. Revenez ici et actualisez après avoir payé.';

  @override
  String get demoPay => 'Payer (test, sans argent)';

  @override
  String get demoPayHint => 'Les paiements par carte ne sont pas activés ici ; ce paiement test est utilisé.';

  @override
  String get refresh => 'Actualiser';

  @override
  String get shipmentUpdates => 'Mises à jour de l’expédition';

  @override
  String get myBookings => 'Mes réservations';

  @override
  String get noBookings => 'Les réservations faites dans cette application apparaissent ici.';

  @override
  String get forgetBooking => 'Retirer de ce téléphone';

  @override
  String get openingSoon => 'Ouverture prochaine';

  @override
  String get soonTitle => 'Envoyez un colis avec le transporteur qui vous convient';

  @override
  String get soonBody =>
      'Kinan Ship vous permettra de saisir un envoi une seule fois, puis de comparer les transporteurs par prix et délai.';

  @override
  String get staffSignIn => 'Connexion du personnel';

  @override
  String get staffOnly => 'Kinan Ship est réservé au personnel de Kinan pour le moment.';

  @override
  String get notAllowed =>
      'Ce compte ne peut pas encore ouvrir Kinan Ship. L’aperçu du personnel doit être activé, pour un compte admin, achats, finance, assistance ou entrepôt.';

  @override
  String get signIn => 'Se connecter';

  @override
  String get password => 'Mot de passe';

  @override
  String get signOut => 'Se déconnecter';

  @override
  String get account => 'Compte';

  @override
  String get settings => 'Réglages';

  @override
  String get preferences => 'Préférences';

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
  String signedInAs(String email) {
    return 'Connecté avec $email';
  }

  @override
  String get footer => '© 2026 KINAN COMMERCE LTD. Tous droits réservés. Société n° 17613327.';

  @override
  String get noConnection => 'Pas de connexion. Vérifiez Internet et réessayez.';

  @override
  String get somethingWrong => 'Une erreur s’est produite. Réessayez.';

  @override
  String get checkShipment => 'Vérifiez les détails de l’envoi';

  @override
  String get checkBooking => 'Vérifiez les détails de la réservation';

  @override
  String get fileNotPdf => 'Impossible d’ouvrir le fichier.';

  @override
  String upTo(num n) {
    return '$n colis maximum par envoi';
  }

  @override
  String get visitShop => 'Visiter la boutique';

  @override
  String get deleteAccount => 'Supprimer le compte';

  @override
  String get deleteNote =>
      'Les réservations Kinan Ship ne sont pas annulées : les colis déjà réservés seront livrés. Ce téléphone les oublie ; conservez d’abord les e-mails de réservation.';

  @override
  String get continueWithApple => 'Continuer avec Apple';

  @override
  String get continueWithGoogle => 'Continuer avec Google';

  @override
  String get browserWaiting => 'Terminez la connexion dans le navigateur, puis revenez ici.';

  @override
  String get orEmail => 'Ou avec e-mail et mot de passe';

  @override
  String get stShort => 'Mon stockage';

  @override
  String get stTitle => 'Mes colis dans les entrepôts KINAN';

  @override
  String get stEmpty => 'Aucun colis dans nos entrepôts pour le moment.';

  @override
  String get stSend => 'Envoyer';

  @override
  String get stReady => 'Prêt à envoyer';

  @override
  String get stBooked => 'Réservé avec Kinan Ship';

  @override
  String get stService => 'Un service est en cours';

  @override
  String get stMeasure => 'L’entrepôt doit d’abord le mesurer';

  @override
  String get stRepack => 'L’entrepôt le remballe';

  @override
  String get stSupport => 'Écrivez au support';

  @override
  String get stRepackAll => 'Nous remballons chaque colis dans un emballage KINAN avant son départ.';

  @override
  String get stInspection => 'Contrôle en photos';

  @override
  String get stInspectionText => 'Nous ouvrons un colis, le contrôlons et vous envoyons des photos.';

  @override
  String get stCombine => 'Regrouper dans un carton';

  @override
  String get stCombineText => 'Nous mettons 2 colis ou plus dans un carton : vous payez l’envoi une seule fois.';

  @override
  String get stPerParcel => 'par colis';

  @override
  String get stFree => 'Gratuit';

  @override
  String get stContinue => 'Continuer';

  @override
  String get stChooseOne => 'Choisissez un colis';

  @override
  String get stChooseMore => 'Choisissez 2 colis ou plus';

  @override
  String get stNote => 'Note pour l’entrepôt (facultatif)';

  @override
  String get stServices => 'Vos services';

  @override
  String get stPhoto => 'Photo de contrôle';

  @override
  String get stLooksRight => 'Tout est correct';

  @override
  String get stWrong => 'Il y a un problème';

  @override
  String get stWhatWrong => 'Quel est le problème ?';

  @override
  String get stSendTeam => 'Envoyer à notre équipe';

  @override
  String get stCancelAsked => 'Vous avez demandé l’annulation. Notre équipe annule et vous rembourse.';

  @override
  String get stCancelService => 'Annuler ce service';

  @override
  String get stCancelServiceAsk => 'Annuler ce service ?';

  @override
  String get stKeep => 'Garder';

  @override
  String get stWarehouse => 'Entrepôt';

  @override
  String get coTitle => 'Regrouper mes colis dans un carton';

  @override
  String get coIntro =>
      'Achetez dans plusieurs boutiques en Chine et envoyez tout à un seul entrepôt. Nous attendons vos colis, les mettons dans un carton et vous montrons la meilleure ligne.';

  @override
  String get coHere => 'Colis reçus :';

  @override
  String get coComing => 'En route :';

  @override
  String get coComplete => 'Tout ce que vous attendiez est arrivé.';

  @override
  String get coWaited => 'L’attente maximale choisie est terminée.';

  @override
  String get coStorage => 'Votre stockage gratuit se termine ou est terminé.';

  @override
  String get coFull => 'Le carton est plein.';

  @override
  String get coFreeUntil => 'Stockage gratuit jusqu’au :';

  @override
  String get coBest => 'Meilleure ligne actuelle :';

  @override
  String get coSave => 'Dans un seul carton, vous économisez environ';

  @override
  String get coLeaves => 'Départ :';

  @override
  String get coEstimate => 'Estimation de l’envoi seul. Vous voyez le prix exact avant de payer.';

  @override
  String get coPack => 'Les mettre dans un carton';

  @override
  String get coLine => 'Choisir une ligne d’envoi';

  @override
  String get coStop => 'Arrêter le regroupement';

  @override
  String get coStopAsk => 'Arrêter le regroupement ? Vos colis restent à l’entrepôt.';

  @override
  String get coDeliverTo => 'Livrer à';

  @override
  String get coHowMany => 'Combien de colis ? (facultatif)';

  @override
  String get coLongest => 'Attente maximale en jours';

  @override
  String get coStart => 'Commencer le regroupement';

  @override
  String get storedParcel => 'Un colis dans notre entrepôt';

  @override
  String get storedNote => 'Notre entrepôt a pesé et mesuré ce colis et le remet au transporteur.';

  @override
  String get storedOther => 'Envoyer un autre colis';

  @override
  String get storedSender => 'L’expéditeur est notre entrepôt. Nous vous envoyons la facture et le numéro de suivi par e-mail.';

  @override
  String get storedHandover => 'Notre entrepôt remet le colis au transporteur';

  @override
  String get kinanWarehouse => 'Entrepôt Kinan';

  @override
  String get noWarehouse => 'Aucun';

  @override
  String get cancelBooking => 'Annuler cette réservation';

  @override
  String get cancelBookingAsk => 'Annuler cette réservation ?';

  @override
  String get cancelBookingAsked => 'Vous avez demandé l’annulation. Notre équipe annule la réservation et vous rembourse.';
}
