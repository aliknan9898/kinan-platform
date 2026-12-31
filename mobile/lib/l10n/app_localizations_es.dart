// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Spanish Castilian (`es`).
class AppLocalizationsEs extends AppLocalizations {
  AppLocalizationsEs([String locale = 'es']) : super(locale);

  @override
  String get appTitle => 'Kinan Shop';

  @override
  String get homeGuestGreeting => 'Explora libremente, sin cuenta.';

  @override
  String homeSignedInGreeting(String name) {
    return 'Sesión iniciada como $name';
  }

  @override
  String get homeExpired =>
      'Tu sesión ha terminado. Vuelve a iniciarla al pagar; puedes seguir explorando.';

  @override
  String get accountTitle => 'Cuenta';

  @override
  String get signOut => 'Cerrar sesión';

  @override
  String get deleteAccountEntry => 'Eliminar cuenta';

  @override
  String get deleteTitle => 'Eliminar tu cuenta';

  @override
  String get deleteIntro =>
      'La eliminación de tu cuenta es definitiva. No se puede deshacer.';

  @override
  String get deleteRemovedHeading => 'Se elimina de inmediato';

  @override
  String get deleteRemovedProfile =>
      'Tu perfil: nombre, correo electrónico y número de teléfono';

  @override
  String get deleteRemovedAddresses => 'Tus direcciones de entrega guardadas';

  @override
  String get deleteRemovedSignIn =>
      'Tus sesiones iniciadas y el vínculo con Apple o Google';

  @override
  String get deleteRemovedCards => 'Tarjetas de pago guardadas';

  @override
  String get deleteRemovedOther =>
      'Tu lista de deseos, tu carrito, tus ajustes de notificaciones y todo lo que esta aplicación guarda en este teléfono';

  @override
  String get deleteRemovedReviews =>
      'Las reseñas que escribiste siguen en los productos, a nombre de “Cliente de Kinan”';

  @override
  String get deleteKeptHeading =>
      'Se conserva porque lo exige la ley británica';

  @override
  String get deleteKeptBody =>
      'Los datos de pedidos y pagos finalizados, incluidos los de entrega, se conservan el tiempo que exige la ley fiscal y contable británica (normalmente 6 años). Ya no están vinculados a una cuenta a la que puedas acceder y solo se usan para cumplir obligaciones legales, como los registros de HMRC, los reembolsos y la prevención del fraude.';

  @override
  String get deleteChecking => 'Comprobando tu cuenta…';

  @override
  String get deleteCheckFailed =>
      'No hemos podido comprobar tu cuenta. Revisa la conexión e inténtalo de nuevo.';

  @override
  String get retry => 'Reintentar';

