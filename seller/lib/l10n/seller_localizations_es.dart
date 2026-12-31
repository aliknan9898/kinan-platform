// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'seller_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Spanish Castilian (`es`).
class SellerLocalizationsEs extends SellerLocalizations {
  SellerLocalizationsEs([String locale = 'es']) : super(locale);

  @override
  String get configError => 'Esta versión tiene una configuración no válida. Contacta con soporte.';

  @override
  String get parcelTitle => 'Paquete';

  @override
  String get deadlineTitle => 'Fecha límite de pago';

  @override
  String get trackingCollectedByCarrier => 'Recogido por el transportista';

  @override
  String get trackingDepartedFromOrigin => 'Salió del origen';

  @override
  String get trackingArrivedAtDestination => 'Llegó al destino';

  @override
  String get trackingOutForDelivery => 'En reparto';

  @override
  String get trackingReadyForPickup => 'Listo para recoger';

  @override
  String get trackingDeliveryAttemptUnsuccessful => 'Intento de entrega fallido';

  @override
  String get trackingReturningToSender => 'Devolviéndose al remitente';

  @override
  String get trackingShipmentUpdate => 'Actualización del envío';

  @override
  String get shopActive => 'activa';

  @override
  String get shopPaused => 'en pausa';

  @override
  String get shopPending => 'pendiente';

  @override
  String get shopSuspended => 'suspendida';

  @override
  String get supplierIssue => 'Kinan está resolviendo un problema del proveedor con este pedido; no tienes que hacer nada';

  @override
  String get hideSelected => '¿Quitar de tu lista los pedidos seleccionados? Kinan conserva los registros.';

  @override
  String get pickPage => 'Seleccionar página';

  @override
  String get bulkWarning =>
      '¿Quitar los productos seleccionados? Los compradores ya no los verán. Los pedidos anteriores no cambian. Los anuncios de eBay vinculados también pueden finalizar.';

  @override
  String get supplierNotice => 'Conecta tu cuenta de proveedor';

  @override
  String get supplierRenew => 'Renueva la conexión con tu proveedor';

  @override
  String get ebayNotice => 'Vender en eBay';

  @override
  String get websiteOnlyNotice => 'Se gestiona en la web del Centro de vendedores.';

  @override
  String get historySales => 'Ventas';

  @override
  String get historyFee => 'Comisión de Kinan';

  @override
  String get historyRefund => 'Reembolso';

  @override
  String get historyNet => 'Ganas';

  @override
  String get historyEmpty => 'Aún no hay ganancias.';

  @override
  String get appTitle => 'Kinan Seller';

  @override
  String get brandSeller => 'Vendedor';

  @override
  String get navDashboard => 'Panel';

  @override
  String get navHome => 'Inicio';

  @override
  String get navProducts => 'Productos';

  @override
  String get navAdd => 'Añadir';

  @override
  String get navOrders => 'Pedidos';

  @override
  String get navEarnings => 'Ganancias';

  @override
  String get navAccount => 'Cuenta';

  @override
  String get signInTitle => 'Inicia sesión para vender en Kinan';

  @override
  String get signInHint => '¿Ya compras en Kinan? Puedes usar el mismo correo o Gmail; tu tienda es una cuenta aparte.';

  @override
  String get email => 'Correo electrónico';

  @override
  String get password => 'Contraseña';

  @override
  String get signIn => 'Iniciar sesión';

  @override
  String get forgotPassword => '¿Has olvidado tu contraseña?';

  @override
  String get openShop => 'Abrir una tienda';

  @override
  String get openShopHint => 'Las tiendas nuevas se abren en la web: Kinan verifica a cada vendedor antes de que pueda publicar.';

  @override
  String get notSeller => 'Esta no es una cuenta de vendedor. Los clientes compran en la tienda Kinan.';

  @override
  String get goToStore => 'Ir a la tienda Kinan';

  @override
  String get npTitle => 'Elige tu propia contraseña';

  @override
  String get npBody => 'Has iniciado sesión con una contraseña temporal. Elige una nueva (al menos 10 caracteres) para abrir tu tienda.';

