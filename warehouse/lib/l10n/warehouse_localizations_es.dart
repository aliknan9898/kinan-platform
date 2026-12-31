// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'warehouse_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Spanish Castilian (`es`).
class WarehouseLocalizationsEs extends WarehouseLocalizations {
  WarehouseLocalizationsEs([String locale = 'es']) : super(locale);

  @override
  String get appTitle => 'Kinan Warehouse';

  @override
  String get brandName => 'Almacén';

  @override
  String get configError => 'Esta copia de Kinan Warehouse se creó para otro servidor. Instala la aplicación oficial.';

  @override
  String get footer => '© 2026 KINAN COMMERCE LTD. Todos los derechos reservados. N.º de empresa 17613327.';

  @override
  String get signInTitle => 'Iniciar sesión en el almacén';

  @override
  String get signInHint => 'Para el personal de almacén y el administrador de Kinan.';

  @override
  String get continueWithGoogle => 'Continuar con Google';

  @override
  String get googleOwner => 'El acceso con Google es para el propietario. El personal usa su correo y contraseña.';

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
  String get forgotPassword => '¿Has olvidado tu contraseña?';

  @override
  String get noWarehouseAccess => 'Esta cuenta no tiene acceso al almacén';

  @override
  String get account => 'Cuenta';

  @override
  String get signOut => 'Cerrar sesión';

  @override
  String get settings => 'Ajustes';

  @override
  String get language => 'Idioma';

  @override
  String get theme => 'Apariencia';

  @override
  String get light => 'Claro';

  @override
  String get dark => 'Oscuro';

  @override
  String get legal => 'Aviso legal';

  @override
  String get privacy => 'Privacidad';

  @override
  String get operations => 'Operaciones de almacén';

  @override
  String get refresh => 'Actualizar almacén';

  @override
  String get loadingData => 'Cargando datos del almacén…';

  @override
  String lastUpdated(String time) {
    return 'Última actualización · $time';
  }

  @override
  String get refreshFailed => 'No se han podido actualizar los datos del almacén. Inténtalo de nuevo.';

  @override
  String get expectedParcels => 'Paquetes esperados';

  @override
  String get inStock => 'En stock';

  @override
  String get readyOrders => 'Pedidos listos para enviar';

  @override
  String get qcFailed => 'Control de calidad no superado';

  @override
  String get unmatched => 'Sin asociar';

  @override
  String get inTransitShipments => 'Envíos en tránsito';

  @override
  String get receiveParcel => 'Recibir paquete';

  @override
  String get trackingNumber => 'Número de seguimiento';

  @override
  String get trackingHint => 'Escanea o escribe el número de seguimiento';

  @override
  String get scanCamera => 'Escanear con la cámara';

  @override
  String get kinanId => 'ID de Kinan (paquete del cliente)';

  @override
  String get location => 'Ubicación';

  @override
  String get weightG => 'Peso (g)';

  @override
  String get qualityCheck => 'Control de calidad';

  @override
  String get qcPassed => 'Control de calidad superado';

  @override
  String get receive => 'Recibir';

  @override
  String get receiveNote =>
      'La mercancía se considera legalmente entregada una vez firmada aquí. Tras salir de este almacén ya no se puede devolver al vendedor original, así que revísala antes de empaquetarla.';

  @override
  String get trackingRequired => 'Escribe o escanea el número de seguimiento';

  @override
  String get weightInvalid => 'El peso debe estar en gramos, entre 1 y 70000 g';

  @override
  String weightSmall(String grams) {
    return '$grams g, ¿es correcto? Los pesos van en gramos.';
  }

  @override
  String get yes => 'Sí';

  @override
  String get cancel => 'Cancelar';

  @override
  String get close => 'Cerrar';

  @override
  String get ok => 'Aceptar';

  @override
  String get alreadyReceived => 'Ya recibido';

  @override
  String get updateParcel => 'Actualizar ubicación / peso / control';

