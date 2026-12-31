// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
// dart format off

import 'package:kinan_core/core/error/api_exception.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:kinan_core/l10n/european_text.dart';
import 'package:material_ui/material_ui.dart';

/// Order of the translations below. The server writes its product import messages in English.
const _order = ['ar', 'fr', 'de', 'it', 'es'];

const _messages = <String, List<String>>{
  "This Taobao merchant does not allow distribution sales.": ["هذا التاجر في Taobao لا يسمح بالبيع عبر الموزعين.", "Ce marchand Taobao n’autorise pas la vente par des distributeurs.", "Dieser Taobao-Händler erlaubt keinen Vertrieb durch andere Verkäufer.", "Questo venditore Taobao non consente la vendita tramite distributori.", "Este vendedor de Taobao no permite la venta mediante distribuidores."],
  "The product was deleted or delisted.": ["حُذف المنتج أو أُوقف عرضه.", "Le produit a été supprimé ou retiré.", "Das Produkt wurde gelöscht oder entfernt.", "Il prodotto è stato eliminato o ritirato.", "El producto se eliminó o se retiró."],
  "Could not resolve the short link. Use the full product link.": ["تعذّر فتح الرابط المختصر. استخدم رابط المنتج الكامل.", "Impossible d’ouvrir le lien court. Utilisez le lien complet du produit.", "Der Kurzlink konnte nicht geöffnet werden. Verwende den vollständigen Produktlink.", "Impossibile aprire il link breve. Usa il link completo del prodotto.", "No se pudo abrir el enlace corto. Usa el enlace completo del producto."],
  "No product ID found in the link.": ["لا يوجد رقم منتج في الرابط.", "Aucun numéro de produit dans le lien.", "Im Link wurde keine Produktnummer gefunden.", "Nessun numero di prodotto nel link.", "No hay ningún número de producto en el enlace."],
  "Goofish items are not supported.": ["منتجات Goofish غير مدعومة.", "Les articles Goofish ne sont pas pris en charge.", "Goofish-Artikel werden nicht unterstützt.", "Gli articoli Goofish non sono supportati.", "Los artículos de Goofish no son compatibles."],
  "Taote items are not supported.": ["منتجات Taote غير مدعومة.", "Les articles Taote ne sont pas pris en charge.", "Taote-Artikel werden nicht unterstützt.", "Gli articoli Taote non sono supportati.", "Los artículos de Taote no son compatibles."],
  "The product is not part of the Distribution Platform catalog.": ["هذا المنتج ليس ضمن كتالوج منصة التوزيع.", "Ce produit ne fait pas partie du catalogue de la plateforme de distribution.", "Das Produkt gehört nicht zum Katalog der Vertriebsplattform.", "Il prodotto non fa parte del catalogo della piattaforma di distribuzione.", "El producto no está en el catálogo de la plataforma de distribución."],
  "CJdropshipping is not connected": ["CJdropshipping غير متصل", "CJdropshipping n’est pas connecté", "CJdropshipping ist nicht verbunden", "CJdropshipping non è collegato", "CJdropshipping no está conectado"],
  "Product not found on CJdropshipping": ["المنتج غير موجود في CJdropshipping", "Produit introuvable sur CJdropshipping", "Produkt auf CJdropshipping nicht gefunden", "Prodotto non trovato su CJdropshipping", "Producto no encontrado en CJdropshipping"],
  "This CJ product has no options with a price": ["لا توجد خيارات بسعر لهذا المنتج من CJ", "Ce produit CJ n’a aucune option avec un prix", "Dieses CJ-Produkt hat keine Option mit Preis", "Questo prodotto CJ non ha opzioni con un prezzo", "Este producto de CJ no tiene opciones con precio"],
  "This Banggood product has no options with a price": ["لا توجد خيارات بسعر لهذا المنتج من Banggood", "Ce produit Banggood n’a aucune option avec un prix", "Dieses Banggood-Produkt hat keine Option mit Preis", "Questo prodotto Banggood non ha opzioni con un prezzo", "Este producto de Banggood no tiene opciones con precio"],
  "This Banggood product has no warehouse with a price": ["لا يوجد مستودع بسعر لهذا المنتج من Banggood", "Ce produit Banggood n’a aucun entrepôt avec un prix", "Dieses Banggood-Produkt hat kein Lager mit Preis", "Questo prodotto Banggood non ha magazzini con un prezzo", "Este producto de Banggood no tiene almacén con precio"],
  "This AliExpress product has no buyable options right now": ["لا توجد خيارات قابلة للشراء لهذا المنتج من AliExpress الآن", "Ce produit AliExpress n’a aucune option disponible en ce moment", "Dieses AliExpress-Produkt hat gerade keine kaufbare Option", "Questo prodotto AliExpress non ha opzioni acquistabili al momento", "Este producto de AliExpress no tiene opciones a la venta ahora"],
  "AliExpress import is not switched on yet — add the product manually": ["الاستيراد من AliExpress غير مفعّل بعد، أضف المنتج يدويًا", "L’import AliExpress n’est pas encore activé : ajoutez le produit manuellement", "Der AliExpress-Import ist noch nicht aktiv — füge das Produkt manuell hinzu", "L’importazione da AliExpress non è ancora attiva: aggiungi il prodotto manualmente", "La importación de AliExpress aún no está activada: añade el producto a mano"],
  "Paste an AliExpress product link (from the app’s Share button or the …/item/1005….html address)": ["الصق رابط منتج من AliExpress (من زر المشاركة في التطبيق أو العنوان …/item/1005….html)", "Collez un lien de produit AliExpress (bouton Partager de l’application ou adresse …/item/1005….html)", "Füge einen AliExpress-Produktlink ein (über „Teilen“ in der App oder die Adresse …/item/1005….html)", "Incolla un link prodotto AliExpress (dal pulsante Condividi dell’app o l’indirizzo …/item/1005….html)", "Pega un enlace de producto de AliExpress (del botón Compartir de la aplicación o la dirección …/item/1005….html)"],
  "Paste a CJdropshipping product link, product ID or SKU": ["الصق رابط منتج من CJdropshipping أو رقمه أو رمز SKU", "Collez un lien, un numéro de produit ou un SKU CJdropshipping", "Füge einen CJdropshipping-Produktlink, eine Produktnummer oder SKU ein", "Incolla un link, un numero di prodotto o uno SKU di CJdropshipping", "Pega un enlace, un número de producto o un SKU de CJdropshipping"],
  "Paste a Banggood product link or product ID": ["الصق رابط منتج من Banggood أو رقمه", "Collez un lien ou un numéro de produit Banggood", "Füge einen Banggood-Produktlink oder eine Produktnummer ein", "Incolla un link o un numero di prodotto Banggood", "Pega un enlace o un número de producto de Banggood"],
  "This site did not provide readable product data. You can enter the details manually.": ["لم يوفّر الموقع بيانات منتج قابلة للقراءة. يمكنك إدخال التفاصيل يدويًا.", "Ce site n’a pas fourni de données lisibles. Vous pouvez saisir les détails à la main.", "Diese Seite hat keine lesbaren Produktdaten geliefert. Du kannst die Angaben von Hand eingeben.", "Questo sito non ha fornito dati leggibili. Puoi inserire i dettagli a mano.", "Este sitio no ofreció datos legibles del producto. Puedes escribir los detalles a mano."],
  "Product previews are busy. Try again shortly.": ["جلب بيانات المنتجات مشغول الآن. حاول مجددًا بعد قليل.", "Trop de demandes en ce moment. Réessayez dans un instant.", "Gerade sind zu viele Abfragen aktiv. Versuche es gleich noch einmal.", "Troppe richieste al momento. Riprova tra poco.", "Hay demasiadas consultas ahora. Inténtalo de nuevo en un momento."],
  "Enter a public HTTPS product link.": ["أدخل رابط منتج عامًا يبدأ بـ HTTPS.", "Saisissez un lien de produit public en HTTPS.", "Gib einen öffentlichen HTTPS-Produktlink ein.", "Inserisci un link prodotto pubblico HTTPS.", "Escribe un enlace de producto público con HTTPS."],
  "Choose a category": ["اختر القسم", "Choisissez une catégorie", "Wähle eine Kategorie", "Scegli una categoria", "Elige una categoría"],
  "Add products from the Kinan catalogue": ["أضف المنتجات من كتالوج Kinan", "Ajoutez des produits du catalogue Kinan", "Füge Produkte aus dem Kinan-Katalog hinzu", "Aggiungi prodotti dal catalogo Kinan", "Añade productos del catálogo de Kinan"],
  "Enter a product title": ["أدخل عنوان المنتج", "Saisissez un titre de produit", "Gib einen Produkttitel ein", "Inserisci un titolo del prodotto", "Escribe un título del producto"],
  "Add at least one photo": ["أضف صورة واحدة على الأقل", "Ajoutez au moins une photo", "Füge mindestens ein Foto hinzu", "Aggiungi almeno una foto", "Añade al menos una foto"],
  "Add at least one option with a price": ["أضف خيارًا واحدًا على الأقل بسعر", "Ajoutez au moins une option avec un prix", "Füge mindestens eine Option mit Preis hinzu", "Aggiungi almeno un’opzione con un prezzo", "Añade al menos una opción con precio"],
  "Give every option a name (e.g. size or colour)": ["اكتب اسمًا لكل خيار (مثل المقاس أو اللون)", "Donnez un nom à chaque option (taille ou couleur, par exemple)", "Gib jeder Option einen Namen (z. B. Größe oder Farbe)", "Dai un nome a ogni opzione (es. taglia o colore)", "Pon un nombre a cada opción (p. ej. talla o color)"],
  "Invalid weight": ["الوزن غير صالح", "Poids non valide", "Ungültiges Gewicht", "Peso non valido", "Peso no válido"],
  "Up to 6 photos": ["حتى 6 صور", "6 photos au maximum", "Höchstens 6 Fotos", "Massimo 6 foto", "Hasta 6 fotos"],
};