  @override
  String get npCurrent => 'Contraseña temporal';

  @override
  String get npNew => 'Nueva contraseña';

  @override
  String get npAgain => 'Repite la nueva contraseña';

  @override
  String get npMismatch => 'Las dos contraseñas nuevas no coinciden';

  @override
  String get npShort => 'Al menos 10 caracteres';

  @override
  String get npSave => 'Guardar y continuar';

  @override
  String get npSaved => 'Contraseña guardada';

  @override
  String get termsTitle => 'Acepta los Términos para vendedores';

  @override
  String termsBody(String version) {
    return 'Para seguir vendiendo en Kinan, lee y acepta los Términos para vendedores vigentes (versión $version). Explican qué puedes vender, cómo funcionan los pedidos, la comisión y los pagos, y tus derechos.';
  }

  @override
  String get termsCheck =>
      'He leído y acepto los Términos para vendedores y la Política de privacidad, y confirmo que solo venderé productos legales, seguros y auténticos.';

  @override
  String get termsRead => 'Leer los Términos para vendedores';

  @override
  String get privacyRead => 'Leer la Política de privacidad';

  @override
  String get termsAccept => 'Aceptar y continuar';

  @override
  String get termsTick => 'Marca la casilla para aceptar los Términos para vendedores';

  @override
  String get verifyReviewTitle => 'Tu solicitud se está revisando';

  @override
  String get verifyReviewBody =>
      'Kinan revisa tus datos y documentos, normalmente en 1–2 días laborables. Te escribiremos y podrás añadir productos en cuanto se apruebe tu tienda.';

  @override
  String get verifyTitle => 'Confirma quién eres';

  @override
  String get verifyBody =>
      'Para que Kinan sea seguro para los clientes, cada vendedor confirma su identidad antes de abrir una tienda. Tarda unos 3 minutos.';

  @override
  String get verifyRejected => 'Corrige tu solicitud';

  @override
  String get verifyOnWeb => 'Verificar en la web';

  @override
  String get checkAgain => 'Comprobar de nuevo';

  @override
  String get bannerPaused => 'Tu tienda está en pausa';

  @override
  String get bannerPausedBody =>
      'Kinan ha desactivado tu tienda por ahora: tus productos están ocultos para los compradores. Tus pedidos y ganancias están a salvo. Contacta con el soporte de Kinan para reactivarla.';

  @override
  String get bannerSuspended => 'Tu tienda está suspendida';

  @override
  String get bannerSuspendedBody => 'Tus productos están ocultos para los compradores. Contacta con el soporte de Kinan para más detalles.';

  @override
  String hello(String name) {
    return 'Hola, $name';
  }

  @override
  String get helloSub => 'Esto es lo que requiere tu atención hoy.';

  @override
  String get kpiLive => 'Productos publicados';

  @override
  String get kpiReview => 'En revisión';

  @override
  String get kpiChanges => 'Requiere cambios';

  @override
  String get kpiOrders => 'Pedidos';

  @override
  String get kpiAvailable => 'Disponible para cobrar';

  @override
  String get kpiOnTheWay => 'En camino';

  @override
  String get attention => 'Requiere atención';

  @override
  String attnOpen(int count) {
    return '$count abiertos';
  }

  @override
  String get attnNone => 'Ahora mismo no hay nada pendiente.';

  @override
  String get attnPay => 'Pedidos a la espera de tu pago al proveedor';

  @override
  String get attnProblems => 'Pedidos con un problema de compra';

  @override
  String get attnRejected => 'Productos que requieren cambios';

  @override
  String get attnUnavailable => 'Productos no disponibles en el proveedor';

  @override
  String get attnSync => 'Productos cuya última actualización de precio o stock falló';

  @override
  String get attnPreparing => 'Pedidos en preparación';

  @override
  String get attnReview => 'Productos en revisión';

  @override
  String attnMoney(String amount) {
    return 'Dinero listo para retirar: $amount';
  }

  @override
  String get withdraw => 'Retirar';

  @override
  String get recentOrders => 'Pedidos recientes';

