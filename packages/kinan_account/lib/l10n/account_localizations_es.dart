// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'account_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Spanish Castilian (`es`).
class AccountLocalizationsEs extends AccountLocalizations {
  AccountLocalizationsEs([String locale = 'es']) : super(locale);

  @override
  String get title => 'Eliminar tu cuenta';

  @override
  String get intro =>
      'Esta es tu cuenta en todas las aplicaciones de Kinan y en kinan.shop. Eliminarla es definitivo y no se puede deshacer.';

  @override
  String get removedHeading => 'Se elimina de inmediato';

  @override
  String get removedProfile =>
      'Tu perfil: nombre, correo electrónico, teléfono y direcciones guardadas';

  @override
  String get removedSignIn =>
      'Tu sesión en cada dispositivo y el vínculo con Apple, Google o Facebook';

  @override
  String get removedCards => 'Tarjetas de pago guardadas';

  @override
  String get removedOther =>
      'Tu carrito, lista de deseos, tiendas seguidas, intereses y “me gusta”, y lo que esta aplicación guarda en este teléfono';

  @override
  String get removedReviews =>
      'Las reseñas y preguntas que escribiste siguen en los productos sin tu nombre';

  @override
  String get keptHeading => 'Se conserva porque lo exige la ley';

  @override
  String get keptBody =>
      'Los datos de pedidos, envíos y pagos, incluidos los de entrega, se conservan el tiempo que exigen las leyes fiscales y contables.';

  @override
  String get checkFailed =>
      'No hemos podido comprobar tu cuenta. Revisa la conexión e inténtalo de nuevo.';

  @override
  String get retry => 'Reintentar';

  @override
  String get blockedOrders =>
      'Tienes un pedido en camino. Podrás eliminar la cuenta cuando se entregue o se cancele.';

  @override
  String get blockedReturns =>
      'Tienes una devolución abierta. Podrás eliminar la cuenta cuando termine.';

  @override
  String refundBalance(String amount) {
    return 'Aún tienes un saldo de reembolso de $amount. Se pierde al eliminar la cuenta.';
  }

  @override
  String get refundForfeit => 'Renuncio a mi saldo de reembolso';

  @override
  String get understand =>
      'Entiendo que mi cuenta se eliminará de forma definitiva';

  @override
  String get password => 'Contraseña';

  @override
  String get passwordHelp =>
      'Escribe tu contraseña para confirmar que eres tú.';

  @override
  String get reauthHelp =>
      'Para confirmar que eres tú, vuelve a iniciar sesión en la misma cuenta.';

  @override
  String get deleteWithPassword => 'Eliminar mi cuenta';

  @override
  String get deleteWithApple => 'Confirmar con Apple y eliminar';

  @override
  String get deleteWithGoogle => 'Confirmar con Google y eliminar';

  @override
  String get googleWaiting =>
      'Termina en el navegador. La cuenta se elimina cuando vuelvas.';

  @override
  String get done => 'Tu cuenta se ha eliminado.';

  @override
  String get sessionEnded =>
      'Se ha cerrado tu sesión. Si tu cuenta aún existe, inicia sesión e inténtalo de nuevo.';

  @override
  String get wrongPassword => 'Esa contraseña no es correcta.';

  @override
  String get confirmAgain =>
      'Confirma de nuevo que eres tú y luego elimina la cuenta.';

  @override
  String get otherAccount =>
      'Ese acceso pertenece a otra cuenta. Usa la cuenta con la que has iniciado sesión.';

  @override
  String get notAllowed =>
      'Esta cuenta no se puede eliminar desde la aplicación. Contacta con soporte.';

  @override
  String get failed =>
      'No hemos podido conectar con Kinan. Puede que tu cuenta no se haya eliminado. Inténtalo de nuevo.';

  @override
  String get continueWithFacebook => 'Continuar con Facebook';

  @override
  String get continueWithWhatsApp => 'Continuar con WhatsApp';

  @override
  String get whatsAppTitle => 'Iniciar sesión con WhatsApp';

  @override
  String get mobileNumber => 'Número de móvil';

  @override
  String get whatsAppHelp =>
      'Con el prefijo del país. Te enviamos un código de 6 dígitos por WhatsApp.';

  @override
  String get sendCode => 'Enviar código';

  @override
  String codeSentTo(String phone) {
    return 'Hemos enviado un código a $phone';
  }

  @override
  String get sixDigitCode => 'Código de 6 dígitos';

  @override
  String get nameForNew => 'Tu nombre (clientes nuevos)';

  @override
  String get signInWithCode => 'Iniciar sesión';

  @override
  String get confirmCode => 'Confirmar';

  @override
  String get newCode => 'Enviar un código nuevo';

  @override
  String get browserWaiting =>
      'Termina de iniciar sesión en el navegador y vuelve aquí.';

  @override
  String get report => 'Denunciar';

  @override
  String get reportTitle => 'Denunciar esto';

  @override
  String get reportHint =>
      'Cuéntanos qué ocurre. Nuestro equipo revisa cada denuncia. Tu nombre no se muestra a nadie.';

  @override
  String get reportOffensive => 'Ofensivo o de odio';

  @override
  String get reportSexual => 'Contenido sexual';

  @override
  String get reportIllegal => 'Ilegal o peligroso';

  @override
  String get reportMisleading => 'Falso o engañoso';

  @override
  String get reportSpam => 'Spam';

  @override
  String get reportOther => 'Otra cosa';

  @override
  String get reportNote => 'Añadir detalles (opcional)';

  @override
  String get reportSend => 'Enviar denuncia';

  @override
  String get reportSent => 'Gracias. Nuestro equipo lo revisará.';

  @override
  String get reportFailed =>
      'No se ha podido enviar la denuncia. Inténtalo de nuevo o escríbenos desde kinan.shop/contact.';
}