/// Messages with a name or an amount in them: `{1}` and `{2}` are the groups of the pattern.
final _patterns = <(RegExp, List<String>)>[
  (RegExp(r'^Banggood sets a minimum selling price of (\$[\d.]+) for (.+) \(brand rule\)'), ["تحدد Banggood أقل سعر بيع {1} لـ {2} (شرط العلامة التجارية). ارفع سعرك.", "Banggood fixe un prix de vente minimum de {1} pour {2} (règle de la marque). Augmentez votre prix.", "Banggood verlangt für {2} mindestens {1} Verkaufspreis (Vorgabe der Marke). Erhöhe deinen Preis.", "Banggood fissa un prezzo minimo di vendita di {1} per {2} (regola del marchio). Aumenta il prezzo.", "Banggood fija un precio mínimo de venta de {1} para {2} (norma de la marca). Sube tu precio."]),
  (RegExp(r'^(?:Enter a price for|Invalid price for(?: variant)?) (.+)$'), ["أدخل سعرًا صحيحًا لـ {1}", "Saisissez un prix valide pour {1}", "Gib einen gültigen Preis für {1} ein", "Inserisci un prezzo valido per {1}", "Escribe un precio válido para {1}"]),
];

String? _translated(String text, String language) {
  final i = _order.indexOf(language);
  if (i < 0) return null;
  final t = text.trim();
  final exact = _messages[t]?[i];
  if (exact != null) return exact;
  for (final (pattern, words) in _patterns) {
    final m = pattern.firstMatch(t);
    if (m != null) return words[i].replaceAllMapped(RegExp(r'\{(\d)\}'), (g) => m.group(int.parse(g.group(1)!)) ?? '');
  }
  return null;
}

/// [text] from the server in the app's language, or as it came when it is not known.
String serverText(String text, String language) => _translated(text, language) ?? europeanText(text, language) ?? text;

/// `errorText` with the product import messages translated.
String sellerErrorText(BuildContext context, Object error) {
  final message = error is ApiException && error.statusCode != null ? error.message : null;
  return (message == null ? null : _translated(message, Localizations.localeOf(context).languageCode)) ??
      errorText(AppLocalizations.of(context), error);
}