  @override
  String get seeAll => 'Ver todo';

  @override
  String get noOrdersYet => 'Aún no hay pedidos. Cuando los compradores pidan tus productos, aparecerán aquí.';

  @override
  String get productsTitle => 'Productos';

  @override
  String get fAll => 'Todo';

  @override
  String get fLive => 'Publicado';

  @override
  String get fReview => 'En revisión';

  @override
  String get fChanges => 'Requiere cambios';

  @override
  String get fPaused => 'En pausa';

  @override
  String get stUnavailable => 'No disponible en el proveedor';

  @override
  String options(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count opciones', one: '1 opción');
    return '$_temp0';
  }

  @override
  String kinanNote(String note) {
    return 'Nota de Kinan: $note';
  }

  @override
  String get pause => 'Pausar';

  @override
  String get goLive => 'Publicar';

  @override
  String get removeProduct => 'Quitar de la tienda';

  @override
  String get productLive => 'El producto está publicado';

  @override
  String get productPaused => 'Producto pausado';

  @override
  String get removeConfirm => '¿Quitar este producto de tu tienda? Los compradores ya no lo verán; los pedidos anteriores no cambian.';

  @override
  String get removed => 'Producto quitado';

  @override
  String get cancel => 'Cancelar';

  @override
  String get kinanCatalogue => 'Catálogo de Kinan · lo envía Kinan';

  @override
  String get productsEmpty => 'Aún no hay productos';

  @override
  String get productsEmptyFiltered => 'No hay nada en esta lista';

  @override
  String get productsReviewNote =>
      'Kinan revisa los productos nuevos y los cambios de título, descripción o fotos antes de que los vean los compradores. Los cambios de precio se aplican al momento.';

  @override
  String get previous => 'Anterior';

  @override
  String get next => 'Siguiente';

  @override
  String pageOf(int page, int pages) {
    return 'Página $page / $pages';
  }

  @override
  String get ordersTitle => 'Pedidos';

  @override
  String get ordersPrivacy => 'Los nombres y direcciones de los compradores son privados. Kinan se encarga de la entrega.';

  @override
  String get ordersEmpty => 'Aún no hay pedidos';

  @override
  String get ordersEmptyBody => 'Los pedidos pagados de tus productos aparecen aquí.';

  @override
  String get noOpenOrders => 'No hay pedidos abiertos';

  @override
  String get cancelledOrders => 'Pedidos cancelados';

  @override
  String supplierStatus(String status) {
    return 'Proveedor: $status';
  }

  @override
  String items(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count artículos', one: '1 artículo');
    return '$_temp0';
  }

  @override
  String get earningsTitle => 'Ganancias';

  @override
  String get eOnTheWay => 'En camino (pedido aún sin entregar)';

  @override
  String get eAvailable => 'Disponible para retirar';

  @override
  String get eInProgress => 'Retiro en curso';

  @override
  String get eWithdrawn => 'Retirado';

  @override
  String get flowOnTheWay => 'En camino';

  @override
  String get flowOnTheWayBody => 'Pedido pagado, aún sin entregar';

  @override
  String get flowAvailable => 'Disponible';

  @override
  String get flowAvailableBody => 'Entregado y plazo de devolución terminado';

  @override
  String get flowInProgress => 'Retiro en curso';

  @override
  String get flowInProgressBody => 'Has pedido un pago; Kinan lo está enviando';

  @override
  String get flowWithdrawn => 'Retirado';

  @override
  String get flowWithdrawnBody => 'Enviado a tu cuenta de cobro';

  @override
  String get payoutsTitle => 'Pagos';

  @override
  String get psRequested => 'Solicitado';

  @override
  String get psProcessing => 'Enviándose';

  @override
  String get psPaid => 'Enviado';

  @override
  String get psDeclined => 'Rechazado';

  @override
  String get entriesTitle => 'Ganancias recientes';

  @override
  String get esPending => 'En camino';

  @override
  String get esPayable => 'Disponible';

  @override
  String get esPaid => 'Pagado';

  @override
  String get payoutsOnWeb => 'Las cuentas de cobro y los retiros se gestionan en el Centro de vendedores en la web.';

