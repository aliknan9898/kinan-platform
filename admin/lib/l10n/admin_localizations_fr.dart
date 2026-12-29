// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'admin_localizations.dart';

// ignore_for_file: type=lint

/// The translations for French (`fr`).
class AdminLocalizationsFr extends AdminLocalizations {
  AdminLocalizationsFr([String locale = 'fr']) : super(locale);

  @override
  String get appTitle => 'KINAN Admin';

  @override
  String get configError => 'Cette version est mal configurée. Installez l’application officielle KINAN Admin.';

  @override
  String get staffSignIn => 'Connexion de l’équipe';

  @override
  String get staffOnly => 'Pour le propriétaire de KINAN et son équipe. Le propriétaire se connecte avec Google ; les employés avec l’e-mail et le mot de passe qu’il leur a donnés.';

  @override
  String get continueWithGoogle => 'Continuer avec Google';

  @override
  String get googleWaiting => 'Terminez la connexion avec Google dans votre navigateur, puis revenez ici.';

  @override
  String get orEmail => 'ou par e-mail';

  @override
  String get email => 'E-mail';

  @override
  String get password => 'Mot de passe';

  @override
  String get signIn => 'Se connecter';

  @override
  String get notStaff => 'Ce compte n’a pas accès à KINAN Admin. Utilisez le compte que le propriétaire a créé pour vous.';

  @override
  String get tabHome => 'Accueil';

  @override
  String get tabStaff => 'Personnel';

  @override
  String get tabSettings => 'Réglages';

  @override
  String get roleOwner => 'Propriétaire';

  @override
  String get roleLimited => 'Accès limité';

  @override
  String get roleStaff => 'Équipe';

  @override
  String get revenue30d => 'Chiffre d’affaires · 30 derniers jours';

  @override
  String changeVsPrevious(String change) {
    return '$change par rapport aux 30 jours précédents';
  }

  @override
  String get activeOrders => 'Commandes actives';

  @override
  String get orders30d => 'Commandes · 30 jours';

  @override
  String get pendingProducts => 'Produits à vérifier';

  @override
  String get activeSellers => 'Vendeurs actifs';

  @override
  String get dailyRevenue => 'Chiffre d’affaires quotidien · 14 jours';

  @override
  String dailyRevenueSummary(String total, int days) {
    return 'Graphique du chiffre d’affaires quotidien : $total sur $days jours';
  }

  @override
  String get needsAttention => 'À traiter';

  @override
  String get nothingNeedsAttention => 'Rien à traiter pour le moment.';

  @override
  String get limitedNote => 'Seules les sections que vous pouvez utiliser sont affichées.';

  @override
  String get mySections => 'Mes sections';

  @override
  String get noSectionsYet => 'Aucune section pour l’instant';

  @override
  String get askOwner => 'Demandez au propriétaire l’accès aux sections dont vous avez besoin pour votre travail.';

  @override
  String get money => 'Argent';

  @override
  String get noAccess => 'Aucun accès';

  @override
  String get view => 'Voir';

  @override
  String get manage => 'Gérer';

  @override
  String get searchStaff => 'Rechercher par nom ou e-mail';

  @override
  String get noEmployees => 'Aucun employé pour l’instant';

  @override
  String get noEmployeesBody => 'Ajoutez des employés dans Admin sur le site (Personnel et activité) ; ils apparaîtront ici.';

  @override
  String get online => 'En ligne';

  @override
  String get offline => 'Hors ligne';

  @override
  String get suspended => 'Suspendu';

  @override
  String get moneyGrantTitle => 'Donner accès à une section Argent ?';

  @override
  String moneyGrantBody(String section) {
    return '« $section » déplace ou affiche de l’argent. Ne donnez cet accès qu’à une personne de confiance.';
  }

  @override
  String get cancel => 'Annuler';

  @override
  String get grant => 'Donner accès';

  @override
  String get saved => 'Enregistré';

  @override
  String get accountActive => 'Compte actif';

  @override
  String get activeBody => 'Peut se connecter et utiliser les sections ci-dessous.';

  @override
  String get suspendedBody => 'Suspendu : déconnecté partout, ne peut plus se connecter.';

  @override
  String get sectionAccess => 'Accès aux sections';

  @override
  String get sectionAccessBody => 'Aucun accès n’est donné par défaut. Voir permet de lire une section ; Gérer permet aussi d’y agir.';

