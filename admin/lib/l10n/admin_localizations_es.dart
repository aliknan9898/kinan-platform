// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'admin_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Spanish (`es`).
class AdminLocalizationsEs extends AdminLocalizations {
  AdminLocalizationsEs([String locale = 'es']) : super(locale);

  @override
  String get appTitle => 'KINAN Admin';

  @override
  String get configError => 'Esta versión está mal configurada. Instala la aplicación oficial KINAN Admin.';

  @override
  String get staffSignIn => 'Acceso del equipo';

  @override
  String get staffOnly => 'Para el propietario de KINAN y su equipo. El propietario entra con Google; los empleados, con el correo y la contraseña que les dio el propietario.';

  @override
  String get continueWithGoogle => 'Continuar con Google';

  @override
  String get googleWaiting => 'Termina de iniciar sesión con Google en el navegador y vuelve aquí.';

  @override
  String get orEmail => 'o con el correo';

  @override
  String get email => 'Correo electrónico';

  @override
  String get password => 'Contraseña';

  @override
  String get signIn => 'Iniciar sesión';

  @override
  String get notStaff => 'Esta cuenta no tiene acceso a KINAN Admin. Usa la cuenta que el propietario creó para ti.';

  @override
  String get tabHome => 'Inicio';

  @override
  String get tabStaff => 'Personal';

  @override
  String get tabSettings => 'Ajustes';

  @override
  String get roleOwner => 'Propietario';

  @override
  String get roleLimited => 'Acceso limitado';

  @override
  String get roleStaff => 'Equipo';

  @override
  String get revenue30d => 'Ingresos · últimos 30 días';

  @override
  String changeVsPrevious(String change) {
    return '$change frente a los 30 días anteriores';
  }

  @override
  String get activeOrders => 'Pedidos activos';

  @override
  String get orders30d => 'Pedidos · 30 días';

  @override
  String get pendingProducts => 'Productos por revisar';

  @override
  String get activeSellers => 'Vendedores activos';

  @override
  String get dailyRevenue => 'Ingresos diarios · 14 días';

  @override
  String dailyRevenueSummary(String total, int days) {
    return 'Gráfico de ingresos diarios: $total en $days días';
  }

  @override
  String get needsAttention => 'Requiere atención';

  @override
  String get nothingNeedsAttention => 'Ahora mismo nada requiere atención.';

  @override
  String get limitedNote => 'Solo se muestran las secciones que puedes usar.';

  @override
  String get mySections => 'Mis secciones';

  @override
  String get noSectionsYet => 'Aún no hay secciones';

  @override
  String get askOwner => 'Pide al propietario acceso a las secciones que necesitas para tu trabajo.';

  @override
  String get money => 'Dinero';

  @override
  String get noAccess => 'Sin acceso';

  @override
  String get view => 'Ver';

  @override
  String get manage => 'Gestionar';

  @override
  String get searchStaff => 'Buscar por nombre o correo';

  @override
  String get noEmployees => 'Aún no hay empleados';

  @override
  String get noEmployeesBody => 'Añade empleados en Admin en la web (Personal y actividad); aparecerán aquí.';

  @override
  String get online => 'En línea';

  @override
  String get offline => 'Sin conexión';

  @override
  String get suspended => 'Suspendido';

  @override
  String get moneyGrantTitle => '¿Dar acceso a una sección de Dinero?';

  @override
  String moneyGrantBody(String section) {
    return '“$section” mueve o muestra dinero. Da acceso solo a alguien de confianza.';
  }

  @override
  String get cancel => 'Cancelar';

  @override
  String get grant => 'Dar acceso';

  @override
  String get saved => 'Guardado';

  @override
  String get accountActive => 'Cuenta activa';

  @override
  String get activeBody => 'Puede iniciar sesión y usar las secciones de abajo.';

  @override
  String get suspendedBody => 'Suspendido: sesión cerrada en todas partes, no puede entrar.';

  @override
  String get sectionAccess => 'Acceso a secciones';

  @override
  String get sectionAccessBody => 'No se da nada por defecto. Ver permite leer una sección; Gestionar permite además actuar en ella.';

  @override
  String get fixedRoleBody => 'Este miembro del equipo tiene un rol fijo anterior al acceso por sección; cámbialo en la web.';

  @override
  String get saveChanges => 'Guardar cambios';

  @override
  String get activityLog => 'Registro de actividad';

