// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'ship_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Spanish Castilian (`es`).
class ShipLocalizationsEs extends ShipLocalizations {
  ShipLocalizationsEs([String locale = 'es']) : super(locale);

  @override
  String get appTitle => 'Kinan Ship';

  @override
  String get brandShip => 'Ship';

  @override
  String get configError => 'Esta copia de Kinan Ship se creó para otro servidor. Instala la aplicación oficial.';

  @override
  String get demoNotice => 'Vista previa: los transportistas y los precios son ejemplos, no ofertas reales.';

  @override
  String get sendParcel => 'Enviar un paquete';

  @override
  String get from => 'Desde';

  @override
  String get to => 'Hasta';

  @override
  String get country => 'País';

  @override
  String get city => 'Ciudad o localidad';

  @override
  String get postcodeOptional => 'Código postal (opcional)';

  @override
  String get swap => 'Intercambiar los dos lugares';

  @override
  String get addParcel => 'Añadir otro paquete';

  @override
  String get removeParcel => 'Quitar este paquete';

  @override
  String parcelN(num n) {
    return 'Paquete $n';
  }

  @override
  String get weightKg => 'Peso (kg)';

  @override
  String get lengthCm => 'Largo (cm)';

  @override
  String get widthCm => 'Ancho (cm)';

  @override
  String get heightCm => 'Alto (cm)';

  @override
  String get whatInside => 'Qué contiene';

  @override
  String get goodsDescription => 'Descripción de la mercancía';

  @override
  String get goodsValue => 'Valor de la mercancía (€)';

  @override
  String get goodsItems => 'Tipos de mercancía';

  @override
  String get customsNote =>
      'Necesario para la aduana. Kinan paga los aranceles e impuestos, así que el destinatario no paga nada en la entrega.';

  @override
  String get compare => 'Comparar precios';

  @override
  String get comparing => 'Comparando precios…';

  @override
  String get offersTitle => 'Ofertas de entrega';

  @override
  String get fillIn => 'Rellena el envío para ver precios y plazos de entrega.';

  @override
  String get noOffers =>
      'Ningún transportista ofrece entrega puerta a puerta con aranceles pagados para este envío. Prueba con paquetes más pequeños o ligeros.';