  @override
  String get openPayouts => 'Abrir los pagos en la web';

  @override
  String get accountTitle => 'Cuenta';

  @override
  String get language => 'Idioma';

  @override
  String get theme => 'Tema';

  @override
  String get themeSystem => 'Sistema';

  @override
  String get themeLight => 'Claro';

  @override
  String get themeDark => 'Oscuro';

  @override
  String get openSellerCenter => 'Abrir el Centro de vendedores en la web';

  @override
  String get sellerTerms => 'Términos para vendedores';

  @override
  String get privacy => 'Política de privacidad';

  @override
  String get signOut => 'Cerrar sesión';

  @override
  String get retry => 'Reintentar';

  @override
  String get shopSettings => 'Ajustes de la tienda';

  @override
  String get shopName => 'Nombre de la tienda';

  @override
  String get shopNameRequired => 'Escribe el nombre de tu tienda';

  @override
  String get shopDescription => 'Descripción de la tienda';

  @override
  String get shopDescriptionHint => 'Qué vendes y por qué les encantará a los clientes';

  @override
  String get returnPolicy => 'Política de devoluciones';

  @override
  String get returnPolicyNote =>
      'Se muestra en la página de tu tienda y en cada producto. Sé claro: las devoluciones internacionales son caras.';

  @override
  String get defaultMarkup => 'Margen añadido por defecto sobre el coste del proveedor (%)';

  @override
  String get markupInvalid => 'Escribe un margen de 0 a 500';

  @override
  String get save => 'Guardar';

  @override
  String get settingsSaved => 'Ajustes guardados';

  @override
  String commissionLine(String profit, String price, String status) {
    return 'Comisión: $profit % del beneficio ($price % del precio en productos que envías tú) · Estado: $status';
  }

  @override
  String get shopMediaOnWeb => 'El logotipo, la portada y las secciones de la tienda se editan en el Centro de vendedores en la web.';

  @override
  String get yourShopInKinan => 'Tu tienda en Kinan Shop';

  @override
  String get yourShopInKinanBody => 'Mira tu tienda como la ven los clientes.';

  @override
  String get viewShop => 'Ver tienda';

  @override
  String get displayPrefs => 'Preferencias de pantalla';

  @override
  String get statsTitle => 'Últimos 30 días';

  @override
  String statsLine(int views, int orders, String revenue) {
    return '$views visitas · $orders pedidos · $revenue';
  }

  @override
  String get statProduct => 'Producto';

  @override
  String get statViews => 'Visitas';

  @override
  String get statOrders => 'Pedidos';

  @override
  String get statConversion => 'Conversión';

  @override
  String get statsEmpty => 'Las visitas de tus productos aparecerán aquí.';

  @override
  String get statsChartLabel => 'Visitas por día';

  @override
  String get removeFromList => 'Quitar de mi lista';

  @override
  String get removedFromList => 'Quitado de tu lista';

  @override
  String get removeAllCancelled => 'Quitar todos los cancelados de mi lista';

  @override
  String get removeAllCancelledConfirm =>
      '¿Quitar de tu lista todos los pedidos cancelados? Kinan conserva sus registros; solo dejarán de aparecer aquí.';

  @override
  String removedCount(int count) {
    return '$count quitados de tu lista';
  }

  @override
  String get statementTitle => 'Extracto de cuenta';

  @override
  String get statementBody => 'Un PDF con tus ventas, la comisión de Kinan, los reembolsos y los retiros de un periodo, con tu saldo.';

  @override
  String get periodThisMonth => 'Este mes';

  @override
  String get periodLastMonth => 'Mes pasado';

  @override
  String get periodLast3Months => 'Últimos 3 meses';

  @override
  String get periodThisYear => 'Este año';

  @override
  String get dateFrom => 'Desde';

  @override
  String get dateTo => 'Hasta';

  @override
  String get downloadPdf => 'Descargar PDF';

  @override
  String get statementFailed => 'No se ha podido crear el extracto';

  @override
  String get statementDates => 'La fecha de inicio es posterior a la de fin';

