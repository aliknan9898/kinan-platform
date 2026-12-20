import 'dart:async';

import 'package:kinan_core/core/config/app_config.dart';
import 'package:kinan_core/core/error/api_exception.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import 'admin_repository.dart';
import 'google_sign_in_links.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(Console(AdminRepository.live(AppConfig.fromEnvironment())));
}

String tr(BuildContext context, String en, String ar) => Localizations.localeOf(context).languageCode == 'ar' ? ar : en;

class Console extends StatefulWidget {
  const Console(this.repo, {super.key});
  final AdminRepository repo;
  @override
  State<Console> createState() => _ConsoleState();
}

class _ConsoleState extends State<Console> {
  Locale? locale;
  ThemeMode mode = ThemeMode.system;
  @override
  Widget build(BuildContext context) {
    final rtl = (locale ?? WidgetsBinding.instance.platformDispatcher.locale).languageCode == 'ar';
    return MaterialApp(
      title: 'KINAN Admin',
      debugShowCheckedModeBanner: false,
      supportedLocales: const [Locale('en'), Locale('ar')],
      locale: locale,
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      theme: AppTheme.build(KinanColors.light.copyWith(jade: const Color(0xff172923)), rtl: rtl),
      darkTheme: AppTheme.build(KinanColors.darkPalette.copyWith(jade: const Color(0xff2b453c)), rtl: rtl),
      themeMode: mode,
      home: Home(
        widget.repo,
        () => setState(() => locale = Locale(rtl ? 'en' : 'ar')),
        () => setState(() => mode = mode == ThemeMode.dark ? ThemeMode.light : ThemeMode.dark),
      ),
    );
  }
}

class Home extends StatefulWidget {
  const Home(this.repo, this.language, this.theme, {super.key});
  final AdminRepository repo;
  final VoidCallback language, theme;
  @override
  State<Home> createState() => _HomeState();
}

class _HomeState extends State<Home> {
  final email = TextEditingController(), password = TextEditingController();
  final pkce = PkceStore();
  final links = ChannelSignInLinks();
  StreamSubscription<Uri>? listener;
  bool busy = true, failed = false, denied = false;
  RecordData? user;
  AdminRepository get repo => widget.repo;
  @override
  void initState() {
    super.initState();
    listener = links.links.listen(handle);
    unawaited(start());
  }

  Uri? lastCallback;
  Future<void> start() async {
    final initial = await links.initialLink();
    if (initial?.scheme == 'kinanadmin' && initial?.host == 'signin') {
      await handle(initial!);
    } else if (lastCallback == null) {
      await run();
    }
  }

  Future<void> handle(Uri link) async {
    if (link.scheme != 'kinanadmin' || link.host != 'signin' || link == lastCallback) return;
    lastCallback = link;
    await run(() async {
      final verifier = await pkce.take();
      final code = link.queryParameters['code'];
      if (code == null || verifier == null) throw const FormatException();
      await repo.login('auth/google/handoff', {'code': code, 'verifier': verifier});
    });
  }

