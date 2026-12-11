// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/core/error/api_exception.dart';
import 'package:kinan_shop/core/money/money.dart';
import 'package:kinan_shop/core/network/api_client.dart';
import 'package:kinan_shop/core/network/kinan_api_client.dart';
import 'package:kinan_shop/features/rma_returns/data/http_evidence_uploader.dart';
import 'package:kinan_shop/features/rma_returns/data/rma_repository_impl.dart';
import 'package:kinan_shop/features/rma_returns/domain/return_case.dart';
import 'package:kinan_shop/features/rma_returns/domain/rma_media.dart';

import '../../support/api_fixture.dart';
import '../../support/fake_http.dart';

const photo = RmaMedia(path: '/tmp/crack.JPG', isVideo: false, bytes: 2000000);
const video = RmaMedia(path: '/tmp/box.mov', isVideo: true, bytes: 40 * 1024 * 1024, mimeType: 'video/quicktime');

String slotUrl(int i) => 'https://acct.r2.cloudflarestorage.com/kinan-rma/rma/$i.jpg?X-Amz-Signature=abc';
String evidence(int i) => 'https://kinan.shop/api/v1/rma/evidence/$i.jpg';

/// KINAN backend fake: upload slots + open return.
FakeAdapter backend({Object? openAnswer}) => FakeAdapter((o, n) {
  if (o.uri.path == '/api/v1/rma/uploads') {
    final files = (o.data as Map)['files'] as List;
    return json(200, {
      'uploads': [
        for (var i = 0; i < files.length; i++)
          {
            'method': 'PUT',
            'upload_url': slotUrl(i),
            'headers': {'Content-Type': (files[i] as Map)['content_type'], 'Content-Length': '${(files[i] as Map)['size_bytes']}'},
            'evidence_url': evidence(i),
          },
      ],
    });
  }
  if (o.uri.path == '/api/v1/rma' && o.method == 'POST') {
    return json(
      200,
      openAnswer ??
          {'id': 'r1', 'rma_code': 'RMA-0A1B2C3D', 'order_id': 'o1', 'type': 'DAMAGED_DEFECTIVE', 'status': 'UNDER_REVIEW', 'offers': []},
    );
  }
  return json(404, {'error': 'nope'});
});