  @override
  String get messages => 'Mensajes';

  @override
  String get send => 'Enviar';

  @override
  String get you => 'Tú';

  @override
  String get writeToCustomer => 'Escribir al cliente';

  @override
  String get noOrderMessages => 'Aún no hay mensajes. Los clientes pueden escribirte sobre este pedido.';

  @override
  String get editPrices => 'Editar precios';

  @override
  String get changePrice => 'Cambiar precio';

  @override
  String get prices => 'Precios';

  @override
  String get markup => 'Margen añadido';

  @override
  String get applyToAll => 'Aplicar a todos';

  @override
  String get supplierCost => 'Coste del proveedor';

  @override
  String get kinanPrice => 'Precio Kinan';

  @override
  String get stock => 'Stock';

  @override
  String get standardOption => 'Estándar';

  @override
  String yourPrice(String currency) {
    return 'Tu precio ($currency)';
  }

  @override
  String marginNote(String pct, String rate, String currency) {
    return 'El margen es antes de la comisión de Kinan ($pct % del beneficio). Coste calculado con ¥$rate = 1 $currency.';
  }

  @override
  String get everyOptionNeedsPrice => 'Cada opción necesita un precio.';

  @override
  String priceAboveKinan(String price) {
    return 'El precio debe ser mayor que el precio Kinan ($price)';
  }

  @override
  String get saveChanges => 'Guardar cambios';

  @override
  String get pricesUpdated => 'Precios actualizados';

  @override
  String get pricesGoLive =>
      'Los cambios de precio se aplican al momento. Cambiar el título, la descripción o las fotos devuelve el producto a revisión.';

  @override
  String get refreshCostStock => 'Actualizar coste y stock';

  @override
  String get costStockUpdated => 'Coste y stock actualizados';

  @override
  String get editDetailsOnWeb => 'Editar título, descripción y fotos en la web';

  @override
  String get kinanCatalogTitle => 'Catálogo de Kinan';

  @override
  String catalogIntro(int count) {
    return '$count productos listos para vender. Pagas el precio Kinan solo cuando un cliente compra; tu beneficio es tu precio − el precio Kinan − la comisión de Kinan. La entrega se añade al pagar.';
  }

  @override
  String get searchProducts => 'Buscar productos';

  @override
  String get search => 'Buscar';

  @override
  String get allDepartments => 'Todos los departamentos';

  @override
  String get nothingFound => 'No se ha encontrado nada';

  @override
  String get catalogEmptyHint => 'Prueba con otra palabra u otro departamento.';

  @override
  String get priceFrom => '(desde)';

  @override
  String deliveryDays(int days) {
    return 'entrega $days días';
  }

  @override
  String get inYourShop => 'En tu tienda';

  @override
  String get addToMyShop => 'Añadir a mi tienda';

  @override
  String get addedToShop => 'Añadido a tu tienda; ya está publicado';

  @override
  String get otherStoresSelling => 'Otras tiendas que venden este producto';

  @override
  String get youCanStillAdd => 'Puedes añadirlo igualmente y poner tu propio precio.';

  @override
  String get yourProfit => 'Tu beneficio*';

  @override
  String profitNote(String pct) {
    return '*Antes de la comisión de Kinan: $pct % de este beneficio.';
  }

  @override
  String deliveryToCustomer(int days) {
    return 'Entrega al cliente: unos $days días.';
  }

  @override
  String get addManually => 'Añadir un producto manualmente';

  @override
  String get editProduct => 'Editar producto';

  @override
  String get shopNotActiveForProducts => 'Tu tienda debe estar aprobada antes de añadir productos.';

  @override
  String get photoLinkHttps => 'Los enlaces de fotos deben empezar por https://';

  @override
  String get upToSixPhotos => 'Hasta 6 fotos';

  @override
  String get enterTitle => 'Escribe un título para el producto';

  @override
  String get addOnePhoto => 'Añade al menos una foto';

  @override
  String get chooseCategory => 'Elige una categoría';

  @override
  String get invalidWeight => 'Peso no válido';

