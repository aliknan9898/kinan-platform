// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'admin_localizations.dart';

// ignore_for_file: type=lint

/// The translations for German (`de`).
class AdminLocalizationsDe extends AdminLocalizations {
  AdminLocalizationsDe([String locale = 'de']) : super(locale);

  @override
  String get appTitle => 'KINAN Admin';

  @override
  String get configError => 'Diese Version ist falsch konfiguriert. Installieren Sie die offizielle App KINAN Admin.';

  @override
  String get staffSignIn => 'Team-Anmeldung';

  @override
  String get staffOnly => 'Für den Inhaber von KINAN und das Team. Der Inhaber meldet sich mit Google an, Mitarbeitende mit der E-Mail-Adresse und dem Passwort, die sie vom Inhaber erhalten haben.';

  @override
  String get continueWithGoogle => 'Weiter mit Google';

  @override
  String get googleWaiting => 'Schließen Sie die Anmeldung mit Google im Browser ab und kehren Sie dann hierher zurück.';

  @override
  String get orEmail => 'oder mit E-Mail';

  @override
  String get email => 'E-Mail';

  @override
  String get password => 'Passwort';

  @override
  String get signIn => 'Anmelden';

  @override
  String get notStaff => 'Dieses Konto hat keinen Zugriff auf KINAN Admin. Verwenden Sie das Konto, das der Inhaber für Sie eingerichtet hat.';

  @override
  String get tabHome => 'Start';

  @override
  String get tabStaff => 'Personal';

  @override
  String get tabSettings => 'Einstellungen';

  @override
  String get roleOwner => 'Inhaber';

  @override
  String get roleLimited => 'Eingeschränkter Zugriff';

  @override
  String get roleStaff => 'Team';

  @override
  String get revenue30d => 'Umsatz · letzte 30 Tage';

  @override
  String changeVsPrevious(String change) {
    return '$change gegenüber den 30 Tagen davor';
  }

  @override
  String get activeOrders => 'Aktive Bestellungen';

  @override
  String get orders30d => 'Bestellungen · 30 Tage';

  @override
  String get pendingProducts => 'Zu prüfende Produkte';

  @override
  String get activeSellers => 'Aktive Verkäufer';

  @override
  String get dailyRevenue => 'Tagesumsatz · 14 Tage';

  @override
  String dailyRevenueSummary(String total, int days) {
    return 'Diagramm des Tagesumsatzes: $total in $days Tagen';
  }

  @override
  String get needsAttention => 'Handlungsbedarf';

  @override
  String get nothingNeedsAttention => 'Im Moment besteht kein Handlungsbedarf.';

  @override
  String get limitedNote => 'Es werden nur die Bereiche angezeigt, die Sie nutzen dürfen.';

  @override
  String get mySections => 'Meine Bereiche';

  @override
  String get noSectionsYet => 'Noch keine Bereiche';

  @override
  String get askOwner => 'Bitten Sie den Inhaber um Zugriff auf die Bereiche, die Sie für Ihre Arbeit brauchen.';

  @override
  String get money => 'Geld';

  @override
  String get noAccess => 'Kein Zugriff';

  @override
  String get view => 'Ansehen';

  @override
  String get manage => 'Verwalten';

  @override
  String get searchStaff => 'Nach Name oder E-Mail suchen';

  @override
  String get noEmployees => 'Noch keine Mitarbeitenden';

  @override
  String get noEmployeesBody => 'Fügen Sie Mitarbeitende im Admin-Bereich der Website hinzu (Personal und Aktivität); sie erscheinen dann hier.';

  @override
  String get online => 'Online';

  @override
  String get offline => 'Offline';

  @override
  String get suspended => 'Gesperrt';

  @override
  String get moneyGrantTitle => 'Zugriff auf einen Geld-Bereich geben?';

  @override
  String moneyGrantBody(String section) {
    return '„$section“ bewegt Geld oder zeigt Geldbeträge an. Geben Sie den Zugriff nur einer Person, der Sie das anvertrauen.';
  }

  @override
  String get cancel => 'Abbrechen';

  @override
  String get grant => 'Zugriff geben';

  @override
  String get saved => 'Gespeichert';

  @override
  String get accountActive => 'Konto aktiv';

  @override
  String get activeBody => 'Kann sich anmelden und die Bereiche unten nutzen.';

  @override
  String get suspendedBody => 'Gesperrt: überall abgemeldet, Anmeldung nicht möglich.';

  @override
  String get sectionAccess => 'Zugriff auf Bereiche';

  @override
  String get sectionAccessBody => 'Standardmäßig ist nichts freigegeben. „Ansehen“ erlaubt das Lesen eines Bereichs, „Verwalten“ auch das Handeln darin.';