  @override
  String deleteBlockedOrders(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Tienes $count pedidos en camino.',
      one: 'Tienes 1 pedido en camino.',
    );
    return '$_temp0 Podrás eliminar la cuenta cuando se entreguen o se cancelen.';
  }

  @override
  String get deleteBlockedReturns =>
      'Tienes una devolución abierta. Podrás eliminar la cuenta cuando termine.';

  @override
  String deleteRefundBalanceNotice(String amount) {
    return 'Aún tienes un saldo de reembolso de $amount. Se perderá al eliminar la cuenta.';
  }

  @override
  String get deleteRefundBalanceForfeit => 'Renuncio a mi saldo de reembolso';

  @override
  String get deleteUnderstand =>
      'Entiendo que mi cuenta se eliminará de forma definitiva';

  @override
  String get deletePasswordLabel => 'Contraseña';

  @override
  String get deletePasswordHelp =>
      'Escribe tu contraseña para confirmar que eres tú.';

  @override
  String get deleteReauthHelp =>
      'Para confirmar que eres tú, vuelve a iniciar sesión con el método que usas en KINAN.';

  @override
  String get deleteWithPassword => 'Eliminar mi cuenta';

  @override
  String get deleteWithApple => 'Confirmar con Apple y eliminar';

  @override
  String get deleteWithGoogle => 'Confirmar con Google y eliminar';

  @override
  String get deletePhoneLabel => 'Número de teléfono';

  @override
  String get deleteSendCode => 'Enviar código';

  @override
  String get deleteCodeLabel => 'Código de 6 dígitos';

  @override
  String get deleteWithCode => 'Confirmar con el código y eliminar';

  @override
  String get deleteInProgress => 'Eliminando tu cuenta…';

  @override
  String get deleteDone => 'Tu cuenta se ha eliminado.';

  @override
  String get deleteSessionEnded =>
      'Se ha cerrado tu sesión. Si tu cuenta aún existe, inicia sesión e inténtalo de nuevo.';

  @override
  String get deleteErrWrongPassword => 'Esa contraseña no es correcta.';

  @override
  String get deleteErrReauth =>
      'Confirma de nuevo que eres tú y luego elimina la cuenta.';

  @override
  String get deleteErrMismatch =>
      'Ese acceso pertenece a otra cuenta. Usa la cuenta con la que has iniciado sesión.';

  @override
  String get deleteErrNotAllowed =>
      'Esta cuenta no se puede eliminar desde la aplicación. Contacta con soporte.';

  @override
  String get deleteErrNotSignedIn => 'Inicia sesión para eliminar tu cuenta.';

  @override
  String get deleteErrFailed =>
      'No hemos podido conectar con KINAN. Puede que tu cuenta no se haya eliminado; inténtalo de nuevo.';

  @override
  String get deleteWebLink =>
      'También puedes eliminar tu cuenta en kinan.shop (Cuenta → Eliminar cuenta).';

  @override
  String get linkSignInTitle => 'Inicia sesión para ver esto';

  @override
  String get linkSignInBody =>
      'Esta página es de tus pedidos. Inicia sesión con la cuenta que hizo el pedido y se abrirá automáticamente.';

  @override
  String get linkProductTitle => 'Producto';

  @override
  String get linkShopTitle => 'Tienda';

  @override
  String linkOrderTitle(String id) {
    return 'Pedido $id';
  }

  @override
  String linkGroupTitle(String code) {
    return 'Grupo de envío $code';
  }

  @override
  String get linkTrackingTitle => 'Seguimiento';

  @override
  String linkTrackingBody(String carrier, String number) {
    return '$carrier $number';
  }

  @override
  String linkReturnTitle(String code) {
    return 'Devolución $code';
  }

  @override
  String get notificationView => 'Ver';

  @override
  String get errorNetwork =>
      'Sin conexión. Revisa tu internet e inténtalo de nuevo.';

  @override
  String get errorGeneric => 'Algo ha salido mal. Inténtalo de nuevo.';

  @override
  String get ddpIncluded => 'Aranceles e impuestos incluidos';

  @override
  String get qtyLess => 'Menos';

  @override
  String get qtyMore => 'Más';

  @override
  String get navHome => 'Inicio';

  @override
  String get navSearch => 'Buscar';

  @override
  String get navCart => 'Carrito';

  @override
  String get navCategories => 'Categorías';

  @override
  String get navAccount => 'Cuenta';

  @override
  String get homeFeatured => 'Popular ahora';

  @override
  String get homeEmpty => 'Llegan nuevos productos.';

  @override
  String get homeTrust =>
      'El precio que ves es el que pagas: aranceles e IVA incluidos, nada más que pagar en la entrega.';

  @override
  String get searchHint => 'Buscar productos o tiendas';

  @override
  String get searchStart => 'Busca en todo el catálogo de KINAN.';

  @override
  String searchNoResults(String query) {
    return 'No hay resultados para “$query”';
  }

  @override
  String get productNotAvailable => 'No disponible para entrega en tu país.';

  @override
  String get productOutOfStock => 'Agotado';

  @override
  String get productChooseOption => 'Elige una opción';

  @override
  String get addToCart => 'Añadir al carrito';

  @override
  String get addedToCart => 'Añadido a tu carrito';

  @override
  String get viewCart => 'Ver carrito';

  @override
  String get productDescription => 'Descripción';

  @override
  String productSoldBy(String shop) {
    return 'Vendido por $shop';
  }

  @override
  String deliveryBusinessDays(int min, int max) {
    return 'Entrega en $min–$max días laborables';
  }

  @override
  String deliveryCalendarDays(int min, int max) {
    return 'Entrega en $min–$max días';
  }

  @override
  String get returns14 => 'Devoluciones en 14 días';

  @override
  String get securePayment => 'Pago seguro con Apple Pay, Google Pay o tarjeta';

  @override
  String get cartTitle => 'Carrito';

  @override
  String get cartEmpty => 'Tu carrito está vacío.';

  @override
  String get cartStartShopping => 'Empezar a comprar';

  @override
  String get cartRemove => 'Quitar';

  @override
  String get cartSubtotal => 'Subtotal';

  @override
  String get cartSubtotalNote =>
      'La entrega y el total final se confirman al pagar.';

  @override
  String get cartCheckout => 'Tramitar pedido';

  @override
  String get cartSyncPending =>
      'Guardado en este teléfono. Se sincronizará con tu cuenta cuando vuelvas a tener conexión.';

  @override
  String get checkoutTitle => 'Pago';

  @override
  String get checkoutAddress => 'Dirección de entrega';

  @override
  String get fieldName => 'Nombre completo';

  @override
  String get fieldPhone => 'Teléfono (para el mensajero)';

  @override
  String get fieldCountry => 'País';

  @override
  String get fieldCity => 'Ciudad';

  @override
  String get fieldLine1 => 'Dirección, línea 1';

  @override
  String get fieldLine2 => 'Dirección, línea 2 (opcional)';

  @override
  String get fieldPostcode => 'Código postal';

  @override
  String get fieldRequired => 'Obligatorio';

  @override
  String get checkoutDelivery => 'Entrega';

  @override
  String get checkoutDeliveryFree => 'Gratis';

  @override
  String get checkoutEstimating => 'Calculando la entrega…';

  @override
  String get checkoutTotalNote =>
      'Se cobra en tu tarjeta el total que aparece en la pantalla de pago.';

  @override
  String get checkoutPay => 'Hacer el pedido y pagar';

  @override
  String get checkoutPaid => 'Pago recibido. ¡Gracias!';

  @override
  String get checkoutProcessing =>
      'Tu pago se está confirmando. Tu pedido se actualizará en breve.';

  @override
  String get checkoutCancelled =>
      'Pago cancelado. Tu pedido está guardado: puedes pagarlo desde tus pedidos.';

  @override
  String get checkoutFailed =>
      'El pago no se ha completado. No se te ha cobrado nada.';

  @override
  String get checkoutUnavailable =>
      'El pago con tarjeta no está disponible ahora. Tu pedido está guardado: puedes pagarlo desde tus pedidos.';

  @override
  String get signInTitle => 'Inicia sesión para continuar';

  @override
  String get signInSubtitle =>
      'Sigue tus pedidos, gestiona devoluciones y paga.';

  @override
  String get signInApple => 'Continuar con Apple';

  @override
  String get signInGoogle => 'Continuar con Google';

  @override
  String get signInEmail => 'Continuar con correo';

  @override
  String get fieldEmail => 'Correo electrónico';

  @override
  String get fieldPassword => 'Contraseña';

  @override
  String get signInSubmit => 'Iniciar sesión';

  @override
  String get registerSubmit => 'Crear cuenta';

  @override
  String get signInShowRegister => '¿Nuevo en KINAN? Crea una cuenta';

  @override
  String get signInShowLogin => '¿Ya tienes cuenta? Inicia sesión';

  @override
  String get signInFailed =>
      'No se ha podido iniciar sesión. Inténtalo de nuevo.';

  @override
  String get signInWrongPassword =>
      'El correo o la contraseña no son correctos.';

  @override
  String get signInPasswordRule => 'Al menos 8 caracteres';

  @override
  String get ordersTitle => 'Pedidos';

  @override
  String get ordersEmpty => 'Aún no hay pedidos.';

  @override
  String orderItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count artículos',
      one: '1 artículo',
    );
    return '$_temp0';
  }

  @override
  String get statusPendingPayment => 'Pendiente de pago';

  @override
  String get statusPaid => 'Pagado';

  @override
  String get statusProcessing => 'En preparación';

  @override
  String get statusShipped => 'En camino';

  @override
  String get statusDelivered => 'Entregado';

  @override
  String get statusCancelled => 'Cancelado';

  @override
  String get statusRefunded => 'Reembolsado';

  @override
  String get statusAttention => 'Requiere atención';

  @override
  String get orderPayNow => 'Pagar ahora';

  @override
  String get orderConsolidationTitle =>
      'Tus paquetes se agrupan en una sola entrega';

  @override
  String orderParcelsArrived(int arrived, int expected) {
    return '$arrived de $expected paquetes en nuestro centro';
  }

  @override
  String get consCollecting => 'Reuniendo tus paquetes';

  @override
  String get consWaiting => 'Esperando los paquetes';

  @override
  String get consReady => 'Empaquetando en un solo paquete';

  @override
  String get consDispatched => 'Enviado hacia ti';

  @override
  String get consOnHold => 'En pausa, nuestro equipo lo está revisando';

  @override
  String get orderShipments => 'Seguimiento del paquete';

  @override
  String get orderNoTrackingYet =>
      'El seguimiento aparecerá aquí en cuanto se envíe tu paquete.';

  @override
  String get orderOpenCarrier => 'Abrir la página del transportista';

  @override
  String get orderReturn => 'Devolver o informar de un problema';

  @override
  String get returnsTitle => 'Devoluciones';

  @override
  String get returnsEmpty => 'No hay devoluciones.';

  @override
  String get returnTypeDamaged => 'Dañado o defectuoso';

  @override
  String get returnTypeChangeOfMind => 'He cambiado de opinión';

  @override
  String get returnEvidence => 'Fotos o un vídeo corto';

  @override
  String get returnEvidenceHint =>
      'Obligatorio para artículos dañados o defectuosos. Hasta 6 archivos.';

  @override
  String get returnAddFromLibrary => 'Elegir de la fototeca';

  @override
  String get returnTakePhoto => 'Hacer una foto';

  @override
  String get returnNote => 'Cuéntanos qué ha pasado (opcional)';

  @override
  String get returnSubmit => 'Enviar solicitud';

  @override
  String returnSubmitted(String code) {
    return 'Solicitud $code enviada. Respondemos en 2 días laborables.';
  }

  @override
  String get returnUploading => 'Subiendo…';

  @override
  String get returnErrNoEvidence =>
      'Añade al menos una foto o un vídeo del daño.';

  @override
  String get returnErrTooMany => 'Hasta 6 archivos.';

  @override
  String get returnErrTooLarge =>
      'Un archivo es demasiado grande (fotos de hasta 10 MB, vídeos de hasta 50 MB).';

  @override
  String get returnErrUnsupported => 'Este tipo de archivo no es compatible.';

  @override
  String get returnStatusUnderReview => 'En revisión';

  @override
  String get returnStatusOffered => 'Oferta lista';

  @override
  String get returnStatusApproved => 'Aprobado';

  @override
  String get returnStatusAwaiting => 'Esperando el artículo';

  @override
  String get returnStatusRefunded => 'Reembolsado';

  @override
  String get returnStatusResolved => 'Resuelto';

  @override
  String get returnStatusRejected => 'No aceptado';

  @override
  String get accountGuestBody =>
      'Inicia sesión para ver tus pedidos y devoluciones.';

  @override
  String get accountSignIn => 'Iniciar sesión';

  @override
  String get accountOrders => 'Pedidos';

  @override
  String get accountReturns => 'Devoluciones';

  @override
  String get accountCurrency => 'Moneda';

  @override
  String get accountCurrencyAuto => 'Automático';

  @override
  String get navShop => 'Tienda';

  @override
  String get navOrders => 'Pedidos';

  @override
  String get allProducts => 'Todos los productos';

  @override
  String get apply => 'Aplicar';

  @override
  String get backToShop => 'Volver a la tienda';

  @override
  String campaignSoon(int pct) {
    return 'Empieza pronto · hasta un $pct % de descuento';
  }

  @override
  String campaignUpTo(int pct) {
    return 'Hasta un $pct % de descuento · ofertas nuevas cada día';
  }

  @override
  String get cardDays => 'días';

  @override
  String get cardDelivery => 'Entrega';

  @override
  String get changeCountry => 'Cambiar de país';

  @override
  String get chipAll => 'Todo';

  @override
  String get clearSearch => 'Borrar';

  @override
  String get collectionEnded => 'Esta colección ha terminado';

  @override
  String get collectionEndedBody => 'Explora todo lo demás en la tienda.';

  @override
  String countryChanged(String name) {
    return 'País de entrega: $name';
  }

  @override
  String get countryConfirm => 'Confirmar país de entrega';

  @override
  String get countryFoot => 'Puedes cambiar de país cuando quieras.';

  @override
  String get countryNoMatch => 'Ningún país coincide con tu búsqueda.';

  @override
  String get countrySearch => 'Buscar países';

  @override
  String get countrySub => 'Te mostraremos productos que se envían a tu país.';

  @override
  String get countrySuggested => 'Sugerido';

  @override
  String get countryTitle => '¿Dónde entregamos tu pedido?';

  @override
  String get dealLabel => 'Oferta';

  @override
  String get dealsDaily => 'Ofertas nuevas cada día a medianoche';

  @override
  String get dealsFailed => 'No se han podido cargar las ofertas';

  @override
  String get deliverTo => 'Entregar a';

  @override
  String get deliveryCountry => 'País de entrega';

  @override
  String get departmentFast => 'Entrega rápida en Europa y Reino Unido';

  @override
  String get departmentLine =>
      'Productos populares enviados con rapidez desde almacenes europeos y británicos.';

  @override
  String get endsIn => 'Termina en';

  @override
  String get loadingMore => 'Cargando más productos…';

  @override
  String maxPrice(String symbol) {
    return 'Máx. $symbol';
  }

  @override
  String minPrice(String symbol) {
    return 'Mín. $symbol';
  }

  @override
  String get newProductsSoon => 'Llegan nuevos productos';

  @override
  String get newProductsSoonBody =>
      'Los vendedores están añadiendo sus primeros artículos. Vuelve pronto.';

  @override
  String get noDeals => 'No hay ofertas ahora mismo';

  @override
  String get noProductsCountry =>
      'Ahora mismo ningún producto se envía a este país.';

  @override
  String get noProductsMatch => 'No hay productos que coincidan';

  @override
  String get noProductsMatchBody =>
      'Prueba con otra palabra u otro rango de precios.';

  @override
  String get noShops => 'Aún no hay tiendas';

  @override
  String get noShopsBody =>
      'Los vendedores se están preparando. Vuelve pronto.';

  @override
  String get priceCalculatingShipping => 'Calculando el envío…';

  @override
  String get priceInclShipping => 'Envío incluido';

  @override
  String get pricePlusShipping => '+ envío';

  @override
  String get priceProductOnly => 'Precio del producto · sin envío';

  @override
  String productCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count productos',
      one: '1 producto',
    );
    return '$_temp0';
  }

  @override
  String get productsLoadFailed => 'No se han podido cargar los productos';

  @override
  String get productsTitle => 'Productos';

  @override
  String get productsWord => 'productos';

  @override
  String get regionAmericas => 'Norteamérica';

  @override
  String get regionEurope => 'Europa';

  @override
  String get regionOceania => 'Oceanía';

  @override
  String get regionOther => 'Más países';

  @override
  String resultsFor(String query) {
    return 'Resultados para “$query”';
  }

  @override
  String get returnPolicy => 'Política de devoluciones';

  @override
  String get searchAction => 'Buscar';

  @override
  String get seeAll => 'Ver todo';

  @override
  String get sellerCenter => 'Centro de vendedores';

  @override
  String get share => 'Compartir';

  @override
  String get shipsFromEurope => 'Se envía desde Europa';

  @override
  String get shipsFromUk => 'Se envía desde Reino Unido';

  @override
  String get shopByDepartment => 'Comprar por departamento';

  @override
  String get shopTheSale => 'Ver las rebajas';

  @override
  String get shopsIntro =>
      'Vendedores independientes de Kinan. Combina productos de cualquiera en un solo carrito.';

  @override
  String get shopsTitle => 'Tiendas';

  @override
  String get sortLabel => 'Ordenar';

  @override
  String get sortNewest => 'Más recientes';

  @override
  String get sortPriceAsc => 'Precio: de menor a mayor';

  @override
  String get sortPriceDesc => 'Precio: de mayor a menor';

  @override
  String get themeDark => 'Modo oscuro';

  @override
  String get themeLight => 'Modo claro';

  @override
  String get todaysDeals => 'Ofertas de hoy';

  @override
  String get savedAdded => 'Guardado: te avisaremos si baja el precio';

  @override
  String get savedRemoved => 'Quitado de los artículos guardados';

  @override
  String get priceIncludingShipping => 'con envío incluido';

  @override
  String get priceShippingIncluded => 'envío incluido';

  @override
  String pieces(int count) {
    return '$count uds.';
  }

  @override
  String onlyLeft(int count) {
    return 'Solo quedan $count';
  }

  @override
  String get inStock => 'En stock';

  @override
  String photoN(int n) {
    return 'Foto $n';
  }

  @override
  String get soldBy => 'Vendido por';

  @override
  String get todaysDealEndsIn => 'Oferta de hoy · termina en';

  @override
  String get optionLabel => 'Opción';

  @override
  String get buyNow => 'Comprar ahora';

  @override
  String get saveLabel => 'Guardar';

  @override
  String get savedLabel => 'Guardado';

  @override
  String get defaultReturnPolicy =>
      'Solo se aceptan devoluciones de artículos que lleguen dañados o distintos del anuncio. Contacta con el soporte de Kinan en los 7 días siguientes a la entrega, con fotos.';

  @override
  String get aboutProduct => 'Sobre este producto';

  @override
  String get arrives => 'Llega';

  @override
  String get shippingLabel => 'Envío:';

  @override
  String get shippingPriced =>
      'calculado para tu dirección · seguimiento incluido';

  @override
  String get deliveryLabel => 'Entrega';

  @override
  String daysRange(String range) {
    return '$range días';
  }

  @override
  String get trackingLabel => 'Seguimiento';

  @override
  String get trackingIncluded => 'Incluido';

  @override
  String get preparingOrder => 'Preparando tu pedido';

  @override
  String get shippingDirectNote =>
      'Este artículo se envía en su propio paquete, así que puede llegar por separado.';

  @override
  String get shippingHubNote =>
      'Cada artículo se revisa antes de enviártelo. Recibes un número de seguimiento en cuanto sale tu paquete.';

  @override
  String get reviewsTitle => 'Reseñas';

  @override
  String get verifiedPurchase => 'Compra verificada';

  @override
  String get similarProducts => 'Productos similares';

  @override
  String landedItemShipping(String item, String fee) {
    return 'Artículo $item + envío $fee';
  }

  @override
  String get arrivesInAbout => 'llega en unos';

  @override
  String get shippingIncludedTitle => 'Envío incluido';

  @override
  String get dutiesMayApply =>
      'La aduana de tu país puede cobrar aranceles o IVA en la entrega.';

  @override
  String get taxesIncludedNote =>
      'Los aranceles e impuestos de tu país están incluidos en este precio: nada más que pagar en la entrega.';

  @override
  String get priceIncludes => 'El precio incluye';

  @override
  String get importDuty => 'aranceles de importación';

  @override
  String get customsHandlingFee => 'gastos de gestión de aduanas';

  @override
  String get vatTax => 'IVA / impuestos';

  @override
  String get nothingMoreOnDelivery => 'nada más que pagar en la entrega.';

  @override
  String get chargesIncludedNote =>
      'El envío y los cargos de importación aprobados están incluidos en este precio.';

  @override
  String euImportDutyNote(String fee) {
    return 'La entrega incluye el arancel de la UE ($fee): nada más que pagar en la entrega.';
  }

  @override
  String get mayArriveAfterChristmas => 'Puede llegar después de Navidad';

  @override
  String get arrivesBeforeChristmas => 'Llega antes de Navidad';

  @override
  String get orderBy => 'pide antes del';

  @override
  String cartItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count artículos',
      one: '1 artículo',
    );
    return '$_temp0';
  }

  @override
  String cartShippingTo(String country) {
    return 'Envío a $country';
  }

  @override
  String get cartShippingLabel => 'Envío';

  @override
  String get cartAtCheckout => 'Al pagar';

  @override
  String get cartTotal => 'Total';

  @override
  String get cartPlusShipping => '+ envío';

  @override
  String get cartShippingIncluded => 'Incluido';

  @override
  String get cartDeliveryEstimates => 'Plazos de entrega estimados';

  @override
  String get cartWarehouseDelivery => 'Entrega desde almacén';

  @override
  String get cartDirectDelivery => 'Entrega directa';

  @override
  String get cartDeliveryUnknown => 'Plazo de entrega no disponible';

  @override
  String get cartKeepShopping => 'Seguir comprando';

  @override
  String get cartShipsSeparately => 'Se envía por separado';

  @override
  String get cartEmptyTitle => 'Tu carrito está vacío';

  @override
  String get cartEmptyBody => 'Ver productos ahora';

  @override
  String get cartBrowse => 'Ver productos';

  @override
  String cartBlocked(String country) {
    return 'Algunos artículos no se pueden entregar en $country. Quítalos o cambia de país para pagar.';
  }

  @override
  String get whyUnavailable => 'Este producto no se puede enviar a este país.';

  @override
  String get whyOverLimit =>
      'La entrega en este país tarda más de lo que permitimos.';

  @override
  String get whyPendingVerification =>
      'Aún estamos comprobando la entrega en este país.';

  @override
  String get whyOutOfStock => 'Este producto está agotado.';

  @override
  String get whyMarketNotOpen => 'Todavía no vendemos en este país.';

  @override
  String get whyNotAvailable => 'Este producto ya no está disponible.';

  @override
  String get whyVariantNotFound => 'Esta opción ya no está disponible.';

  @override
  String get signInToKinan => 'Inicia sesión en Kinan';

  @override
  String get createKinanAccount => 'Crea tu cuenta de Kinan';

  @override
  String get signInTab => 'Iniciar sesión';

  @override
  String get createAccountTab => 'Crear cuenta';

  @override
  String get forgotPassword => '¿Has olvidado tu contraseña?';

  @override
  String get registerAgree =>
      'Al menos 8 caracteres. Al crear una cuenta aceptas los';

  @override
  String get termsOfService => 'Términos del servicio';

  @override
  String get andWord => 'y';

  @override
  String get privacyPolicy => 'Política de privacidad';

  @override
  String get fieldNameShort => 'Nombre';

  @override
  String get signedInToast => 'Sesión iniciada';

  @override
  String get welcomeToast => 'Te damos la bienvenida a Kinan';

  @override
  String get orWithEmail => 'o con el correo';

  @override
  String get acKinanCustomer => 'Cliente de Kinan';

  @override
  String get acKinanId => 'ID de Kinan';

  @override
  String get acKinanIdCopied => 'ID de Kinan copiado';

  @override
  String get acYourOrders => 'Tus pedidos';

  @override
  String get acProfileSecurity => 'Perfil y seguridad';

  @override
  String get acYourName => 'Tu nombre';

  @override
  String get acEmail => 'Correo electrónico';

  @override
  String get acSaveName => 'Guardar nombre';

  @override
  String get acChangePassword => 'Cambiar contraseña';

  @override
  String get acCurrentPassword => 'Contraseña actual';

  @override
  String get acNewPassword => 'Nueva contraseña';

  @override
  String get acPasswordHint =>
      'Al menos 8 caracteres. Aquí sigues con la sesión iniciada; se cerrará en los demás dispositivos.';

  @override
  String get acPasswordChanged => 'Contraseña cambiada';

  @override
  String get acDeleteMyAccount => 'Eliminar mi cuenta';

  @override
  String get acDeliveryAddresses => 'Direcciones de entrega';

  @override
  String get acAddressesIntro =>
      'Elige adónde van tus pedidos. Los precios con envío dependen de la dirección elegida.';

  @override
  String get acShippingHere => 'Se envía aquí';

  @override
  String get acAddAddress => '+ Añadir una dirección';

  @override
  String get acNoAddress => 'Aún no hay direcciones.';

  @override
  String get acRemoveAddress => '¿Quitar esta dirección?';

  @override
  String get acShipsHereToast => 'Los pedidos se enviarán a esta dirección';

  @override
  String get acEditAddress => 'Editar dirección';

  @override
  String get acSaveAddress => 'Guardar dirección';

  @override
  String get acAddressLabel => 'Nombre de esta dirección (opcional)';

  @override
  String get acAddressLabelHint => 'Casa, Trabajo…';

  @override
  String get acEdit => 'Editar';

  @override
  String get acLine1 => 'Calle y número';

  @override
  String get acLine2 => 'Piso, edificio (opcional)';

  @override
  String get acState => 'Estado / provincia (opcional)';

  @override
  String get acPostcode => 'Código postal';

  @override
  String get acSavedShops => 'Artículos y tiendas guardados';

  @override
  String get acShops => 'Tiendas';

  @override
  String get acAllShops => 'Todas las tiendas de Kinan';

  @override
  String get acSavedItems => 'Artículos guardados';

  @override
  String get acSavedItemsSub =>
      'Te escribimos cuando baja un precio o vuelve un artículo';

  @override
  String get acPreferences => 'Preferencias';

  @override
  String get acLanguage => 'Idioma';

  @override
  String get acLanguageSub => 'La aplicación usa este idioma.';

  @override
  String get acCurrency => 'Moneda';

  @override
  String get acCurrencySub =>
      'Los precios se muestran y se cobran en esta moneda.';

  @override
  String get acAuto => 'Auto';

  @override
  String get acHelp => 'Ayuda y soporte';

  @override
  String get acTrackOrReturn => 'Seguir un pedido o pedir una devolución';

  @override
  String get acTrackOrReturnSub =>
      'Abre el pedido y luego Seguir paquete o Devolución';

  @override
  String get acEmailSupport => 'Soporte por correo';

  @override
  String get acLegal => 'Términos y privacidad';

  @override
  String get acTermsSub => 'Pedidos, entrega, devoluciones y reembolsos';

  @override
  String get acPrivacySub => 'Qué guardamos sobre ti y por qué';

  @override
  String get acLegalNotice => 'Aviso legal';

  @override
  String get acLegalNoticeSub => 'Quién gestiona Kinan';

  @override
  String get acWantToSell => '¿Quieres vender en Kinan?';

  @override
  String get acOpenSellerCenter => 'Abrir el Centro de vendedores';

  @override
  String get acSaved => 'Guardado';

  @override
  String get acNothingSaved => 'Aún no has guardado nada';

  @override
  String get acNothingSavedSub =>
      'Toca Guardar en cualquier producto para tenerlo aquí.';

  @override
  String get acSavedIntro =>
      'Te escribimos cuando uno de ellos baja de precio o vuelve a estar en stock.';

  @override
  String acPriceDropped(String price) {
    return 'El precio ha bajado desde $price';
  }

  @override
  String get acCancel => 'Cancelar';

  @override
  String get acBackToAccount => 'Cuenta';

  @override
  String get ordYourOrders => 'Tus pedidos';

  @override
  String get ordEmptyTitle => 'Aún no hay pedidos';

  @override
  String get ordEmptyBody => 'Cuando hagas un pedido, podrás seguirlo aquí.';

  @override
  String get ordStartShopping => 'Empezar a comprar';

  @override
  String get ordAwaitingPayment => 'Este pedido está pendiente de pago.';

  @override
  String ordPlaced(String date) {
    return 'Realizado el $date';
  }

  @override
  String get ordDiscount => 'Descuento';

  @override
  String get ordDeliveryAddress => 'Dirección de entrega';

  @override
  String get ordCancel => 'Cancelar pedido';

  @override
  String get ordCancelConfirm =>
      '¿Cancelar este pedido? Si ya has pagado, se te reembolsará.';

  @override
  String get ordCancelled => 'Pedido cancelado';

  @override
  String get ordKeep => 'Mantener pedido';

  @override
  String get journeyPaid => 'Pedido confirmado';

  @override
  String get journeyPrep => 'Preparando tu pedido';

  @override
  String get journeyCheck => 'Control de calidad';

  @override
  String get journeyPacked => 'Revisado y empaquetado';

  @override
  String get journeySent => 'Enviado, en tránsito hacia ti';

  @override
  String get journeyDirect => 'En camino hacia ti';

  @override
  String get parcelSeparate => 'Paquete aparte';

  @override
  String get parcelDelivery => 'Entrega';

  @override
  String get parcelTrack => 'Seguir paquete';

  @override
  String get orderHeld => 'Guardado en nuestro almacén';

  @override
  String get qcTitle => 'Fotos de nuestro almacén';

  @override
  String get qcWait => 'Inspección con fotos solicitada';

  @override
  String get qcAccept => 'Todo bien, envíalo';

  @override
  String get qcProblem => 'Informar de un problema';

  @override
  String get deliveryIssue => 'Informar de un problema de entrega';

  @override
  String get parcelLate => 'El paquete se retrasa';

  @override
  String get parcelMissing => 'Marcado como entregado pero no recibido';

  @override
  String get parcelDamage => 'El paquete llegó dañado';

  @override
  String get parcelOther => 'Otro problema de entrega';

  @override
  String get parcelAll => 'Pedido completo';

  @override
  String get orderChat => 'Mensajes';

  @override
  String get orderSupport => 'Soporte de Kinan';

  @override
  String get orderSend => 'Enviar';

  @override
  String get orderReview => 'Escribir una reseña';

  @override
  String get orderGallery => 'De la galería';

  @override
  String get orderInvoice => 'Factura (PDF)';

  @override
  String get orderSent => 'Enviado';

  @override
  String get checkoutRegion => 'Estado / provincia (opcional)';

  @override
  String get checkoutCoupon => 'Código de cupón (opcional)';

  @override
  String get ordersSelect => 'Seleccionar';

  @override
  String get ordersAll => 'Seleccionar todo';

  @override
  String get ordersHide => 'Eliminar';

  @override
  String get ordersConfirm =>
      '¿Eliminar de tu lista los pedidos seleccionados? Tus recibos y registros se conservan.';

  @override
  String get ordersHidden => 'Eliminado de tu lista';

  @override
  String get ordersStored => 'Almacenado';

  @override
  String get offlineBanner => 'Estás sin conexión';

  @override
  String get guestTrack => 'Seguir pedido';

  @override
  String get guestRef => 'Referencia del pedido';

  @override
  String get guestInvalid => 'Escribe la referencia del pedido y tu correo.';

  @override
  String get guestNoParcel => 'Aún no ha salido ningún paquete.';

  @override
  String get guestHistory => 'Historial del pedido';

  @override
  String get photoSearch => 'Buscar por foto';

  @override
  String get assistantTitle => 'Asistente de compras';

  @override
  String get assistantIntro =>
      '¡Hola! Dime qué buscas, por ejemplo “un regalo para mi madre por menos de 30”, y lo encontraré en KINAN.';

  @override
  String get assistantHint => 'Escribe un mensaje';

  @override
  String get assistantSend => 'Enviar';

  @override
  String get photoCamera => 'Hacer una foto';

  @override
  String get photoGallery => 'Elegir de la galería';

  @override
  String get photoCameraUnavailable =>
      'La cámara no está disponible en este dispositivo. Elige una foto de la galería.';

  @override
  String get photoEmpty => 'No hay productos que coincidan';

  @override
  String get photoUnavailable => 'Precio no disponible';

  @override
  String get photoDetails => 'Ver producto';

  @override
  String get reqTitle => 'Solicitar un producto';

  @override
  String get reqLink => 'Enlace del producto';

  @override
  String get reqName => 'Nombre del producto (opcional)';

  @override
  String get reqPrice => 'Precio en la página (¥)';

  @override
  String get reqQty => 'Cantidad';

  @override
  String get reqVariant => 'Talla, color u opción';

  @override
  String get reqNotes => 'Notas para Kinan (opcional)';

  @override
  String get reqList => 'Tus solicitudes';

  @override
  String get reqEmpty => 'Aún no hay solicitudes';

  @override
  String get reqWait => 'Esperando el precio de Kinan';

  @override
  String get reqReady => 'Precio listo';

  @override
  String get reqListed => 'Ya en la tienda';

  @override
  String get reqDeclined => 'No disponible';

  @override
  String get reqBuy => 'Comprar ahora';

  @override
  String get recentLabel => 'Búsquedas recientes';

  @override
  String get pairLabel => 'Comprados juntos';

  @override
  String get footerCatalog => 'Catálogo';

  @override
  String get footerAbout => 'Acerca de Kinan';

  @override
  String get footerSeller => 'Términos para vendedores';

  @override
  String get pushChoice => 'Notificaciones';

  @override
  String get onboardingSkip => 'Omitir';

  @override
  String get launchGoodMorning => 'Buenos días';

  @override
  String get launchGoodAfternoon => 'Buenas tardes';

  @override
  String get launchGoodEvening => 'Buenas noches';

  @override
  String get launchWait => 'Un momento, la tienda se está preparando';

  @override
  String get onboardingNext => 'Siguiente';

  @override
  String get onboardingStart => 'Empezar a comprar';

  @override
  String get onboardingDdpTitle => 'Aranceles incluidos, donde se indique';

  @override
  String get onboardingDdpBody =>
      'Los productos marcados DDP muestran el precio completo al pagar: aranceles e impuestos incluidos, sin cargos en la entrega.';

  @override
  String get onboardingCartTitle => 'Un carrito, muchas tiendas';

  @override
  String get onboardingCartBody =>
      'Añade productos de distintos vendedores y paga una sola vez. Agrupamos la entrega por ti.';

  @override
  String get onboardingTrackTitle => 'Sigue cada paso';

  @override
  String get onboardingTrackBody =>
      'Pagado, en preparación, enviado, entregado: siempre sabes dónde está tu pedido.';

  @override
  String onboardingProgress(int current, int total) {
    return 'Paso $current de $total';
  }

  @override
  String get signInGuestTrack => 'Seguir un pedido sin iniciar sesión';

  @override
  String get reportProduct => 'Denunciar este producto';

  @override
  String get aiConsentTitle => 'Antes de usar la IA';

  @override
  String get aiConsentBody =>
      'Para encontrar productos, Kinan envía lo que escribes aquí y las fotos que eliges a servicios de IA: OpenAI, Anthropic o Google. No incluyas datos personales. Las respuestas de la IA pueden ser erróneas.';

  @override
  String get aiConsentPrivacy => 'Leer la política de privacidad';

  @override
  String get aiConsentAgree => 'Aceptar y continuar';

  @override
  String get aiNote =>
      'Las respuestas de la IA pueden ser erróneas. Los mensajes se envían a OpenAI, Anthropic o Google.';

  @override
  String get weeklyOffers => 'Ofertas semanales en la app';

  @override
  String get qaTitle => 'Preguntas y respuestas';

  @override
  String get qaHint => 'Talla, material, entrega…';

  @override
  String get qaAsk => 'Preguntar';

  @override
  String get qaNote =>
      'El asistente de Kinan responde al momento con los datos del producto; si no puede, Kinan responde pronto.';

  @override
  String get qaByAssistant => 'Respuesta del asistente de Kinan';

  @override
  String get qaByKinan => 'Respuesta de Kinan';

  @override
  String get qaWaiting => 'A la espera de respuesta';

  @override
  String get qaTooShort => 'Escribe tu pregunta';

  @override
  String get emailCodeTitle => 'Confirma tu correo';

  @override
  String get emailCodeSentTo => 'Hemos enviado un código a';

  @override
  String get emailCodeHint =>
      'El código vale 10 minutos. Si no ves el correo, mira en la carpeta de spam.';

  @override
  String get emailCodeAgain => 'Enviar un código nuevo';

  @override
  String get emailCodeNew => 'Hemos enviado un código nuevo';

  @override
  String get emailCodeOther => 'Usar otro correo';

  @override
  String get storedNote =>
      'Lo guardamos y lo enviamos en una caja con tus otros pedidos guardados.';

  @override
  String get storedShip => 'Enviar ahora mis pedidos guardados';

  @override
  String storedShipped(String count) {
    return 'Pedidos guardados que se enviarán juntos: $count';
  }

  @override
  String get homeHeroTitle => 'Todas las tiendas en un solo carrito';

  @override
  String get homeHeroBody =>
      'Pide a distintos vendedores y paga una sola vez. Reunimos tu pedido y sigues cada paso.';

  @override
  String get homeStart => 'Empezar a comprar';

  @override
  String get homePriceTitle => 'Conoce el coste de envío antes de pagar';

  @override
  String get homePriceBody =>
      'Los productos con la marca DDP incluyen aranceles e impuestos: nada que pagar en la entrega.';

  @override
  String get homeCartTitle => 'Un carrito para muchas tiendas';

  @override
  String get homeCartBody => 'Paga una vez y nosotros reunimos tus paquetes.';

  @override
  String get homeTrackTitle => 'Sigue cada paso';

  @override
  String get homeTrackBody => 'Desde el pago hasta tu puerta.';

  @override
  String get savedUndo => 'Deshacer';

  @override
  String get savedPriceDropped => 'Bajó de precio';

  @override
  String savedCheaperBy(String amount) {
    return 'Ha bajado $amount desde que lo guardaste';
  }

  @override
  String get savedEmailWhenBack => 'Te escribimos cuando vuelva';

  @override
  String get savedRemoveLabel => 'Quitar de los guardados';
}