  @override
  String enterPriceFor(String name) {
    return 'Escribe un precio para $name';
  }

  @override
  String optionNumber(int n) {
    return 'opción $n';
  }

  @override
  String get nameEveryOption => 'Pon nombre a cada opción (p. ej., talla o color)';

  @override
  String get invalidStock => 'Stock no válido';

  @override
  String get invalidCost => 'Coste no válido';

  @override
  String get sentForReview => 'Enviado a Kinan para revisión';

  @override
  String get saved => 'Guardado';

  @override
  String aliexpressShipsDirect(String days, String currency) {
    return 'Se envía directamente de AliExpress al cliente (unos $days días). El coste está en $currency.';
  }

  @override
  String get taobaoShipsWarehouse =>
      'Se envía al almacén de Kinan en China, se revisa y se manda al cliente con sus otros artículos. El coste está en CNY (¥).';

  @override
  String get whereFrom => '¿De dónde viene?';

  @override
  String get taobao => 'Taobao';

  @override
  String get supplierPlatform => 'Plataforma del proveedor';

  @override
  String get aliexpress => 'AliExpress';

  @override
  String get aliexpressLink => 'Enlace de AliExpress';

  @override
  String get taobaoLink => 'Enlace de Taobao / Tmall';

  @override
  String get supplierLink => 'Enlace del proveedor';

  @override
  String get pasteProductLink => 'Pega el enlace del producto o el texto para compartir';

  @override
  String get onlyKinanSeesLink => 'Solo lo ve Kinan: lo usamos para comprar el artículo cuando se vende.';

  @override
  String get titleForCustomers => 'Título (visible para los clientes)';

  @override
  String get photos => 'Fotos';

  @override
  String get photosHint => 'Hasta 6. Usa fotos propias o que tengas derecho a usar.';

  @override
  String get noPhotosYet => 'Aún no hay fotos';

  @override
  String get removePhoto => 'Quitar foto';

  @override
  String get photoLinkHint => 'https://… enlace de la foto';

  @override
  String get addPhotoLink => 'Añadir foto';

  @override
  String get photoRights => 'Añade un enlace de foto (https). Por ahora, las fotos del teléfono se añaden en la web.';

  @override
  String get optionsAndPrices => 'Opciones y precios';

  @override
  String get optionsHint => 'Una fila por talla o color. Tu coste es opcional y privado: ayuda a Kinan a comprobar tu margen.';

  @override
  String get addOption => '+ Añadir opción';

  @override
  String get category => 'Categoría';

  @override
  String get choose => 'Elegir…';

  @override
  String get weightPerItem => 'Peso por artículo (kg)';

  @override
  String get weightHint => 'Se usa para calcular el envío. Déjalo vacío para usar 0,5 kg.';

  @override
  String get description => 'Descripción';

  @override
  String get searchKeywords => 'Palabras clave de búsqueda';

  @override
  String get keywordsHint => 'Sepáralas con comas. Los clientes que busquen estas palabras encontrarán tu producto.';

  @override
  String get arabicTitleDescription => 'Título y descripción en árabe (opcional)';

  @override
  String get arabicHint => 'Déjalo vacío y Kinan traducirá tu producto al árabe automáticamente. Escríbelo tú para un mejor resultado.';

  @override
  String get arabicTitle => 'Título en árabe';

  @override
  String get arabicDescription => 'Descripción en árabe';

  @override
  String get submitForReview => 'Enviar a revisión';

  @override
  String get kinanReviewsNew => 'Kinan revisa los productos nuevos antes de que los vean los clientes.';

  @override
  String get cost => 'Coste';

  @override
  String get option => 'Opción';

  @override
  String get optional => '(opcional)';

  @override
  String get optionHint => 'p. ej., Negro / XL';

  @override
  String get removeOption => 'Quitar opción';

  @override
  String get price => 'Precio';

  @override
  String get optShort => 'opc.';

  @override
  String get editDetails => 'Editar título, descripción y fotos';

  @override
  String get slAwaitingPayment => 'Pendiente de pago';

  @override
  String get slPaid => 'Pagado';

  @override
  String get slPreparingYourOrder => 'Preparando tu pedido';

