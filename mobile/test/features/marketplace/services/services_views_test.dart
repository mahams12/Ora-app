import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ora/app/theme/ora_theme.dart';
import 'package:ora/features/marketplace/data/services_models.dart';
import 'package:ora/features/marketplace/data/services_providers.dart';
import 'package:ora/features/marketplace/services/presentation/views/service_detail_view.dart';

// Services-module privacy + rendering contract:
//  1. A detail payload without contact disclosure must never render a
//     phone number or an enabled Call affordance.
//  2. The privacy explainer tells the customer exactly when the number
//     unlocks.
//  3. Review rows always carry the verified-completion badge — reviews can
//     only exist after the server-verified handshake.

ServiceListing listing({String? contactNumber}) => ServiceListing(
  listingId: 'l1',
  vendorId: 'v1',
  status: 'active',
  title: 'Deep Cleaning 3-Bed Home',
  categoryId: 'cleaning',
  subcategoryId: 'deep_cleaning',
  description: 'Full home deep cleaning with eco products.',
  city: 'Lahore',
  priceMinor: 450000,
  currency: 'PKR',
  priceUnit: 'job',
  features: const ['On-site Service', 'Trained Staff'],
  images: const [],
  ratingAvg: 4.5,
  ratingCount: 12,
  available: true,
  version: 1,
  vendorDisplayName: 'CleanPro',
  contactNumber: contactNumber,
  timing: '9am – 6pm',
);

Future<void> pumpDetail(
  WidgetTester tester,
  ServiceListing service, {
  List<ServiceReview> reviews = const [],
}) async {
  tester.view
    ..devicePixelRatio = 1
    ..physicalSize = const Size(1170, 2532);
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        serviceListingDetailProvider.overrideWith(
          (ref, id) async => service,
        ),
        serviceListingReviewsProvider.overrideWith(
          (ref, id) async => reviews,
        ),
        serviceProviderProfileProvider.overrideWith(
          (ref, vendorId) async => (
            profile: ServiceProviderProfile(
              vendorId: vendorId,
              displayName: 'CleanPro',
              approvedCategories: const ['cleaning'],
              ratingAvg: 4.5,
              ratingCount: 12,
              completedJobs: 30,
            ),
            listings: const <ServiceListing>[],
          ),
        ),
      ],
      child: MaterialApp(
        theme: OraTheme.dark(),
        home: const ServiceDetailView(listingId: 'l1'),
      ),
    ),
  );
  for (var frame = 0; frame < 8; frame++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

void main() {
  testWidgets('detail without disclosure: no phone, call disabled', (
    tester,
  ) async {
    await pumpDetail(tester, listing());

    // No phone digits anywhere on the surface.
    expect(find.textContaining('0300'), findsNothing);
    expect(find.textContaining('0321'), findsNothing);
    // The call affordance stays visible but disabled behind a lock icon —
    // the privacy explainer tells the customer how to unlock it.
    expect(find.text('Call'), findsOneWidget);
    expect(find.byIcon(Icons.lock_outline_rounded), findsWidgets);
    expect(
      find.textContaining("number is shared after you start a conversation"),
      findsOneWidget,
    );
    // Core listing content renders.
    expect(find.text('Deep Cleaning 3-Bed Home'), findsOneWidget);
    expect(find.textContaining('4,500'), findsNothing); // minor-unit guard
    expect(find.textContaining('PKR 4500'), findsOneWidget);
    expect(find.textContaining('Lahore'), findsWidgets);
  });

  testWidgets('detail with disclosure renders call enabled, no leak text', (
    tester,
  ) async {
    await pumpDetail(tester, listing(contactNumber: '03005550001'));

    expect(find.text('Call'), findsOneWidget);
    expect(
      find.textContaining('number is shared after'),
      findsNothing,
    );
  });

  testWidgets('reviews render with verified-completion badge', (tester) async {
    await pumpDetail(
      tester,
      listing(),
      reviews: [
        const ServiceReview(
          reviewId: 'r1',
          targetType: 'listing',
          rating: 5,
          text: 'Thorough and punctual.',
          customerName: 'Ayesha',
        ),
      ],
    );
    await tester.scrollUntilVisible(
      find.text('Thorough and punctual.'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.pumpAndSettle();
    expect(find.text('Thorough and punctual.'), findsOneWidget);
    expect(find.text('Verified completion'), findsOneWidget);
    expect(find.text('★★★★★'), findsOneWidget);
  });

  testWidgets('model parsing: browse payload without contact keys is safe', (
    tester,
  ) async {
    // Browse payloads must never carry contact — the model simply never
    // populates the fields when the backend omits them.
    final parsed = ServiceListing.fromJson(const {
      'listingId': 'l9',
      'vendorId': 'v9',
      'status': 'active',
      'title': 'T',
      'categoryId': 'cleaning',
      'subcategoryId': 's',
      'description': 'd',
      'city': 'Lahore',
      'priceMinor': 100,
      'priceUnit': 'job',
    });
    expect(parsed.contactNumber, isNull);
    expect(parsed.ownerPhone, isNull);
    expect(parsed.pendingEdit, isNull);
    expect(parsed.priceRupees, 1);
  });

  testWidgets('completion handshake flags parse from thread json', (
    tester,
  ) async {
    final thread = ServiceInquiryThread.fromJson(const {
      'threadId': 't1',
      'listingId': 'l1',
      'listingTitle': 'x',
      'vendorId': 'v',
      'guestUid': 'g',
      'guestName': 'n',
      'customerConfirmedAt': '2026-01-01T00:00:00Z',
    });
    expect(thread.completionVerified, isFalse);
    final verified = ServiceInquiryThread.fromJson(const {
      'threadId': 't1',
      'listingId': 'l1',
      'listingTitle': 'x',
      'vendorId': 'v',
      'guestUid': 'g',
      'guestName': 'n',
      'completionConfirmedAt': '2026-01-01T00:00:00Z',
    });
    expect(verified.completionVerified, isTrue);
  });
}