  @override
  String get fixedRoleBody => 'Ce membre de l’équipe a un rôle fixe antérieur aux accès par section ; modifiez-le sur le site.';

  @override
  String get saveChanges => 'Enregistrer les modifications';

  @override
  String get activityLog => 'Journal d’activité';

  @override
  String get noActivity => 'Aucune activité pour l’instant.';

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
  String signedInAs(String email) {
    return 'Connecté avec $email';
  }

  @override
  String get signOut => 'Se déconnecter';

  @override
  String get legal => 'Mentions légales';

  @override
  String get privacy => 'Confidentialité';

  @override
  String get secOverview => 'Vue d’ensemble';

  @override
  String get secNotifications => 'Notifications';

  @override
  String get secTasks => 'Tâches';

  @override
  String get secExceptions => 'Anomalies';

  @override
  String get secOrders => 'Commandes';

  @override
  String get secProcurement => 'Achat des commandes auprès des fournisseurs';

  @override
  String get secCancellations => 'Annuler et rembourser des commandes';

  @override
  String get secReturns => 'Retours';

  @override
  String get secRequests => 'Demandes d’articles';

  @override
  String get secReviews => 'Avis';

  @override
  String get secListings => 'Vérification des produits';

  @override
  String get secSellers => 'Vendeurs et contrôles d’identité';

  @override
  String get secUsers => 'Liste des utilisateurs';

  @override
  String get secWallets => 'Portefeuilles clients';

  @override
  String get secPayouts => 'Retraits des vendeurs';

  @override
  String get secReports => 'Rapports et grand livre';

  @override
  String get secCoupons => 'Codes de réduction';

  @override
  String get secDeals => 'Offres et campagnes';

  @override
  String get secDeliveryAudit => 'Audit des livraisons';

  @override
  String get secActivity => 'Journal d’activité des clients et vendeurs';

  @override
  String get tabOrders => 'Commandes';

  @override
  String get tabInbox => 'Boîte de réception';

  @override
  String get tabMore => 'Plus';

  @override
  String get filterAll => 'Tout';

  @override
  String get statusPaid => 'Payé';

  @override
  String get statusProcuring => 'Achat en cours';

  @override
  String get statusAttention => 'À traiter';

  @override
  String get statusShipped => 'Expédié';

  @override
  String get statusDelivered => 'Livré';

  @override
  String get statusCancelled => 'Annulé';

  @override
  String get noOrders => 'Aucune commande ici';

  @override
  String get noOrdersBody => 'Les commandes ayant ce statut s’afficheront ici.';