  @override
  String get keepFirst => 'Conservar el primer escaneo';

  @override
  String get customerParcel => 'Paquete del cliente recibido';

  @override
  String get unknownParcel => 'Paquete desconocido, registrado para asociarlo a mano';

  @override
  String get recordedQcFail => 'Registrado con control de calidad no superado';

  @override
  String get updated => 'Actualizado';

  @override
  String get received => 'Recibido';

  @override
  String get customer => 'Cliente';

  @override
  String orderParcels(String ref, num n, num m) {
    return 'Pedido $ref · $n/$m paquetes aquí';
  }

  @override
  String get noOrderLinked => 'Sin pedido vinculado';

  @override
  String locationIs(String place) {
    return 'ubicación $place';
  }

  @override
  String get next => 'Siguiente';

  @override
  String nextStoreMore(String count) {
    return 'Guárdalo: faltan $count paquete(s) de este pedido';
  }

  @override
  String get queues => 'Colas del almacén';

  @override
  String get expected => 'Esperado';

  @override
  String get orders => 'Pedidos';

  @override
  String get shipments => 'Envíos';

  @override
  String get searchQueue => 'Buscar en esta cola';

  @override
  String get status => 'Estado';

  @override
  String get allStatuses => 'Todos los estados';

  @override
  String get clearFilters => 'Borrar filtros';

  @override
  String get noMatches => 'Ningún registro coincide con estos filtros';

  @override
  String get noExpected => 'No hay paquetes esperados';

  @override
  String get emptyWarehouse => 'El almacén está vacío';

  @override
  String get noOrders => 'No hay pedidos';

  @override
  String get noShipments => 'No hay envíos';

  @override
  String get readyToShip => 'Listo para enviar';

  @override
  String get awaitingParcels => 'A la espera de paquetes';

  @override
  String get needsAttention => 'Requiere atención';

  @override
  String get storedWait => 'Guardado, esperar al cliente';

  @override
  String get inTransit => 'En tránsito';

  @override
  String get delivered => 'Entregado';

  @override
  String get carrier => 'Transportista';

  @override
  String get shop => 'Tienda';

  @override
  String get order => 'Pedido';

  @override
  String get product => 'Producto';

  @override
  String get receivedAt => 'Recibido el';

  @override
  String get recipient => 'Destinatario';

  @override
  String get destination => 'Destino';

  @override
  String get items => 'Artículos';

  @override
  String get parcels => 'Paquetes';

  @override
  String get shippedAt => 'Enviado el';

  @override
  String get orderId => 'ID del pedido';

  @override
  String get link => 'Vincular';

  @override
  String stepIn(num n, num m) {
    return '$n/$m recibidos';
  }

  @override
  String get stepPhotos => 'Fotos';

  @override
  String get stepChecked => 'Revisado';

  @override
  String get stepPack => 'Empaquetar y enviar';

  @override
  String get extraProtection => 'Protección adicional';

  @override
  String get removeBoxes => 'Quitar las cajas';

  @override
  String get photoRequested => 'Inspección con fotos solicitada';

  @override
  String get awaitingApproval => 'A la espera de aprobación del comprador';

  @override
  String get buyerApproved => 'El comprador aprobó las fotos';

  @override
  String get buyerProblem => 'El comprador informó de un problema';

  @override
  String get resolved => 'Resuelto';

  @override
  String moreReady(String count) {
    return '+$count más listos para este cliente';
  }

  @override
  String get ship => 'Enviar…';

  @override
  String get addPhotos => 'Añadir fotos de inspección';

  @override
  String get replacePhotos => 'Sustituir fotos de inspección';

  @override
  String get inspectionPhotos => 'Fotos de inspección';

  @override
  String get takePhoto => 'Hacer una foto';

  @override
  String get choosePhotos => 'Elegir fotos';

  @override
  String get sendPhotos => 'Enviar fotos al comprador';

  @override
  String get remove => 'Quitar';