  @override
  String get fixedRoleBody => 'Dieses Teammitglied hat eine feste Rolle aus der Zeit vor dem Zugriff pro Bereich; ändern Sie sie auf der Website.';

  @override
  String get saveChanges => 'Änderungen speichern';

  @override
  String get activityLog => 'Aktivitätsprotokoll';

  @override
  String get noActivity => 'Noch keine Aktivität.';

  @override
  String get preferences => 'Präferenzen';

  @override
  String get language => 'Sprache';

  @override
  String get theme => 'Darstellung';

  @override
  String get light => 'Hell';

  @override
  String get dark => 'Dunkel';

  @override
  String signedInAs(String email) {
    return 'Angemeldet als $email';
  }

  @override
  String get signOut => 'Abmelden';

  @override
  String get legal => 'Rechtliches';

  @override
  String get privacy => 'Datenschutz';

  @override
  String get secOverview => 'Übersicht';

  @override
  String get secNotifications => 'Benachrichtigungen';

  @override
  String get secTasks => 'Aufgaben';

  @override
  String get secExceptions => 'Ausnahmen';

  @override
  String get secOrders => 'Bestellungen';

  @override
  String get secProcurement => 'Einkauf der Bestellungen bei Lieferanten';

  @override
  String get secCancellations => 'Bestellungen stornieren und erstatten';

  @override
  String get secReturns => 'Rückgaben';

  @override
  String get secRequests => 'Artikelanfragen';

  @override
  String get secReviews => 'Bewertungen';

  @override
  String get secListings => 'Produktprüfung';

  @override
  String get secSellers => 'Verkäufer und Identitätsprüfungen';

  @override
  String get secUsers => 'Benutzerliste';

  @override
  String get secWallets => 'Kundenguthaben';

  @override
  String get secPayouts => 'Auszahlungen an Verkäufer';

  @override
  String get secReports => 'Berichte und Hauptbuch';

  @override
  String get secCoupons => 'Rabattcodes';

  @override
  String get secDeals => 'Angebote und Kampagnen';

  @override
  String get secDeliveryAudit => 'Lieferprüfung';

  @override
  String get secActivity => 'Aktivitätsprotokoll von Kunden und Verkäufern';

  @override
  String get tabOrders => 'Bestellungen';

  @override
  String get tabInbox => 'Posteingang';

  @override
  String get tabMore => 'Mehr';

  @override
  String get filterAll => 'Alle';

  @override
  String get statusPaid => 'Bezahlt';

  @override
  String get statusProcuring => 'Im Einkauf';

  @override
  String get statusAttention => 'Handlungsbedarf';

  @override
  String get statusShipped => 'Versandt';

  @override
  String get statusDelivered => 'Zugestellt';

  @override
  String get statusCancelled => 'Storniert';

  @override
  String get noOrders => 'Keine Bestellungen hier';

  @override
  String get noOrdersBody => 'Bestellungen mit diesem Status erscheinen hier.';