  @override
  String itemsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count articles', one: '1 article');
    return '$_temp0';
  }

  @override
  String get testPayment => 'Paiement test';

  @override
  String get orderItems => 'Articles';

  @override
  String get subtotal => 'Sous-total';

  @override
  String get shipping => 'Livraison';

  @override
  String get total => 'Total';

  @override
  String get deliverTo => 'Livrer à';

  @override
  String get subOrders => 'Par boutique';

  @override
  String get history => 'Historique';

  @override
  String get websiteOnlyNote => 'L’annulation, le remboursement, l’achat aux fournisseurs et le paiement des vendeurs restent sur le site jusqu’à ce que le propriétaire les autorise dans l’application.';

  @override
  String get openOnWebsite => 'Ouvrir sur le site';

  @override
  String get notificationsTitle => 'Notifications';

  @override
  String get exceptionsTitle => 'Anomalies';

  @override
  String get tasksTitle => 'Tâches';

  @override
  String unreadCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count non lues', one: '1 non lue', zero: 'Tout est lu');
    return '$_temp0';
  }

  @override
  String get markAllRead => 'Tout marquer comme lu';

  @override
  String get noNotifications => 'Aucune notification';

  @override
  String get critical => 'Critique';

  @override
  String get warning => 'Avertissement';

  @override
  String get noExceptions => 'Rien n’est bloqué';

  @override
  String get noExceptionsBody => 'Les achats échoués, les commandes bloquées et les problèmes d’entrepôt s’affichent ici.';

  @override
  String exceptionsSummary(int total, int urgent) {
    return '$total ouverts · $urgent urgents';
  }

  @override
  String get urgent => 'Urgent';

  @override
  String assignedTo(String name) {
    return 'Attribué à $name';
  }

  @override
  String get taskPending => 'À faire';

  @override
  String get taskInProgress => 'En cours';

  @override
  String get taskBlocked => 'Bloqué';

  @override
  String get taskCompleted => 'Terminé';

  @override
  String get priorityHigh => 'Élevée';

  @override
  String get priorityMedium => 'Moyenne';

  @override
  String get priorityLow => 'Faible';

  @override
  String get overdue => 'En retard';

  @override
  String get newTask => 'Nouvelle tâche';

  @override
  String get taskTitle => 'Ce qu’il faut faire';

  @override
  String get create => 'Créer';

  @override
  String get taskStart => 'Commencer';

  @override
  String get taskDone => 'Marquer comme terminé';

  @override
  String get noTasks => 'Aucune tâche ouverte';

  @override
  String get noTasksBody => 'Les tâches que vous ajoutez et celles créées à partir d’anomalies s’affichent ici.';

  @override
  String get approvalsTitle => 'Approbations';

  @override
  String waitingReview(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count produits en attente de vérification', one: '1 produit en attente de vérification');
    return '$_temp0';
  }

  @override
  String get noApprovals => 'Rien à approuver';

  @override
  String get noApprovalsBody => 'Les produits soumis par les vendeurs s’affichent ici.';

  @override
  String variantsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count variantes', one: '1 variante');
    return '$_temp0';
  }

  @override
  String marginPct(String pct) {
    return 'Marge la plus basse $pct';
  }

  @override
  String get approve => 'Approuver';

  @override
  String get reject => 'Refuser';

  @override
  String get approveTitle => 'Publier ce produit ?';

  @override
  String approveBody(String title) {
    return '« $title » sera visible par les clients dans la boutique.';
  }

  @override
  String get approved => 'Approuvé et publié';

  @override
  String get rejectTitle => 'Refuser ce produit';

  @override
  String get rejectReason => 'Motif';

  @override
  String get rejectReasonHelp => 'Le vendeur lit ce message pour corriger le produit.';

  @override
  String get rejected => 'Refusé ; le motif a été communiqué au vendeur';

  @override
  String get returnsTitle => 'Retours';

  @override
  String get noReturns => 'Aucun retour';

  @override
  String get returnRequested => 'En attente d’une décision';

  @override
  String get returnApproved => 'Approuvé';

  @override
  String get returnRejected => 'Refusé';

  @override
  String get returnRefunding => 'Remboursement en cours';

  @override
  String get returnRefunded => 'Remboursé';

  @override
  String get requestsTitle => 'Demandes d’articles';

  @override
  String get noRequests => 'Aucune demande d’article';

  @override
  String get untitledRequest => 'Demande de produit';

  @override
  String get requestNew => 'Nouveau';

  @override
  String get requestQuoted => 'Prix envoyé';

  @override
  String get requestListed => 'Dans la boutique';

  @override
  String get requestDeclined => 'Refusé';

  @override
  String get requestAccepted => 'Accepté';

  @override
  String ourReply(String reply) {
    return 'Notre réponse : $reply';
  }

  @override
  String qtyCount(int count) {
    return 'Qté $count';
  }

  @override
  String get answer => 'Répondre';

  @override
  String get replyToCustomer => 'Répondre au client';

  @override
  String get replyHelp => 'Les prix se proposent sur le site.';

  @override
  String get declineRequest => 'Refuser cette demande';

  @override
  String get send => 'Envoyer';

  @override
  String get moneyTitle => 'Argent';

  @override
  String get ledgerTitle => 'Grand livre';

  @override
  String get ledgerBalanced => 'Équilibré';

  @override
  String get ledgerUnbalanced => 'Non équilibré';

  @override
  String get debits => 'Débits';

  @override
  String get credits => 'Crédits';

  @override
  String get postings => 'Écritures';

  @override
  String pendingPurchaseApprovals(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count achats fournisseurs attendent le propriétaire', one: '1 achat fournisseur attend le propriétaire');
    return '$_temp0';
  }

  @override
  String get withdrawalsTitle => 'Retraits des vendeurs';

  @override
  String get noWithdrawalsWaiting => 'Aucun retrait en attente';

  @override
  String withdrawalsWaiting(int count, String amount) {
    return '$count en attente · $amount';
  }

  @override
  String netAfterFee(String amount) {
    return 'Net $amount';
  }

  @override
  String get payoutRequested => 'En attente';

  @override
  String get payoutPaid => 'Payé';

  @override
  String get payoutRejected => 'Refusé';
}