  Future<void> run([Future<void> Function()? operation]) async {
    if (!mounted) return;
    setState(() {
      busy = true;
      failed = false;
      denied = false;
      user = null;
    });
    try {
      await operation?.call();
      user = await repo.restore();
    } catch (e) {
      denied = e is FormatException || e is ApiException && e.statusCode == 403;
      if (e is ApiException && e.statusCode == 401) await repo.tokens.clear();
      failed = true;
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  void dispose() {
    listener?.cancel();
    email.dispose();
    password.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    String t(String en, String ar) => tr(context, en, ar);
    final account = user;
    return Scaffold(
      appBar: AppBar(
        leading: Padding(padding: const EdgeInsets.all(8), child: Image.asset('assets/images/logo-admin.png')),
        title: const Text('KINAN Admin'),
        actions: [
          if (account != null)
            IconButton(
              tooltip: t('Sign out', 'تسجيل الخروج'),
              onPressed: () => run(() async {
                await pkce.clear();
                await repo.logout();
              }),
              icon: const Icon(Icons.logout),
            ),
        ],
      ),
      body: SafeArea(
        child: busy
            ? const Center(child: CircularProgressIndicator())
            : ListView(
                padding: const EdgeInsets.all(18),
                children: [
                  if (failed)
                    ListTile(
                      leading: const Icon(Icons.error_outline),
                      title: Text(
                        denied
                            ? t('No access', 'لا تملك صلاحية الدخول')
                            : t('Check your connection or credentials', 'تحقق من الاتصال أو بيانات الدخول'),
                      ),
                      trailing: IconButton(onPressed: () => run(), icon: const Icon(Icons.refresh)),
                    ),
                  if (account == null) ...[
                    const SizedBox(height: 42),
                    Text(t('Staff sign in', 'تسجيل دخول الموظفين'), style: Theme.of(context).textTheme.headlineMedium),
                    const SizedBox(height: 24),
                    TextField(
                      controller: email,
                      keyboardType: TextInputType.emailAddress,
                      textDirection: TextDirection.ltr,
                      decoration: InputDecoration(labelText: t('Email', 'البريد الإلكتروني')),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: password,
                      obscureText: true,
                      decoration: InputDecoration(labelText: t('Password', 'كلمة المرور')),
                    ),
                    const SizedBox(height: 20),
                    FilledButton(
                      onPressed: () {
                        final secret = password.text;
                        password.clear();
                        run(() => repo.login('auth/login', {'email': email.text.trim(), 'password': secret}));
                      },
                      child: Text(t('Sign in', 'تسجيل الدخول')),
                    ),
                    const SizedBox(height: 12),
                    OutlinedButton(
                      onPressed: () async {
                        try {
                          if (!await launchUrl(repo.authorize(await pkce.start()), mode: LaunchMode.externalApplication)) {
                            throw const FormatException();
                          }
                        } catch (_) {
                          if (mounted) setState(() => failed = true);
                        }
                      },
                      child: Text(t('Continue with Google', 'المتابعة باستخدام Google')),
                    ),
                  ] else ...[
                    Card(
                      color: const Color(0xff172923),
                      child: Padding(
                        padding: const EdgeInsets.all(22),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              account['owner'] == true ? t('Owner', 'المالك') : t('Staff', 'موظف'),
                              style: const TextStyle(color: Color(0xffffbd00)),
                            ),
                            Text(
                              '${account['name'] ?? account['email']}',
                              style: const TextStyle(fontSize: 24, color: Colors.white, fontWeight: FontWeight.bold),
                            ),
                          ],
                        ),
                      ),
                    ),
                    ...tiles(context, account),
                  ],
                  ExpansionTile(
                    title: Text(t('Settings', 'الإعدادات')),
                    children: [
                      ListTile(title: Text(t('Language', 'اللغة')), onTap: widget.language, trailing: const Icon(Icons.language)),
                      ListTile(title: Text(t('Appearance', 'المظهر')), onTap: widget.theme, trailing: const Icon(Icons.brightness_6)),
                    ],
                  ),
                ],
              ),
      ),
    );
  }

  Iterable<Widget> tiles(BuildContext context, RecordData account) sync* {
    final sections = account['sections'] as List<RecordData>;
    const endpoints = {
      1: 'overview',
      2: 'notifications',
      3: 'tasks',
      4: 'exceptions',
      5: 'orders',
      8: 'returns',
      9: 'requests',
      10: 'reviews',
      11: 'listings',
      12: 'sellers',
      13: 'users',
      14: 'wallets',
      15: 'payouts',
      16: 'reports',
      17: 'coupons',
      18: "deals",
      19: 'delivery-audit',
      20: 'activity',
    };
    for (final section in sections) {
      final path = endpoints[section['index']];
      if (path == null || section['level'] == 'none') continue;
      final label = section[tr(context, 'en', 'ar')] as String;
      yield ListTile(
        title: Text(label),
        leading: Icon(section['money'] == true ? Icons.account_balance_outlined : Icons.view_list_outlined),
        trailing: const Icon(Icons.chevron_right),
        onTap: () => open(path, label, section['level'] == 'manage', sections),
      );
    }
    if (account['owner'] == true) {
      final title = tr(context, 'Staff & access', 'الموظفون والصلاحيات');
      yield ListTile(
        title: Text(title),
        leading: const Icon(Icons.admin_panel_settings_outlined),
        onTap: () => open('team', title, true, sections),
      );
    }
  }

  void open(String path, String title, bool manage, List<RecordData> sections) {
    Navigator.push(context, MaterialPageRoute<void>(builder: (_) => Workspace(repo, path, title, manage, sections)));
  }
}