  @override
  String offersCount(num count, String kg) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count ofertas', one: '1 oferta');
    return '$_temp0 · peso facturado $kg kg';
  }

  @override
  String get lowestPrice => 'Precio más bajo';

  @override
  String get fastest => 'Entrega más rápida';

  @override
  String get termsAll => 'Cada oferta tiene sus condiciones de envío: indican quién paga los aranceles e impuestos.';

  @override
  String get included => 'Incluido';

  @override
  String get notIncluded => 'No incluido';

  @override
  String get notConfirmed => 'Sin confirmar';

  @override
  String get dropOff => 'Tú entregas el paquete en la oficina de correos';

  @override
  String get collectionNotConfirmed => 'La recogida en casa del remitente no está confirmada';

  @override
  String get cannotBookYet => 'Aún no se puede reservar';

  @override
  String get bookOnWebsite => 'Reservar esta oferta en la web';

  @override
  String get bestValue => 'Mejor relación calidad-precio';

  @override
  String get acceptDuties =>
      'Entiendo que los aranceles e impuestos no están incluidos: puede que el destinatario tenga que pagarlos en la entrega, junto con una tasa de aduana.';

  @override
  String get acceptExw => 'Entiendo que debo organizar y pagar los servicios no incluidos.';

  @override
  String get dutiesEstimated => 'Los aranceles e impuestos se estiman para mercancías corrientes; Kinan cubre cualquier diferencia.';

  @override
  String get shipping => 'Envío';

  @override
  String get dutiesTaxes => 'Aranceles e impuestos';

  @override
  String get total => 'Total';

  @override
  String get doorToDoor => 'Puerta a puerta: recogido al remitente y entregado al destinatario';

  @override
  String workingDays(num min) {
    String _temp0 = intl.Intl.pluralLogic(min, locale: localeName, other: '$min días laborables', one: '1 día laborable');
    return '$_temp0';
  }

  @override
  String workingDaysRange(num min, num max) {
    return '$min–$max días laborables';
  }

  @override
  String get chooseOffer => 'Elegir esta oferta';

  @override
  String get chosen => 'Elegida';

  @override
  String get bookTitle => 'Reservar esta oferta';

  @override
  String get sender => 'Remitente';

  @override
  String get receiver => 'Destinatario';

  @override
  String get fullName => 'Nombre completo';

  @override
  String get phone => 'Teléfono con prefijo del país';

  @override
  String get email => 'Correo electrónico';

  @override
  String get emailOptional => 'Correo electrónico (opcional)';

  @override
  String get street => 'Calle y número';

  @override
  String get flat => 'Piso, planta (opcional)';

  @override
  String get postcode => 'Código postal';

  @override
  String get noProhibited =>
      'El paquete no contiene mercancías prohibidas ni peligrosas (baterías sueltas, líquidos inflamables, armas, dinero en efectivo, medicamentos sin receta).';

  @override
  String get acceptTerms => 'Acepto los términos y el aviso de privacidad.';

  @override
  String get readTerms => 'Términos';

  @override
  String get readPrivacy => 'Aviso de privacidad';

  @override
  String get bookAndPay => 'Reservar y pagar';

  @override
  String get yourBooking => 'Tu reserva';

  @override
  String get sendAnother => 'Enviar otro paquete';

  @override
  String get stepPayment => 'Pago';

  @override
  String get stepPaid => 'Pagado';

  @override
  String get stepBooked => 'Transportista reservado';

  @override
  String get stepDelivered => 'Entregado';

  @override
  String get reference => 'Referencia';

  @override
  String get termsShort => 'Compara transportistas, precios y condiciones de envío.';

  @override
  String get followParcel => 'Seguir el paquete';

  @override
  String get printLabel => 'Imprimir la etiqueta';

  @override
  String get labelHint => 'Pega la etiqueta en el paquete antes de que llegue el transportista.';

  @override
  String get collection => 'El transportista recogerá el paquete en tu dirección. Número de recogida:';

  @override
  String get invoice => 'Descargar la factura (PDF)';

  @override
  String get bookingCarrier => 'Estamos reservando el transportista. Recibirás la etiqueta y el día de recogida por correo.';

  @override
  String get payNow => 'Pagar ahora';

  @override
  String get payNowHint => 'El pago abre la página segura de Stripe en el navegador. Vuelve aquí y actualiza cuando hayas pagado.';

  @override
  String get demoPay => 'Pagar (prueba, sin dinero)';

  @override
  String get demoPayHint => 'Los pagos con tarjeta no están activados aquí, así que se usa este pago de prueba.';

  @override
  String get refresh => 'Actualizar';

  @override
  String get shipmentUpdates => 'Actualizaciones del envío';

  @override
  String get myBookings => 'Mis reservas';

  @override
  String get noBookings => 'Las reservas que hagas en esta aplicación aparecen aquí.';

  @override
  String get forgetBooking => 'Quitar de este teléfono';

  @override
  String get openingSoon => 'Próximamente';

  @override
  String get soonTitle => 'Envía un paquete con el transportista que más te convenga';

  @override
  String get soonBody => 'Kinan Ship te permitirá introducir un envío una vez y comparar transportistas por precio y plazo de entrega.';

  @override
  String get staffSignIn => 'Acceso del personal';

  @override
  String get staffOnly => 'Por ahora, Kinan Ship solo está abierto para el personal de Kinan.';

  @override
  String get notAllowed =>
      'Esta cuenta aún no puede abrir Kinan Ship. La vista previa para el personal debe estar activada, para una cuenta de administración, compras, finanzas, soporte o almacén.';

  @override
  String get signIn => 'Iniciar sesión';

  @override
  String get password => 'Contraseña';

  @override
  String get signOut => 'Cerrar sesión';

  @override
  String get account => 'Cuenta';

  @override
  String get settings => 'Ajustes';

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
  String get legal => 'Aviso legal';

  @override
  String get privacy => 'Privacidad';

  @override
  String signedInAs(String email) {
    return 'Sesión iniciada como $email';
  }

  @override
  String get footer => '© 2026 KINAN COMMERCE LTD. Todos los derechos reservados. N.º de empresa 17613327.';

  @override
  String get noConnection => 'Sin conexión. Revisa internet e inténtalo de nuevo.';

  @override
  String get somethingWrong => 'Algo ha salido mal. Inténtalo de nuevo.';

  @override
  String get checkShipment => 'Revisa los datos del envío';

  @override
  String get checkBooking => 'Revisa los datos de la reserva';

  @override
  String get fileNotPdf => 'No se ha podido abrir el archivo.';

  @override
  String upTo(num n) {
    return 'Hasta $n paquetes por envío';
  }

  @override
  String get visitShop => 'Visitar la tienda';

  @override
  String get deleteAccount => 'Eliminar cuenta';

  @override
  String get deleteNote =>
      'Las reservas de Kinan Ship no se cancelan: los paquetes ya reservados se entregarán. Este teléfono las olvida, así que guarda antes los correos de reserva.';

  @override
  String get continueWithApple => 'Continuar con Apple';

  @override
  String get continueWithGoogle => 'Continuar con Google';

  @override
  String get browserWaiting => 'Termina de iniciar sesión en el navegador y vuelve aquí.';

  @override
  String get orEmail => 'O con correo y contraseña';

  @override
  String get stShort => 'Mi almacén';

  @override
  String get stTitle => 'Mis paquetes en los almacenes KINAN';

  @override
  String get stEmpty => 'Todavía no hay paquetes en nuestros almacenes.';

  @override
  String get stSend => 'Enviar';

  @override
  String get stReady => 'Listo para enviar';

  @override
  String get stBooked => 'Reservado con Kinan Ship';

  @override
  String get stService => 'Hay un servicio en curso';

  @override
  String get stMeasure => 'El almacén debe medirlo primero';

  @override
  String get stRepack => 'El almacén lo está reembalando';

  @override
  String get stSupport => 'Escribe a soporte';

  @override
  String get stRepackAll => 'Reembalamos cada paquete en embalaje KINAN antes de que salga.';

  @override
  String get stInspection => 'Inspección con fotos';

  @override
  String get stInspectionText => 'Abrimos un paquete, lo revisamos y te enviamos fotos.';

  @override
  String get stCombine => 'Unir en una caja';

  @override
  String get stCombineText => 'Ponemos 2 o más paquetes en una caja y pagas el envío una vez.';

  @override
  String get stPerParcel => 'por paquete';

  @override
  String get stFree => 'Gratis';

  @override
  String get stContinue => 'Continuar';

  @override
  String get stChooseOne => 'Elige un paquete';

  @override
  String get stChooseMore => 'Elige 2 o más paquetes';

  @override
  String get stNote => 'Nota para el almacén (opcional)';

  @override
  String get stServices => 'Tus servicios';

  @override
  String get stPhoto => 'Foto de la inspección';

  @override
  String get stLooksRight => 'Todo está bien';

  @override
  String get stWrong => 'Hay un problema';

  @override
  String get stWhatWrong => '¿Qué problema hay?';

  @override
  String get stSendTeam => 'Enviar a nuestro equipo';

  @override
  String get stCancelAsked => 'Has pedido cancelar. Nuestro equipo lo cancela y te devuelve el dinero.';

  @override
  String get stCancelService => 'Cancelar este servicio';

  @override
  String get stCancelServiceAsk => '¿Cancelar este servicio?';

  @override
  String get stKeep => 'Mantener';

  @override
  String get stWarehouse => 'Almacén';

  @override
  String get coTitle => 'Reunir mis paquetes en una caja';

  @override
  String get coIntro =>
      'Compra en varias tiendas de China y envía todo a un almacén. Esperamos tus paquetes, los ponemos en una caja y te mostramos la mejor línea.';

  @override
  String get coHere => 'Paquetes aquí:';

  @override
  String get coComing => 'En camino:';

  @override
  String get coComplete => 'Ha llegado todo lo que esperabas.';

  @override
  String get coWaited => 'Ha terminado la espera máxima que elegiste.';

  @override
  String get coStorage => 'Tu almacenamiento gratuito termina o ha terminado.';

  @override
  String get coFull => 'La caja está llena.';

  @override
  String get coFreeUntil => 'Almacenamiento gratuito hasta:';

  @override
  String get coBest => 'Mejor línea ahora:';

  @override
  String get coSave => 'En una caja ahorras unos';

  @override
  String get coLeaves => 'Salida:';

  @override
  String get coEstimate => 'Estimación solo del envío. Ves el precio exacto antes de pagar.';

  @override
  String get coPack => 'Ponerlos en una caja';

  @override
  String get coLine => 'Elegir una línea de envío';

  @override
  String get coStop => 'Dejar de reunir';

  @override
  String get coStopAsk => '¿Dejar de reunir? Tus paquetes se quedan en el almacén.';

  @override
  String get coDeliverTo => 'Entregar en';

  @override
  String get coHowMany => '¿Cuántos paquetes? (opcional)';

  @override
  String get coLongest => 'Espera máxima en días';

  @override
  String get coStart => 'Empezar a reunir';

  @override
  String get storedParcel => 'Un paquete en nuestro almacén';

  @override
  String get storedNote => 'Nuestro almacén pesó y midió este paquete y lo entrega al transportista.';

  @override
  String get storedOther => 'Enviar otro paquete';

  @override
  String get storedSender => 'El remitente es nuestro almacén. Te enviamos la factura y el número de seguimiento por correo.';

  @override
  String get storedHandover => 'Nuestro almacén entrega el paquete al transportista';

  @override
  String get kinanWarehouse => 'Almacén Kinan';

  @override
  String get noWarehouse => 'Ninguno';

  @override
  String get cancelBooking => 'Cancelar esta reserva';

  @override
  String get cancelBookingAsk => '¿Cancelar esta reserva?';

  @override
  String get cancelBookingAsked => 'Has pedido cancelar. Nuestro equipo cancela la reserva y te devuelve el dinero.';
}