  @override
  String get noActivity => 'Aún no hay actividad.';

  @override
  String get preferences => 'Preferencias';

  @override
  String get language => 'Idioma';

  @override
  String get theme => 'Apariencia';

  @override
  String get light => 'Claro';

  @override
  String get dark => 'Oscuro';

  @override
  String signedInAs(String email) {
    return 'Sesión iniciada como $email';
  }

  @override
  String get signOut => 'Cerrar sesión';

  @override
  String get legal => 'Aviso legal';

  @override
  String get privacy => 'Privacidad';

  @override
  String get secOverview => 'Resumen';

  @override
  String get secNotifications => 'Notificaciones';

  @override
  String get secTasks => 'Tareas';

  @override
  String get secExceptions => 'Incidencias';

  @override
  String get secOrders => 'Pedidos';

  @override
  String get secProcurement => 'Compra de pedidos a proveedores';

  @override
  String get secCancellations => 'Cancelar y reembolsar pedidos';

  @override
  String get secReturns => 'Devoluciones';

  @override
  String get secRequests => 'Solicitudes de artículos';

  @override
  String get secReviews => 'Reseñas';

  @override
  String get secListings => 'Revisión de productos';

  @override
  String get secSellers => 'Vendedores y verificación de identidad';

  @override
  String get secUsers => 'Lista de usuarios';

  @override
  String get secWallets => 'Monederos de clientes';

  @override
  String get secPayouts => 'Retiros de vendedores';

  @override
  String get secReports => 'Informes y libro mayor';

  @override
  String get secCoupons => 'Códigos de descuento';

  @override
  String get secDeals => 'Ofertas y campañas';

  @override
  String get secDeliveryAudit => 'Auditoría de entregas';

  @override
  String get secActivity => 'Registro de actividad de clientes y vendedores';

  @override
  String get tabOrders => 'Pedidos';

  @override
  String get tabInbox => 'Bandeja de entrada';

  @override
  String get tabMore => 'Más';

  @override
  String get filterAll => 'Todo';

  @override
  String get statusPaid => 'Pagado';

  @override
  String get statusProcuring => 'En compra';

  @override
  String get statusAttention => 'Requiere atención';

  @override
  String get statusShipped => 'Enviado';

  @override
  String get statusDelivered => 'Entregado';

  @override
  String get statusCancelled => 'Cancelado';

  @override
  String get noOrders => 'No hay pedidos aquí';

  @override
  String get noOrdersBody => 'Los pedidos con este estado aparecerán aquí.';