class Workspace extends StatefulWidget {
  const Workspace(this.repo, this.path, this.title, this.manage, this.sections, {super.key});
  final AdminRepository repo;
  final String path, title;
  final bool manage;
  final List<RecordData> sections;
  @override
  State<Workspace> createState() => _WorkspaceState();
}

class _WorkspaceState extends State<Workspace> {
  late Future<dynamic> result;
  bool saving = false;
  String t(String en, String ar) => tr(context, en, ar);
  @override
  void initState() {
    super.initState();
    result = widget.repo.load(widget.path);
  }

  void refresh() => setState(() => result = widget.repo.load(widget.path));
  Future<void> change(Future<void> Function() operation) async {
    if (saving) return;
    setState(() => saving = true);
    try {
      await operation();
      if (mounted) refresh();
    } catch (_) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(t('Could not save', 'تعذّر الحفظ'))));
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  Future<void> confirm(String id, String action, String label, {bool input = false}) async {
    var text = '';
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(label),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(id),
            if (input)
              TextField(
                maxLength: 1000,
                decoration: InputDecoration(labelText: t('Message', 'الرسالة')),
                onChanged: (v) => text = v.trim(),
              ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: Text(t('Cancel', 'إلغاء'))),
          FilledButton(
            onPressed: () {
              if (!input || text.isNotEmpty) Navigator.pop(ctx, true);
            },
            child: Text(t('Confirm', 'تأكيد')),
          ),
        ],
      ),
    );
    if (confirmed == true && mounted) await change(() => widget.repo.decide(widget.path, id, action, text));
  }

  Widget actionButton(String id, String key, String label, {bool input = false}) => TextButton(
    onPressed: saving ? null : () => confirm(id, key, label, input: input),
    child: Text(label),
  );

  Future<void> inspect(String route, String title) async {
    await Navigator.push(context, MaterialPageRoute<void>(builder: (_) => Workspace(widget.repo, route, title, false, widget.sections)));
  }

  Future<void> edit(RecordData employee) async {
    final levels = {...?(employee['access'] as RecordData?)};
    final accepted = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, update) => FractionallySizedBox(
          heightFactor: .9,
          child: Column(
            children: [
              ListTile(
                title: Text('${employee['name']}'),
                trailing: FilledButton(onPressed: () => Navigator.pop(ctx, true), child: Text(t('Save', 'حفظ'))),
              ),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    for (final s in widget.sections) ...[
                      Wrap(
                        spacing: 8,
                        children: [
                          Text(s[t('en', 'ar')] as String),
                          if (s['money'] == true)
                            const Chip(
                              backgroundColor: Color(0xffffbd00),
                              label: Text('Money', style: TextStyle(color: Color(0xff172923))),
                            ),
                        ],
                      ),
                      Wrap(
                        spacing: 6,
                        children: [
                          for (final option in {
                            'none': t('No access', 'لا وصول'),
                            'view': t('View', 'عرض'),
                            'manage': t('Manage', 'إدارة'),
                          }.entries)
                            ChoiceChip(
                              label: Text(option.value),
                              selected: (levels[s['key']] ?? 'none') == option.key,
                              selectedColor: option.key == 'none'
                                  ? (Theme.of(ctx).brightness == Brightness.dark ? const Color(0xff2a3833) : const Color(0xffe4e9e6))
                                  : null,
                              onSelected: (_) => update(() => levels[s['key'] as String] = option.key),
                            ),
                        ],
                      ),
                      const Divider(),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
    if (accepted == true && mounted) await change(() => widget.repo.save(employee, levels));
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(widget.title),
      actions: [IconButton(onPressed: refresh, icon: const Icon(Icons.refresh))],
    ),
    body: SafeArea(
      child: FutureBuilder<dynamic>(
        future: result,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) return const Center(child: CircularProgressIndicator());
          if (snapshot.hasError) {
            final error = snapshot.error;
            return Center(
              child: TextButton.icon(
                onPressed: refresh,
                icon: const Icon(Icons.refresh),
                label: Text(
                  error is ApiException && error.statusCode == 403
                      ? t('No access', 'لا تملك صلاحية الدخول')
                      : t('Connection failed. Retry', 'تعذّر الاتصال. إعادة المحاولة'),
                ),
              ),
            );
          }
          final data = snapshot.data;
          if (['overview', 'reports'].contains(widget.path) && data is RecordData) {
            final reports = widget.path == 'reports';
            final k = data[reports ? 'totals' : 'kpis'] as RecordData;
            final revenue = k[reports ? 'revenue' : 'revenue_30d'];
            final rate = data['rate'];
            final days = records(data['daily']);
            final peak = days.fold<num>(1, (peak, d) => d['revenue'] is num && (d['revenue'] as num) > peak ? d['revenue'] as num : peak);
            return ListView(
              padding: const EdgeInsets.all(16),
              children: [
                if (revenue is num && rate is num)
                  Card(
                    color: const Color(0xff172923),
                    child: Padding(
                      padding: const EdgeInsets.all(20),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(t('Revenue', 'الإيرادات'), style: const TextStyle(color: Colors.white)),
                          Text(
                            '${rate == 1 ? '' : '≈ '}${(revenue * rate).toStringAsFixed(2)} ${data['displayCode']}',
                            textDirection: TextDirection.ltr,
                            style: const TextStyle(fontSize: 26, fontWeight: FontWeight.bold, color: Color(0xffffbd00)),
                          ),
                          if (days.isNotEmpty)
                            SizedBox(
                              height: 100,
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.end,
                                children: [
                                  for (final d in days)
                                    Expanded(
                                      child: Tooltip(
                                        message:
                                            "${d['date']} · ${((d['revenue'] as num) * rate).toStringAsFixed(2)} ${data['displayCode']}",
                                        child: Container(
                                          margin: const EdgeInsets.all(2),
                                          color: const Color(0xff4ed6a3),
                                          height: 2 + 90 * ((d['revenue'] as num) / peak).clamp(0, 1).toDouble(),
                                        ),
                                      ),
                                    ),
                                ],
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
                for (final entry
                    in (reports
                            ? {'orders': t('Orders', 'الطلبات'), 'test_orders': t('Test orders', 'طلبات الاختبار')}
                            : {
                                'orders_30d': t('Orders · 30 days', 'الطلبات · 30 يومًا'),
                                'active_sellers': t('Active sellers', 'البائعون النشطون'),
                                'listings_pending': t('Pending review', 'قيد المراجعة'),
                                'listings': t('Live products', 'المنتجات المنشورة'),
                              })
                        .entries)
                  Card(
                    child: ListTile(
                      title: Text(entry.value),
                      trailing: Text('${k[entry.key] ?? data[entry.key] ?? 0}', style: Theme.of(context).textTheme.headlineSmall),
                    ),
                  ),
              ],
            );
          }
          final rows = records(data);
          if (rows.isEmpty) return Center(child: Text(t('No records', 'لا توجد سجلات')));
          return ListView.builder(
            padding: const EdgeInsets.all(14),
            itemCount: rows.length,
            itemBuilder: (context, index) {
              final row = rows[index];
              final id = row['id'];
              return Card(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    ListTile(
                      title: Text(
                        '${row['title'] ?? row['name'] ?? row['shop_name'] ?? row['code'] ?? row['email'] ?? id ?? widget.title}',
                      ),
                      subtitle: Text(
                        [
                          row['status_label'] ?? row['status'],
                          row['priority'],
                          row['message'],
                          row['notes'],
                          row['action'],
                          row['event'],
                          row['description'],
                          row['reason'],
                          row['reply'],
                          row['destination'],
                          if (widget.path == 'team') row['online'] == true ? t('Online', 'متصل') : t('Offline', 'غير متصل'),
                          if (row['currency'] is String &&
                              ['GBP', 'EUR', 'LYD'].contains(row['currency'].toString().toUpperCase()) &&
                              (row['balance'] ?? row['total'] ?? row['amount']) is num)
                            "${row['balance'] ?? row['total'] ?? row['amount']} ${row['currency']}",
                        ].whereType<String>().join(' · '),
                      ),
                    ),
                    if (id is String && widget.path == 'orders')
                      TextButton(
                        onPressed: () => inspect('orders/${Uri.encodeComponent(id)}', id),
                        child: Text(t('Order timeline', 'سجل الطلب')),
                      ),
                    if (id is String && widget.path == 'team')
                      TextButton(
                        onPressed: () => inspect('team/${Uri.encodeComponent(id)}/activity', t('Activity', 'النشاط')),
                        child: Text(t('Activity', 'النشاط')),
                      ),
                    if (widget.path == 'listings' && row['skus'] is List<dynamic>)
                      for (final sku in records(row['skus']))
                        ListTile(
                          title: Text('${sku['props'] ?? ''}'),
                          subtitle: Text("${t('Margin', 'الهامش')} · ${sku['margin_pct'] ?? '—'}%"),
                        ),
                    if (widget.manage && id is String)
                      Wrap(
                        children: [
                          if (widget.path == 'orders') ...[
                            actionButton(id, 'sync', t('Sync', 'مزامنة')),
                            actionButton(id, 'messages', t('Message', 'رسالة'), input: true),
                            actionButton(id, 'qc-resolved', t('Resolve inspection', 'إنهاء الفحص')),
                          ],
                          if (widget.path == 'requests') actionButton(id, 'reply', t('Reply', 'رد'), input: true),
                          if ((widget.path == 'returns' && row['status'] == 'requested') ||
                              (widget.path == 'listings' && row['status'] == 'pending')) ...[
                            actionButton(id, 'approve', t('Approve', 'موافقة')),
                            actionButton(id, 'reject', t('Reject', 'رفض'), input: true),
                          ],
                        ],
                      ),
                    if (widget.path == 'team' && row['role'] == 'operator')
                      TextButton(onPressed: saving ? null : () => edit(row), child: Text(t('Manage access', 'إدارة الصلاحيات'))),
                    if (widget.manage && widget.path == 'tasks' && row['status'] != 'completed')
                      TextButton(
                        onPressed: saving ? null : () => change(() => widget.repo.advance(row)),
                        child: Text(row['status'] == 'in_progress' ? t('Done', 'تم') : t('Start', 'بدء')),
                      ),
                    if (widget.manage && widget.path == 'notifications' && id is String)
                      TextButton(
                        onPressed: saving ? null : () => change(() => widget.repo.readAlert(id)),
                        child: Text(t('Mark read', 'تحديد كمقروء')),
                      ),
                  ],
                ),
              );
            },
          );
        },
      ),
    ),
  );
}

List<RecordData> records(dynamic response) {
  if (response is List<dynamic>) return response.whereType<RecordData>().toList();
  if (response is RecordData) {
    for (final key in [
      'timeline',
      'items',
      'rows',
      'listings',
      'orders',
      'requests',
      'reviews',
      'campaigns',
      'events',
      'payouts',
      'entries',
      'results',
    ]) {
      if (response[key] is List<dynamic>) return records(response[key]);
    }
  }
  return [];
}