  @override
  String get slQualityCheck => 'Control de calidad';

  @override
  String get slReadyToShip => 'Listo para enviar';

  @override
  String get slShipped => 'Enviado';

  @override
  String get slDelivered => 'Entregado';

  @override
  String get slCancelled => 'Cancelado';

  @override
  String get slRefunded => 'Reembolsado';

  @override
  String get slNeedsAttention => 'Requiere atención';

  @override
  String get slKinanIsOrderingIt => 'Kinan lo está pidiendo';

  @override
  String get slOrderedByKinan => 'Pedido por Kinan';

  @override
  String get slBeingPrepared => 'En preparación';

  @override
  String get slShippedToTheCustomer => 'Enviado al cliente';

  @override
  String get slKinanIsReplacingTheSupplierOrder => 'Kinan está sustituyendo el pedido al proveedor';

  @override
  String get slToBuyManuallyFromTheSupplier => 'Por comprar manualmente al proveedor';

  @override
  String get slBoughtWaitingForSupplierShipment => 'Comprado, a la espera del envío del proveedor';

  @override
  String get slSubmitting => 'Enviándose';

  @override
  String get slBeingCreated => 'Creándose';

  @override
  String get slAwaitingSellerPayment => 'A la espera del pago del vendedor';

  @override
  String get slPaidAwaitingSupplierShipment => 'Pagado, a la espera del envío del proveedor';

  @override
  String get slShippedToWarehouse => 'Enviado al almacén';

  @override
  String get slClosed => 'Cerrado';

  @override
  String get slCreationFailed => 'Error al crear';

  @override
  String get slToOrderOnAliexpress => 'Por pedir en AliExpress';

  @override
  String get slOrderedPayItOnAliexpress => 'Pedido, págalo en AliExpress';

  @override
  String get slPaidAliexpressPreparing => 'Pagado, AliExpress lo prepara';

  @override
  String get slCancelledOnAliexpress => 'Cancelado en AliExpress';

  @override
  String get slToOrderOnCj => 'Por pedir en CJ';

  @override
  String get slCreatedOnCjWaitingForPayment => 'Creado en CJ, a la espera de pago';

  @override
  String get slPaidCjIsPreparingIt => 'Pagado, CJ lo prepara';

  @override
  String get slCancelledOnCj => 'Cancelado en CJ';

  @override
  String get slToOrderOnBanggood => 'Por pedir en Banggood';

  @override
  String get slCreatedOnBanggoodPayItOnBanggoodComApiorderlist => 'Creado en Banggood; págalo en banggood.com → ApiOrderList';

  @override
  String get slPaidBanggoodIsPreparingIt => 'Pagado, Banggood lo prepara';

  @override
  String get slCancelledOnBanggood => 'Cancelado en Banggood';

  @override
  String get slKinanIsHandlingIt => 'Kinan se está encargando';

  @override
  String get addProduct => 'Añadir producto';

  @override
  String orderCost(String cost) {
    return 'coste ¥$cost';
  }

  @override
  String get openKinanShop => 'Kinan Shop';

  @override
  String get continueWithGoogle => 'Continuar con Google';

  @override
  String get googleWaiting => 'Termina de iniciar sesión con Google en el navegador. Volverás aquí automáticamente.';

  @override
  String get orEmail => 'O con correo y contraseña';

  @override
  String get googleExpired => 'El enlace de acceso ha caducado. Inténtalo de nuevo.';

  @override
  String get googleNoSeller => 'Esta cuenta de Google aún no tiene cuenta de vendedor. Abre primero una tienda en la web.';

  @override
  String kinanCommissionLine(String pct, String amount) {
    return 'Comisión de Kinan ($pct %): $amount';
  }

  @override
  String get netProfitLabel => 'Tu beneficio neto por venta (estimación)';

  @override
  String get navMore => 'Más';

  @override
  String get orderPrivacyNote =>
      'Solo la dirección del almacén: el nombre y la dirección del comprador nunca se comparten contigo. Los paquetes de proveedores van al almacén de Kinan.';

