// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/preferences/app_preferences.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/kinan_icons.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';

/// Shop A1: first-launch onboarding, at most three slides (duties included / one cart across sellers / four-stage
/// tracking). Shown once over the shop; "Skip" and "Start shopping" both finish it. Guest browsing stays the default:
/// nothing here asks for sign-in.
class OnboardingScreen extends ConsumerStatefulWidget {
  const OnboardingScreen({super.key});

  @override
  ConsumerState<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends ConsumerState<OnboardingScreen> {
  final _pages = PageController();
  int _index = 0;

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  void _finish() => ref.read(onboardingDoneProvider.notifier).finish();

  void _next(int count) {
    if (_index >= count - 1) return _finish();
    _pages.nextPage(duration: const Duration(milliseconds: 240), curve: Curves.easeOutCubic);
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final slides = [
      (icon: KinanIcon.check, title: t.onboardingDdpTitle, body: t.onboardingDdpBody, ddp: true),
      (icon: KinanIcon.cart, title: t.onboardingCartTitle, body: t.onboardingCartBody, ddp: false),
      (icon: KinanIcon.truck, title: t.onboardingTrackTitle, body: t.onboardingTrackBody, ddp: false),
    ];
    final last = _index == slides.length - 1;
    final type = KinanType.of(context);
    return Material(
      key: const Key('onboarding'),
      color: k.paper,
      child: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(16, 8, 8, 0),
              child: Row(
                children: [
                  const KBrand(),
                  const Spacer(),
                  if (!last)
                    TextButton(
                      key: const Key('onboarding.skip'),
                      style: TextButton.styleFrom(minimumSize: const Size(48, 48), foregroundColor: k.ink),
                      onPressed: _finish,
                      child: Text(t.onboardingSkip),
                    ),
                ],
              ),
            ),
            Expanded(
              child: PageView(
                controller: _pages,
                onPageChanged: (i) => setState(() => _index = i),
                children: [
                  for (final (i, s) in slides.indexed)
                    Semantics(
                      key: Key('onboarding.slide.$i'),
                      container: true,
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 28),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Container(
                              width: 112,
                              height: 112,
                              decoration: BoxDecoration(color: k.jadeSoft, shape: BoxShape.circle),
                              alignment: Alignment.center,
                              child: KIcon(s.icon, size: 48, color: k.jadeText),
                            ),
                            const SizedBox(height: 28),
                            Text(
                              s.title,
                              textAlign: TextAlign.center,
                              style: type.display(size: 24, color: k.ink),
                            ),
                            const SizedBox(height: 12),
                            Text(
                              s.body,
                              textAlign: TextAlign.center,
                              style: type.body(size: 15, color: k.muted),
                            ),
                            if (s.ddp) ...[const SizedBox(height: 18), const DdpBadge()],
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ),
            Semantics(
              label: t.onboardingProgress(_index + 1, slides.length),
              child: ExcludeSemantics(
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    for (var i = 0; i < slides.length; i++)
                      AnimatedContainer(
                        key: Key('onboarding.dot.$i${i == _index ? '.current' : ''}'),
                        duration: const Duration(milliseconds: 200),
                        margin: const EdgeInsets.symmetric(horizontal: 4),
                        width: i == _index ? 22 : 8,
                        height: 8,
                        decoration: BoxDecoration(color: i == _index ? k.jade : k.line, borderRadius: BorderRadius.circular(4)),
                      ),
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 20, 20, 16),
              child: KButton(
                key: const Key('onboarding.next'),
                label: last ? t.onboardingStart : t.onboardingNext,
                block: true,
                onPressed: () => _next(slides.length),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