  @override
  String get maxPhotos => 'Hasta 8 fotos por pedido';

  @override
  String get photoTooLarge => 'Una foto es demasiado grande';

  @override
  String get photoUnreadable => 'No se ha podido leer la foto';

  @override
  String get photosSent => 'Fotos enviadas al comprador';

  @override
  String shipOrder(String ref) {
    return 'Enviar pedido $ref';
  }

  @override
  String itemsCount(String count) {
    return '$count artículo(s)';
  }

  @override
  String get sameBox => 'Mismo cliente y dirección: ¿en la misma caja?';

  @override
  String get oneBox => 'Una sola caja cuesta menos: el cliente recupera automáticamente el ahorro de envío.';

  @override
  String get boxCm => 'Caja L×An×Al (cm)';

  @override
  String get length => 'Largo';

  @override
  String get width => 'Ancho';

  @override
  String get height => 'Alto';

  @override
  String get getPrices => 'Obtener precios de mensajería';

  @override
  String get askingCouriers => 'Consultando a los transportistas…';

  @override
  String get orByHand => 'O enviar manualmente';

  @override
  String get courierDetails => 'Datos del transportista';

  @override
  String get courier => 'Transportista';

  @override
  String get courierCost => 'Coste del transporte (lo que pagaste)';

  @override
  String get costHint => 'para los informes de beneficio';

  @override
  String get shipByHand => 'Enviar manualmente';

  @override
  String get weightFirst => 'Escribe primero el peso';

  @override
  String get noPrices => 'No se han recibido precios.';

  @override
  String arrives(String date) {
    return 'Llega el $date';
  }

  @override
  String via(String name) {
    return 'a través de $name';
  }

  @override
  String get priceOnly => 'Solo precio';

  @override
  String get buyLabel => 'Comprar etiqueta';

  @override
  String get booking => 'Reservando…';

  @override
  String confirmLabel(String service, String price) {
    return '¿Reservar $service por $price? El transportista lo cargará a tu cuenta.';
  }

  @override
  String get labelUnsure =>
      'El transportista no respondió a tiempo. Puede que la etiqueta ya esté reservada: revisa la lista de envíos antes de volver a intentarlo.';

  @override
  String get shippedDone => 'Enviado ✓';

  @override
  String get printLabel => 'Imprimir etiqueta';

  @override
  String get noLabel => 'El transportista no devolvió una etiqueta; imprímela desde su web.';

  @override
  String get label => 'Etiqueta';

  @override
  String cost(String amount) {
    return 'coste $amount';
  }

  @override
  String get other => 'Otro';

  @override
  String get confirmDelivery => 'Confirmar entrega';

  @override
  String get confirmDeliveryAsk => '¿Confirmar que este pedido se entregó al comprador?';

  @override
  String get scanBarcode => 'Escanear código de barras';

  @override
  String get pointCamera => 'Apunta la cámara al código de barras del paquete.';

  @override
  String get cameraRefused =>
      'Se denegó el permiso de la cámara. Permítela para Kinan Warehouse en los ajustes del teléfono o escribe el número.';

  @override
  String get cameraError => 'No se ha podido iniciar la cámara. Escribe el número o usa un lector Bluetooth.';

  @override
  String get torch => 'Claro';

  @override
  String get customerStorage => 'Almacén de clientes';

  @override
  String get customerServices => 'Servicios para clientes';

  @override
  String get noStorage => 'No hay paquetes de clientes en almacén';

  @override
  String get noServices => 'No hay servicios pendientes';

  @override
  String get bookedKinanShip => 'Reservado con Kinan Ship';

  @override
  String get toMeasure => 'Por medir';

  @override
  String get toDo => 'Por hacer';

  @override
  String get waitingCustomer => 'A la espera del cliente';

  @override
  String get customerProblem => 'El cliente informó de un problema';

  @override
  String get combineBox => 'Agrupar en una sola caja';