  @override
  String get addFromLink => 'Añadir desde un enlace de producto';

  @override
  String get productLink => 'Enlace del producto';

  @override
  String get linkSuppliers => 'Kinan, Taobao, Tmall, AliExpress, CJdropshipping, Banggood o la página de otra tienda.';

  @override
  String get getProductDetails => 'Obtener los datos del producto';

  @override
  String get pasteValidLink => 'Pega un enlace de producto válido.';

  @override
  String get pasteKinanProductPage => 'Pega el enlace de una página de producto de kinan.shop.';

  @override
  String get kinanNotForResale => 'Este producto de Kinan no está disponible para la reventa.';

  @override
  String get supplierImportOff => 'La importación de proveedores está desactivada para esta cuenta.';

  @override
  String get supplierUnavailable => 'La conexión con el proveedor no está disponible.';

  @override
  String get alreadyHaveProduct => 'Ya tienes este producto: abriéndolo';

  @override
  String get sourcePrice => 'Precio en el sitio de origen';

  @override
  String get continueManually => 'Continuar con el formulario manual';

  @override
  String get searchToAdd => 'O busca productos para añadir';

  @override
  String get searchToAddHint => 'Palabras clave, p. ej. lámpara de escritorio';

  @override
  String get editBeforePublishing => 'Editar antes de publicar';

  @override
  String shipsFromWarehouse(String name) {
    return 'Se envía desde el almacén $name';
  }

  @override
  String get clearTitleHint =>
      'Escribe un título claro en inglés. Los títulos de los proveedores suelen estar en chino y llenos de palabras clave.';

  @override
  String get noSupplierPhotos =>
      'Este artículo viene del catálogo general del proveedor, así que no se pueden usar sus fotos originales. Añade tus propias fotos: sin ellas los compradores no verán el producto.';

  @override
  String get ownPhotoLinks => 'Tus propias fotos (un enlace https por línea, se muestran primero)';

  @override
  String get ownPhotosConfirm => 'Estas fotos son mías o tengo permiso para usarlas.';

  @override
  String get confirmPhotoRights => 'Confirma que las fotos son tuyas o quítalas.';

  @override
  String get addOwnPhoto => 'Añade al menos una foto tuya de este producto.';

  @override
  String get marginLabel => 'Margen';

  @override
  String get uploadSpreadsheet => 'Subir una hoja de cálculo';

  @override
  String get csvIntro => 'Muchos productos a la vez desde Excel o Google Sheets (guardados como CSV).';

  @override
  String get csvColumns =>
      'Columnas: title, price, stock, option, cost_cny, category, weight_kg, source_link, image_urls, description. Las filas con el mismo título forman un solo producto con opciones. Deja el precio vacío para aplicar tu margen a cost_cny.';

  @override
  String get csvTemplate => 'Descargar la plantilla';

  @override
  String get csvChoose => 'Elegir archivo CSV';

  @override
  String get csvNoRows => 'No se encontraron filas. Comprueba que la primera línea tenga los nombres de las columnas.';

  @override
  String csvTooMany(String max) {
    return 'Hasta $max filas a la vez. Divide el archivo y sube las partes una a una.';
  }

  @override
  String get csvNotText => 'No se puede leer este archivo. Guarda la hoja como CSV (UTF-8), de 2 MB como máximo, y elígela de nuevo.';

  @override
  String csvFound(String name, String rows, String products) {
    return '$name: filas: $rows, productos: $products';
  }

  @override
  String get csvUnsure =>
      'No llegó respuesta, así que puede que se hayan añadido algunos productos. Revisa tus productos antes de volver a subir el archivo.';

  @override
  String csvCreated(String count) {
    return 'Productos enviados a revisión: $count';
  }

  @override
  String csvFailed(String count) {
    return 'Productos con problemas: $count';
  }

  @override
  String csvRow(String row, String title, String error) {
    return 'Fila $row, $title: $error';
  }

  @override
  String get linkBandTitle => 'Añadir producto';

  @override
  String get linkBandBody => 'Pega un enlace y Kinan rellena las fotos y los detalles por ti.';
}