void main() {
  test('evidence goes straight to storage (no KINAN token), then the return is opened with the links', () async {
    final api = backend();
    final storage = FakeAdapter((o, _) => json(200, ''));
    final reads = <String>[];
    final uploader = HttpEvidenceUploader(
      createUploadDio(adapter: storage),
      read: (p) {
        reads.add(p);
        return Stream.value([1, 2, 3]);
      },
    );
    final progress = <int>[];
    final sub = ReturnSubmission(
      repo: RmaRepositoryImpl(kinanClient(api, token: 'secret-session')),
      uploader: uploader,
      idempotencyKey: 'form-1',
    );
    final out = await sub.submit(
      orderId: 'o1',
      type: ReturnType.damagedDefective,
      media: const [photo, video],
      note: ' cracked ',
      onProgress: (i, s, t) => progress.add(i),
    );

    expect(out.rmaCode, 'RMA-0A1B2C3D');
    expect(out.status, ReturnStatus.underReview);
    expect(api.to('/api/v1/rma/uploads').single.data, {
      'order_id': 'o1',
      'files': [
        {'content_type': 'image/jpeg', 'size_bytes': 2000000},
        {'content_type': 'video/quicktime', 'size_bytes': 40 * 1024 * 1024},
      ],
    });
    expect(storage.calls.map((c) => c.method), ['PUT', 'PUT']);
    expect(reads, ['/tmp/crack.JPG', '/tmp/box.mov'], reason: 'streamed from disk');
    for (final c in storage.calls) {
      expect(
        c.headers.keys.map((k) => k.toLowerCase()),
        isNot(contains('authorization')),
        reason: 'the session token never reaches storage',
      );
      expect(c.headers.keys, isNot(contains('Idempotency-Key')));
      expect(c.headers.keys, isNot(contains('X-Kinan-Client')));
    }
    expect(storage.calls.first.headers['Content-Type'], 'image/jpeg');
    expect(storage.calls.last.headers['content-length'] ?? storage.calls.last.headers['Content-Length'], 40 * 1024 * 1024);
    final open = api.to('/api/v1/rma').single;
    expect(open.data, {
      'order_id': 'o1',
      'type': 'DAMAGED_DEFECTIVE',
      'evidence_urls': [evidence(0), evidence(1)],
      'note': 'cracked',
    });
    expect(open.headers['Idempotency-Key'], 'form-1');
    expect(open.headers['Authorization'], 'Bearer secret-session');
  });

  test('files are checked before anything is sent', () async {
    final api = backend();
    final sub = ReturnSubmission(
      repo: RmaRepositoryImpl(kinanClient(api)),
      uploader: HttpEvidenceUploader(createUploadDio(adapter: FakeAdapter((o, _) => json(200, '')))),
      idempotencyKey: 'k',
    );
    Future<void> tryWith(List<RmaMedia> m, ReturnSubmissionFailure f, {ReturnType type = ReturnType.damagedDefective}) => expectLater(
      sub.submit(orderId: 'o1', type: type, media: m),
      throwsA(isA<ReturnSubmissionException>().having((e) => e.reason, 'reason', f)),
    );
    await tryWith(const [], ReturnSubmissionFailure.noEvidence);
    await tryWith(List.filled(7, photo), ReturnSubmissionFailure.tooManyFiles);
    await tryWith(const [RmaMedia(path: '/a.jpg', isVideo: false, bytes: 11 * 1024 * 1024)], ReturnSubmissionFailure.fileTooLarge);
    await tryWith(const [RmaMedia(path: '/a.mp4', isVideo: true, bytes: 51 * 1024 * 1024)], ReturnSubmissionFailure.fileTooLarge);
    await tryWith(const [RmaMedia(path: '/a.gif', isVideo: false, bytes: 10)], ReturnSubmissionFailure.unsupportedFile);
    expect(api.calls, isEmpty);
    // change of mind needs no photos
    await sub.submit(orderId: 'o1', type: ReturnType.changeOfMind, media: const []);
    expect(api.calls.map((c) => c.path), ['/api/v1/rma']);
  });

  test('a failed upload stops the submission: no return is opened; plain-http slots are refused', () async {
    final api = backend();
    final sub = ReturnSubmission(
      repo: RmaRepositoryImpl(kinanClient(api)),
      uploader: HttpEvidenceUploader(
        createUploadDio(adapter: FakeAdapter((o, _) => json(403, '<Error>SignatureDoesNotMatch</Error>'))),
        read: (_) => Stream.value([1]),
      ),
      idempotencyKey: 'k',
    );
    await expectLater(sub.submit(orderId: 'o1', type: ReturnType.damagedDefective, media: const [photo]), throwsA(isA<ApiException>()));
    expect(api.to('/api/v1/rma'), isEmpty);

    final http = HttpEvidenceUploader(createUploadDio(adapter: FakeAdapter((o, _) => json(200, ''))), read: (_) => Stream.value([1]));
    await expectLater(
      http.upload(EvidenceSlot(uploadUrl: Uri.parse('http://evil.example/x'), headers: const {}, evidenceUrl: 'x'), photo),
      throwsA(isA<ApiException>().having((e) => e.code, 'code', 'BAD_UPLOAD_URL')),
    );
  });

  test('return decoding: card-refund offers only; unknown options and statuses are tolerated', () {
    final r = RmaRepositoryImpl.decode(
      JsonReader({
        'id': 'r1',
        'rma_code': 'RMA-0A1B2C3D',
        'order_id': 'o1',
        'type': 'CHANGE_OF_MIND',
        'status': 'OFFERED',
        'currency': 'GBP',
        'refund_minor': null,
        'offers': [
          {'option': 'PARTIAL_REFUND_KEEP_ITEM', 'percent': 50, 'amount_minor': 1250, 'currency': 'GBP'},
          {'option': 'SOMETHING_ELSE', 'amount_minor': 1},
          {'option': 'RETURN_FOR_FULL_REFUND', 'percent': 100, 'amount_minor': 2500},
        ],
      }),
    );
    expect(r.type, ReturnType.changeOfMind);
    expect(r.status, ReturnStatus.offered);
    expect(r.offers.map((o) => (o.option, o.amount)), [
      (ReturnOption.partialRefundKeepItem, const Money(1250, 'GBP')),
      (ReturnOption.returnForFullRefund, const Money(2500, 'GBP')),
    ]);
    expect(
      RmaRepositoryImpl.decode(JsonReader({'id': 'x', 'rma_code': 'RMA-1', 'order_id': 'o', 'status': 'LATER_STATE'})).status,
      ReturnStatus.unknown,
    );
  });

  test('the returns service being off (503 RMA_UNAVAILABLE) reaches the UI as a coded ApiException', () async {
    final a = FakeAdapter(
      (o, _) => json(503, {'error': 'Returns in the app are not available yet. Please use the website.', 'code': 'RMA_UNAVAILABLE'}),
    );
    await expectLater(
      RmaRepositoryImpl(kinanClient(a, token: 't')).list(),
      throwsA(isA<ApiException>().having((e) => e.code, 'code', 'RMA_UNAVAILABLE').having((e) => e.kind, 'kind', ApiErrorKind.server)),
    );
  });
}
