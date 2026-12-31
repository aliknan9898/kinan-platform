// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'account_localizations.dart';

// ignore_for_file: type=lint

/// The translations for French (`fr`).
class AccountLocalizationsFr extends AccountLocalizations {
  AccountLocalizationsFr([String locale = 'fr']) : super(locale);

  @override
  String get title => 'Supprimer votre compte';

  @override
  String get intro =>
      'C’est votre compte dans toutes les applications Kinan et sur kinan.shop. Sa suppression est définitive et ne peut pas être annulée.';

  @override
  String get removedHeading => 'Supprimé immédiatement';

  @override
  String get removedProfile =>
      'Votre profil : nom, adresse e-mail, numéro de téléphone et adresses enregistrées';

  @override
  String get removedSignIn =>
      'Votre connexion sur chaque appareil et le lien avec Apple, Google ou Facebook';

  @override
  String get removedCards => 'Cartes de paiement enregistrées';

  @override
  String get removedOther =>
      'Votre panier, votre liste d’envies, les boutiques suivies, vos centres d’intérêt et « J’aime », et ce que cette application conserve sur ce téléphone';

  @override
  String get removedReviews =>
      'Les avis et questions que vous avez écrits restent sur les produits, sans votre nom';

  @override
  String get keptHeading => 'Conservé car la loi l’exige';

  @override
  String get keptBody =>
      'Les données des commandes, expéditions et paiements, y compris les informations de livraison, sont conservées aussi longtemps que l’exigent les lois fiscales et comptables.';

  @override
  String get checkFailed =>
      'Nous n’avons pas pu vérifier votre compte. Vérifiez votre connexion et réessayez.';

  @override
  String get retry => 'Réessayer';

  @override
  String get blockedOrders =>
      'Vous avez une commande en route. Vous pourrez supprimer le compte une fois qu’elle sera livrée ou annulée.';

  @override
  String get blockedReturns =>
      'Vous avez un retour en cours. Vous pourrez supprimer le compte une fois qu’il sera terminé.';

  @override
  String refundBalance(String amount) {
    return 'Il vous reste un solde de remboursement de $amount. Il est perdu à la suppression du compte.';
  }

  @override
  String get refundForfeit => 'Je renonce à mon solde de remboursement';

  @override
  String get understand =>
      'Je comprends que mon compte sera supprimé définitivement';

  @override
  String get password => 'Mot de passe';

  @override
  String get passwordHelp =>
      'Saisissez votre mot de passe pour confirmer votre identité.';

  @override
  String get reauthHelp =>
      'Pour confirmer votre identité, reconnectez-vous au même compte.';

  @override
  String get deleteWithPassword => 'Supprimer mon compte';

  @override
  String get deleteWithApple => 'Confirmer avec Apple et supprimer';

  @override
  String get deleteWithGoogle => 'Confirmer avec Google et supprimer';

  @override
  String get googleWaiting =>
      'Terminez dans le navigateur. Le compte est supprimé à votre retour.';

  @override
  String get done => 'Votre compte a été supprimé.';

  @override
  String get sessionEnded =>
      'Vous avez été déconnecté. Si votre compte existe encore, connectez-vous et réessayez.';

  @override
  String get wrongPassword => 'Ce mot de passe n’est pas correct.';

  @override
  String get confirmAgain =>
      'Confirmez de nouveau votre identité, puis supprimez le compte.';

  @override
  String get otherAccount =>
      'Cette connexion correspond à un autre compte. Utilisez le compte avec lequel vous êtes connecté.';

  @override
  String get notAllowed =>
      'Ce compte ne peut pas être supprimé depuis l’application. Contactez l’assistance.';

  @override
  String get failed =>
      'Impossible de joindre Kinan. Votre compte n’a peut-être pas été supprimé. Réessayez.';

  @override
  String get continueWithFacebook => 'Continuer avec Facebook';

  @override
  String get continueWithWhatsApp => 'Continuer avec WhatsApp';

  @override
  String get whatsAppTitle => 'Se connecter avec WhatsApp';

  @override
  String get mobileNumber => 'Numéro de mobile';

  @override
  String get whatsAppHelp =>
      'Avec l’indicatif du pays. Nous vous envoyons un code à 6 chiffres sur WhatsApp.';

  @override
  String get sendCode => 'Envoyer le code';

  @override
  String codeSentTo(String phone) {
    return 'Nous avons envoyé un code au $phone';
  }

  @override
  String get sixDigitCode => 'Code à 6 chiffres';

  @override
  String get nameForNew => 'Votre nom (nouveaux clients)';

  @override
  String get signInWithCode => 'Se connecter';

  @override
  String get confirmCode => 'Confirmer';

  @override
  String get newCode => 'Envoyer un nouveau code';

  @override
  String get browserWaiting =>
      'Terminez la connexion dans le navigateur, puis revenez ici.';

  @override
  String get report => 'Signaler';

  @override
  String get reportTitle => 'Signaler ce contenu';

  @override
  String get reportHint =>
      'Dites-nous ce qui ne va pas. Notre équipe vérifie chaque signalement. Votre nom n’est montré à personne.';

  @override
  String get reportOffensive => 'Offensant ou haineux';

  @override
  String get reportSexual => 'Contenu sexuel';

  @override
  String get reportIllegal => 'Illégal ou dangereux';

  @override
  String get reportMisleading => 'Faux ou trompeur';

  @override
  String get reportSpam => 'Spam';

  @override
  String get reportOther => 'Autre chose';

  @override
  String get reportNote => 'Ajouter des détails (facultatif)';

  @override
  String get reportSend => 'Envoyer le signalement';

  @override
  String get reportSent => 'Merci. Notre équipe va vérifier.';

  @override
  String get reportFailed =>
      'Le signalement n’a pas pu être envoyé. Réessayez ou écrivez-nous depuis kinan.shop/contact.';
}