  @override
  String itemsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count artículos', one: '1 artículo');
    return '$_temp0';
  }

  @override
  String get testPayment => 'Pago de prueba';

  @override
  String get orderItems => 'Artículos';

  @override
  String get subtotal => 'Subtotal';

  @override
  String get shipping => 'Envío';

  @override
  String get total => 'Total';

  @override
  String get deliverTo => 'Entregar a';

  @override
  String get subOrders => 'Por tienda';

  @override
  String get history => 'Historial';

  @override
  String get websiteOnlyNote => 'Cancelar, reembolsar, comprar a proveedores y pagar a vendedores se hace en la web hasta que el propietario lo apruebe en la aplicación.';

  @override
  String get openOnWebsite => 'Abrir en la web';

  @override
  String get notificationsTitle => 'Notificaciones';

  @override
  String get exceptionsTitle => 'Incidencias';

  @override
  String get tasksTitle => 'Tareas';

  @override
  String unreadCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count sin leer', one: '1 sin leer', zero: 'Todo leído');
    return '$_temp0';
  }

  @override
  String get markAllRead => 'Marcar todo como leído';

  @override
  String get noNotifications => 'No hay notificaciones';

  @override
  String get critical => 'Crítico';

  @override
  String get warning => 'Advertencia';

  @override
  String get noExceptions => 'No hay nada atascado';

  @override
  String get noExceptionsBody => 'Las compras fallidas, los pedidos atascados y los problemas de almacén aparecen aquí.';

  @override
  String exceptionsSummary(int total, int urgent) {
    return '$total abiertas · $urgent urgentes';
  }

  @override
  String get urgent => 'Urgente';

  @override
  String assignedTo(String name) {
    return 'Asignado a $name';
  }

  @override
  String get taskPending => 'Por hacer';

  @override
  String get taskInProgress => 'En curso';

  @override
  String get taskBlocked => 'Bloqueado';

  @override
  String get taskCompleted => 'Hecho';

  @override
  String get priorityHigh => 'Alta';

  @override
  String get priorityMedium => 'Media';

  @override
  String get priorityLow => 'Baja';

  @override
  String get overdue => 'Atrasado';

  @override
  String get newTask => 'Nueva tarea';

  @override
  String get taskTitle => 'Qué hay que hacer';

  @override
  String get create => 'Crear';

  @override
  String get taskStart => 'Empezar';

  @override
  String get taskDone => 'Marcar como hecho';

  @override
  String get noTasks => 'No hay tareas abiertas';

  @override
  String get noTasksBody => 'Las tareas que añadas y las creadas a partir de incidencias aparecen aquí.';

  @override
  String get approvalsTitle => 'Aprobaciones';

  @override
  String waitingReview(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count productos pendientes de revisión', one: '1 producto pendiente de revisión');
    return '$_temp0';
  }

  @override
  String get noApprovals => 'Nada que aprobar';

  @override
  String get noApprovalsBody => 'Los productos que los vendedores envían a revisión aparecen aquí.';

  @override
  String variantsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count variantes', one: '1 variante');
    return '$_temp0';
  }

  @override
  String marginPct(String pct) {
    return 'Margen más bajo $pct';
  }

  @override
  String get approve => 'Aprobar';

  @override
  String get reject => 'Rechazar';

  @override
  String get approveTitle => '¿Publicar este producto?';

  @override
  String approveBody(String title) {
    return '“$title” será visible para los clientes en la tienda.';
  }

  @override
  String get approved => 'Aprobado y publicado';

  @override
  String get rejectTitle => 'Rechazar este producto';

  @override
  String get rejectReason => 'Motivo';

  @override
  String get rejectReasonHelp => 'El vendedor lee esto para corregir el producto.';

  @override
  String get rejected => 'Rechazado; se informó al vendedor del motivo';

  @override
  String get returnsTitle => 'Devoluciones';

  @override
  String get noReturns => 'No hay devoluciones';

  @override
  String get returnRequested => 'A la espera de una decisión';

  @override
  String get returnApproved => 'Aprobado';

  @override
  String get returnRejected => 'Rechazado';

  @override
  String get returnRefunding => 'Reembolso en curso';

  @override
  String get returnRefunded => 'Reembolsado';

  @override
  String get requestsTitle => 'Solicitudes de artículos';

  @override
  String get noRequests => 'No hay solicitudes de artículos';

  @override
  String get untitledRequest => 'Solicitud de producto';

  @override
  String get requestNew => 'Nuevo';

  @override
  String get requestQuoted => 'Precio enviado';

  @override
  String get requestListed => 'En la tienda';

  @override
  String get requestDeclined => 'Rechazado';

  @override
  String get requestAccepted => 'Aceptado';

  @override
  String ourReply(String reply) {
    return 'Nuestra respuesta: $reply';
  }

  @override
  String qtyCount(int count) {
    return 'Cant. $count';
  }

  @override
  String get answer => 'Responder';

  @override
  String get replyToCustomer => 'Responder al cliente';

  @override
  String get replyHelp => 'Los precios se ofrecen en la web.';

  @override
  String get declineRequest => 'Rechazar esta solicitud';

  @override
  String get send => 'Enviar';

  @override
  String get moneyTitle => 'Dinero';

  @override
  String get ledgerTitle => 'Libro mayor';

  @override
  String get ledgerBalanced => 'Cuadrado';

  @override
  String get ledgerUnbalanced => 'Descuadrado';

  @override
  String get debits => 'Débitos';

  @override
  String get credits => 'Créditos';

  @override
  String get postings => 'Asientos';

  @override
  String pendingPurchaseApprovals(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count compras a proveedores esperan al propietario', one: '1 compra a proveedor espera al propietario');
    return '$_temp0';
  }

  @override
  String get withdrawalsTitle => 'Retiros de vendedores';

  @override
  String get noWithdrawalsWaiting => 'No hay retiros pendientes';

  @override
  String withdrawalsWaiting(int count, String amount) {
    return '$count pendientes · $amount';
  }

  @override
  String netAfterFee(String amount) {
    return 'Neto $amount';
  }

  @override
  String get payoutRequested => 'En espera';

  @override
  String get payoutPaid => 'Pagado';

  @override
  String get payoutRejected => 'Rechazado';
}
