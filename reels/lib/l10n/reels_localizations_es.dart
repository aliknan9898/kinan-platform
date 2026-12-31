// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'reels_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Spanish Castilian (`es`).
class ReelsLocalizationsEs extends ReelsLocalizations {
  ReelsLocalizationsEs([String locale = 'es']) : super(locale);

  @override
  String get appTitle => 'KINAN Reels';

  @override
  String get configError => 'Esta copia de KINAN Reels se creó para otro servidor. Instala la aplicación oficial.';

  @override
  String get loading => 'Cargando reels…';

  @override
  String follow(String shop) {
    return 'Seguir a $shop';
  }

  @override
  String followingShop(String shop) {
    return 'Sigues a $shop';
  }

  @override
  String openShopNamed(String shop) {
    return 'Abrir $shop';
  }

  @override
  String get signInToFollow => 'Inicia sesión para seguir tiendas';

  @override
  String get following => 'Siguiendo';

  @override
  String get unfollowed => 'Has dejado de seguir';

  @override
  String get searchReels => 'Buscar reels';

  @override
  String get searchHint => 'Buscar productos, categorías o tiendas';

  @override
  String get search => 'Buscar';

  @override
  String get categories => 'Categorías';

  @override
  String noMatch(String query) {
    return 'Ningún reel coincide con “$query”';
  }

  @override
  String get tryOtherWords => 'Prueba con otras palabras o borra la búsqueda.';

  @override
  String get clearSearch => 'Borrar búsqueda';

  @override
  String get settings => 'Ajustes de Reels';

  @override
  String get signIn => 'Iniciar sesión';

  @override
  String get createAccount => 'Crear cuenta';

  @override
  String get signOut => 'Cerrar sesión';

  @override
  String get buy => 'Comprar';

  @override
  String get like => 'Me gusta';

  @override
  String get save => 'Guardar';

  @override
  String get share => 'Compartir';

  @override
  String get notInterested => 'No me interesa';

  @override
  String get ddp => 'Entregado con derechos pagados (DDP): aranceles e impuestos incluidos, sin cargos en la entrega.';

  @override
  String get addToCart => 'Añadir al carrito';

  @override
  String get buyNow => 'Comprar ahora';

  @override
  String get quantity => 'Cantidad';

  @override
  String get less => 'Menos';

  @override
  String get moreQty => 'Más';

  @override
  String get soldOut => 'Agotado';

  @override
  String choose(String option) {
    return 'Elegir $option';
  }

  @override
  String get chooseOption => 'Elige una opción';

  @override
  String get addedToCart => 'Añadido a tu carrito';

  @override
  String get viewCart => 'Ver carrito';

  @override
  String get close => 'Cerrar';

  @override
  String get saved => 'Guardado';

  @override
  String get unsaved => 'Quitado de guardados';

  @override
  String get signInToSave => 'Inicia sesión para guardar productos';

  @override
  String get fewer => 'Te mostraremos menos reels como este';

  @override
  String get undo => 'Deshacer';

  @override
  String get whatLike => '¿Qué te gusta?';

  @override
  String get pickThree =>
      'Elige al menos 3 para que tus primeros reels encajen contigo. Puedes cambiarlo cuando quieras en los ajustes de Reels.';

  @override
  String get choicesOnDevice =>
      'Tus elecciones se quedan en este dispositivo hasta que inicies sesión; después se guardan en tu cuenta de Kinan.';

  @override
  String get choicesOnAccount =>
      'Tus elecciones se guardan en tu cuenta de Kinan. Puedes desactivar o restablecer el feed personal en los ajustes de Reels.';

  @override
  String get continueLabel => 'Continuar';

  @override
  String get skip => 'Omitir';

  @override
  String selected(String count) {
    return '$count seleccionados';
  }

  @override
  String reelsCount(String count) {
    return '$count reels';
  }

  @override
  String get personalFeed => 'Feed personal';

  @override
  String get personalHint => 'Los reels siguen lo que ves, te gusta y compras. Desactivado: primero los más recientes y las ofertas.';

  @override
  String get interests => 'Tus intereses';

  @override
  String get editInterests => 'Editar intereses';

  @override
  String get resetFeed => 'Restablecer mi feed';

  @override
  String get resetHint => 'Esto borra lo que Reels ha aprendido sobre ti y tus intereses.';

  @override
  String get feedReset => 'Tu feed se ha restablecido';

  @override
  String signedInAs(String name) {
    return 'Sesión iniciada como $name';
  }

  @override
  String get guest => 'Invitado: tus elecciones se quedan en este dispositivo.';

  @override
  String get oneAccount => 'Una sola cuenta de Kinan abre Kinan Shop, Reels y las demás aplicaciones de Kinan.';

  @override
  String get openShop => 'Abrir la tienda';

  @override
  String get account => 'Cuenta';

  @override
  String get cart => 'Carrito';

  @override
  String cartCount(String count) {
    return 'Carrito ($count)';
  }

  @override
  String get noReels => 'No hay reels ahora mismo';

  @override
  String get newProducts => 'Los productos nuevos aparecen aquí en cuanto se publican en la tienda.';

  @override
  String get loadFailed => 'No se han podido cargar los reels. Revisa tu conexión.';

  @override
  String get tryAgain => 'Reintentar';

  @override
  String get paused => 'Los reels están en pausa';

  @override
  String get cycled => 'Lo has visto todo; aquí están otra vez.';

  @override
  String get pausedNow => 'En pausa';

  @override
  String get cancel => 'Cancelar';

  @override
  String get language => 'Idioma';

  @override
  String get theme => 'Apariencia';

  @override
  String get light => 'Claro';

  @override
  String get dark => 'Oscuro';

  @override
  String get deliverTo => 'Entregar a';

  @override
  String get notChosen => 'Sin elegir';

  @override
  String get legal => 'Aviso legal';

  @override
  String get privacy => 'Privacidad';

  @override
  String get terms => 'Términos';

  @override
  String get deleteAccount => 'Eliminar cuenta';

  @override
  String get signInTitle => 'Inicia sesión en Kinan';

  @override
  String get signInHint => 'La misma cuenta que en Kinan Shop. Puedes ver reels sin cuenta.';

  @override
  String get email => 'Correo electrónico';

  @override
  String get password => 'Contraseña';

  @override
  String get forgotPassword => '¿Has olvidado tu contraseña?';

  @override
  String get continueWithApple => 'Continuar con Apple';

  @override
  String get continueWithGoogle => 'Continuar con Google';

  @override
  String get browserWaiting => 'Termina de iniciar sesión en el navegador y vuelve aquí.';

  @override
  String get acceptTerms => 'Al iniciar sesión aceptas los Términos y la Política de privacidad de Kinan.';

  @override
  String get customerOnly => 'Esta es una cuenta de vendedor o de personal. Inicia sesión con tu cuenta de cliente.';

  @override
  String get footer => '© 2026 KINAN COMMERCE LTD. Todos los derechos reservados. N.º de empresa 17613327.';
}
