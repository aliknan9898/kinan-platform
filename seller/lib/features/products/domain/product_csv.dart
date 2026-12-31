// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// The website's template (`#csvtpl`), with the mark that makes Excel read it as UTF-8.
const productCsvTemplate =
    '\ufefftitle,price,stock,option,cost_cny,category,weight_kg,source_link,image_urls,description\n'
    'Waterproof jacket,39,20,Black / L,129,men,0.9,https://item.taobao.com/item.htm?id=123,https://img.alicdn.com/example1.jpg,Warm fleece lining\n'
    'Waterproof jacket,39,15,Black / XL,129,men,0.9,,,\n';

/// The server's limit for one upload.
const maxCsvRows = 200;

/// Website `parseCsv()`: comma or semicolon (Excel in many countries), quoted cells, one map per row keyed by the
/// column names of the first line. Empty when there is no `title` column: the first line is not the column names.
List<Map<String, String>> parseProductCsv(String text) {
  final source = text.startsWith('\ufeff') ? text.substring(1) : text;
  final first = source.split('\n').first;
  final separator = ';'.allMatches(first).length > ','.allMatches(first).length ? ';' : ',';
  final rows = <List<String>>[];
  var row = <String>[];
  final cell = StringBuffer();
  var quoted = false;
  void endCell() {
    row.add(cell.toString());
    cell.clear();
  }

  for (var i = 0; i < source.length; i++) {
    final c = source[i];
    final next = i + 1 < source.length ? source[i + 1] : '';
    if (quoted) {
      if (c != '"') {
        cell.write(c);
      } else if (next == '"') {
        cell.write('"');
        i++;
      } else {
        quoted = false;
      }
    } else if (c == '"') {
      quoted = true;
    } else if (c == separator) {
      endCell();
    } else if (c == '\n' || c == '\r') {
      if (c == '\r' && next == '\n') i++;
      endCell();
      rows.add(row);
      row = [];
    } else {
      cell.write(c);
    }
  }
  if (cell.isNotEmpty || row.isNotEmpty) {
    endCell();
    rows.add(row);
  }
  if (rows.isEmpty) return const [];
  final head = [for (final h in rows.first) h.trim().toLowerCase().replaceAll(RegExp(r'\s+'), '_')];
  if (!head.contains('title')) return const [];
  return [
    for (final r in rows.skip(1))
      if (r.any((c) => c.trim().isNotEmpty)) {for (final (i, h) in head.indexed) h: i < r.length ? r[i].trim() : ''},
  ];
}