  @override
  String get photoInspection => 'Inspección con fotos';

  @override
  String get combineAsk => '¿Agrupar los paquetes elegidos en una sola caja? No se puede deshacer aquí.';

  @override
  String get combineDoneAsk => '¿Están ya todos estos paquetes en una sola caja? No se puede deshacer aquí.';

  @override
  String get chooseTwo => 'Elige al menos 2 paquetes';

  @override
  String get boxWeight => 'Peso de la caja (g)';

  @override
  String get measure => 'Medir';

  @override
  String get saveSize => 'Guardar medidas';

  @override
  String get sizeInvalid => 'Cada lado debe ser mayor que 0 y de hasta 270 cm';

  @override
  String get lengthCm => 'Largo (cm)';

  @override
  String get widthCm => 'Ancho (cm)';

  @override
  String get heightCm => 'Alto (cm)';

  @override
  String get kinanPackaging => 'Embalaje KINAN';

  @override
  String get kinanPackagingOptional => 'Embalaje KINAN (opcional)';

  @override
  String get packagingRequired => 'Vuelve a embalar este paquete con embalaje Kinan y elige su tamaño';

  @override
  String get choose => 'Elegir';

  @override
  String get box => 'Caja';

  @override
  String get bag => 'Bolsa';

  @override
  String get otherSize => 'Otro tamaño';

  @override
  String get markSent => 'Marcar como enviado';

  @override
  String get handed => 'Entregado al transportista';

  @override
  String get handedAsk => '¿Se ha llevado el transportista este paquete con su etiqueta?';

  @override
  String get shipReady => 'Pon la etiqueta en el paquete y entrégalo al transportista';

  @override
  String get shipUnpaid => 'A la espera del pago del cliente';

  @override
  String get shipPaid => 'Pagado. Prepáralo; la oficina reserva el transportista';

  @override
  String get shipChecking => 'Espera: la oficina está revisando esta reserva';

  @override
  String get customerNote => 'Nota del cliente';

  @override
  String get cancelAsked => 'El cliente ha pedido cancelar. Espera a la oficina';

  @override
  String photoN(String n) {
    return 'Foto $n';
  }

  @override
  String get maxPhotosSix => 'Hasta 6 fotos';

  @override
  String get importDuty => 'Aranceles de importación';

  @override
  String get dutyWho => '¿Quién paga los aranceles y el impuesto?';

  @override
  String get dutyHint => 'Depende del transportista y del servicio. El cliente lo ve en el pedido.';

  @override
  String get dutyUnsure => 'No es seguro';

  @override
  String get dutyKinan => 'Paga Kinan';

  @override
  String get dutyCustomer => 'Paga el cliente';

  @override
  String get dutyAsk =>
      'El cliente leerá «Nada que pagar en la entrega». ¿Ha confirmado el transportista que Kinan paga los aranceles y el impuesto?';

  @override
  String get ddpUnconfirmed => 'DDP solicitado, no confirmado por el transportista';

  @override
  String get labelBought => 'Se compró una etiqueta, pero el pedido no se marcó como enviado';

  @override
  String get labelBuying => 'Ya se está creando una etiqueta para este pedido. Espera un momento y actualiza.';

  @override
  String get labelUnclear => 'La última compra de etiqueta no tuvo una respuesta clara';

  @override
  String get labelLook =>
      'Busca este envío en la web del transportista. Si está reservado, escribe abajo su número de seguimiento. Si no, toca el botón.';

  @override
  String get nothingBooked => 'No hay ninguna reserva';

  @override
  String get nothingBookedAsk => '¿Has comprobado en la web del transportista que no hay nada reservado para este pedido?';

  @override
  String get ourWarehouses => 'Nuestros almacenes';

  @override
  String get warehouse => 'Almacén';

  @override
  String get notSet => 'Sin definir';

  @override
  String get noAddressYet => 'Dirección aún no añadida: no envíes paquetes aquí';
}