  @override
  String itemsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count Artikel', one: '1 Artikel');
    return '$_temp0';
  }

  @override
  String get testPayment => 'Testzahlung';

  @override
  String get orderItems => 'Artikel';

  @override
  String get subtotal => 'Zwischensumme';

  @override
  String get shipping => 'Versand';

  @override
  String get total => 'Gesamt';

  @override
  String get deliverTo => 'Liefern an';

  @override
  String get subOrders => 'Nach Shop';

  @override
  String get history => 'Verlauf';

  @override
  String get websiteOnlyNote => 'Stornieren, Erstatten, Einkaufen bei Lieferanten und Auszahlen an Verkäufer bleiben auf der Website, bis der Inhaber sie in der App freigibt.';

  @override
  String get openOnWebsite => 'Auf der Website öffnen';

  @override
  String get notificationsTitle => 'Benachrichtigungen';

  @override
  String get exceptionsTitle => 'Ausnahmen';

  @override
  String get tasksTitle => 'Aufgaben';

  @override
  String unreadCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count ungelesen', one: '1 ungelesen', zero: 'Alles gelesen');
    return '$_temp0';
  }

  @override
  String get markAllRead => 'Alle als gelesen markieren';

  @override
  String get noNotifications => 'Keine Benachrichtigungen';

  @override
  String get critical => 'Kritisch';

  @override
  String get warning => 'Warnung';

  @override
  String get noExceptions => 'Nichts hängt fest';

  @override
  String get noExceptionsBody => 'Fehlgeschlagene Einkäufe, festhängende Bestellungen und Lagerprobleme erscheinen hier.';

  @override
  String exceptionsSummary(int total, int urgent) {
    return '$total offen · $urgent dringend';
  }

  @override
  String get urgent => 'Dringend';

  @override
  String assignedTo(String name) {
    return 'Zugewiesen an $name';
  }

  @override
  String get taskPending => 'Offen';

  @override
  String get taskInProgress => 'In Arbeit';

  @override
  String get taskBlocked => 'Blockiert';

  @override
  String get taskCompleted => 'Erledigt';

  @override
  String get priorityHigh => 'Hoch';

  @override
  String get priorityMedium => 'Mittel';

  @override
  String get priorityLow => 'Niedrig';

  @override
  String get overdue => 'Überfällig';

  @override
  String get newTask => 'Neue Aufgabe';

  @override
  String get taskTitle => 'Was zu tun ist';

  @override
  String get create => 'Erstellen';

  @override
  String get taskStart => 'Starten';

  @override
  String get taskDone => 'Als erledigt markieren';

  @override
  String get noTasks => 'Keine offenen Aufgaben';

  @override
  String get noTasksBody => 'Aufgaben, die Sie hinzufügen oder die aus Ausnahmen entstehen, erscheinen hier.';

  @override
  String get approvalsTitle => 'Freigaben';

  @override
  String waitingReview(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count Produkte warten auf Prüfung', one: '1 Produkt wartet auf Prüfung');
    return '$_temp0';
  }

  @override
  String get noApprovals => 'Nichts freizugeben';

  @override
  String get noApprovalsBody => 'Produkte, die Verkäufer zur Prüfung einreichen, erscheinen hier.';

  @override
  String variantsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count Varianten', one: '1 Variante');
    return '$_temp0';
  }

  @override
  String marginPct(String pct) {
    return 'Niedrigste Marge $pct';
  }

  @override
  String get approve => 'Freigeben';

  @override
  String get reject => 'Ablehnen';

  @override
  String get approveTitle => 'Dieses Produkt veröffentlichen?';

  @override
  String approveBody(String title) {
    return '„$title“ wird für Kunden im Shop sichtbar.';
  }

  @override
  String get approved => 'Freigegeben und veröffentlicht';

  @override
  String get rejectTitle => 'Dieses Produkt ablehnen';

  @override
  String get rejectReason => 'Grund';

  @override
  String get rejectReasonHelp => 'Der Verkäufer liest dies, um das Produkt zu korrigieren.';

  @override
  String get rejected => 'Abgelehnt; der Verkäufer wurde über den Grund informiert';

  @override
  String get returnsTitle => 'Rückgaben';

  @override
  String get noReturns => 'Keine Rückgaben';

  @override
  String get returnRequested => 'Wartet auf Entscheidung';

  @override
  String get returnApproved => 'Genehmigt';

  @override
  String get returnRejected => 'Abgelehnt';

  @override
  String get returnRefunding => 'Wird erstattet';

  @override
  String get returnRefunded => 'Erstattet';

  @override
  String get requestsTitle => 'Artikelanfragen';

  @override
  String get noRequests => 'Keine Artikelanfragen';

  @override
  String get untitledRequest => 'Produktanfrage';

  @override
  String get requestNew => 'Neu';

  @override
  String get requestQuoted => 'Preis gesendet';

  @override
  String get requestListed => 'Im Shop';

  @override
  String get requestDeclined => 'Abgelehnt';

  @override
  String get requestAccepted => 'Angenommen';

  @override
  String ourReply(String reply) {
    return 'Unsere Antwort: $reply';
  }

  @override
  String qtyCount(int count) {
    return 'Menge $count';
  }

  @override
  String get answer => 'Antworten';

  @override
  String get replyToCustomer => 'Dem Kunden antworten';

  @override
  String get replyHelp => 'Preisangebote werden auf der Website erstellt.';

  @override
  String get declineRequest => 'Diese Anfrage ablehnen';

  @override
  String get send => 'Senden';

  @override
  String get moneyTitle => 'Geld';

  @override
  String get ledgerTitle => 'Hauptbuch';

  @override
  String get ledgerBalanced => 'Ausgeglichen';

  @override
  String get ledgerUnbalanced => 'Nicht ausgeglichen';

  @override
  String get debits => 'Soll';

  @override
  String get credits => 'Haben';

  @override
  String get postings => 'Buchungen';

  @override
  String pendingPurchaseApprovals(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count Lieferanteneinkäufe warten auf den Inhaber', one: '1 Lieferanteneinkauf wartet auf den Inhaber');
    return '$_temp0';
  }

  @override
  String get withdrawalsTitle => 'Auszahlungen an Verkäufer';

  @override
  String get noWithdrawalsWaiting => 'Keine Auszahlungen ausstehend';

  @override
  String withdrawalsWaiting(int count, String amount) {
    return '$count ausstehend · $amount';
  }

  @override
  String netAfterFee(String amount) {
    return 'Netto $amount';
  }

  @override
  String get payoutRequested => 'Wartend';

  @override
  String get payoutPaid => 'Bezahlt';

  @override
  String get payoutRejected => 'Abgelehnt';
}
