import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ora/app/theme/ora_theme.dart';
import 'package:ora/app/theme/widgets/ora_button.dart';
import 'package:ora/features/marketplace/rental/presentation/views/rental_property_detail_view.dart';

// 1×1 transparent PNG — lets MemoryImage-backed gallery pages decode for real
// inside widget tests.
final _pngBytes = Uint8List.fromList(const [
  0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D,
  0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4, 0x89, 0x00, 0x00, 0x00,
  0x0A, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00, 0x00, 0x00, 0x00, 0x49,
  0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82,
]);

RentalPropertyDetailModel _previewSampleProperty() => RentalPropertyDetailModel(
  title: 'Preview sample home',
  galleryAssetPaths: const ['assets/marketplace/modules/rental.webp'],
  description: 'Preview sample description.',
  address: 'Preview sample address',
  amenities: const ['Preview sample amenity'],
  rules: const ['Preview sample rule'],
  priceBreakdown: const RentalPriceBreakdown(
    lines: [
      RentalPriceLine(
        label: 'Preview sample nightly rate',
        amount: 'Preview amount',
      ),
    ],
    total: 'Preview total',
  ),
  availability: 'Preview sample availability',
  hostName: 'Preview sample host',
  hostVerified: true,
  rating: 4.8,
  reviewCount: 3,
  reviews: const [
    RentalPropertyReview(
      author: 'Preview sample reviewer',
      comment: 'Preview sample review.',
      rating: 4.8,
    ),
  ],
);

void main() {
  testWidgets('rental detail shows model sections and disabled actions', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: OraTheme.dark(),
        home: RentalPropertyDetailView(
          model: _previewSampleProperty(),
          previewBannerLabel: 'Preview sample · not a real property or review',
        ),
      ),
    );
    await tester.pump();

    for (final label in [
      'Preview sample · not a real property or review',
      'About',
      'Amenities',
      'House Rules',
      'Address',
      'Price breakdown',
      'Availability',
      'Reviews',
    ]) {
      expect(find.text(label), findsOneWidget);
    }
    // Contact-only marketplace: no booking/request UI; the host has no
    // number in this fixture so the honest disabled state renders.
    expect(find.text('Request'), findsNothing);
    expect(find.text('Contact'), findsNothing);
    expect(find.text('No contact number'), findsOneWidget);
    expect(
      tester
          .widget<OraButton>(
            find.widgetWithText(OraButton, 'No contact number'),
          )
          .onPressed,
      isNull,
    );
    // Chat sits parallel to the call CTA — placeholder until the chat
    // module is integrated, but never a dead button.
    expect(find.widgetWithText(OraButton, 'Chat'), findsOneWidget);
  });

  testWidgets('rental detail shows the host number on the call CTA', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: OraTheme.dark(),
        home: RentalPropertyDetailView(
          model: RentalPropertyDetailModel(
            title: 'Phone fixture',
            contactPhone: '+923001234567',
            hostName: 'ORA Vendor',
            hostVerified: true,
          ),
        ),
      ),
    );
    await tester.pump();
    expect(find.text('+923001234567'), findsOneWidget); // host card number
    expect(find.widgetWithText(OraButton, 'Call'), findsOneWidget);
    expect(find.text('No contact number'), findsNothing);
    expect(find.text('Request'), findsNothing);
  });

  testWidgets('rental detail fits compact and large phone sizes', (
    tester,
  ) async {
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    for (final size in [const Size(320, 640), const Size(430, 932)]) {
      tester.view
        ..devicePixelRatio = 1
        ..physicalSize = size;
      await tester.pumpWidget(
        MaterialApp(
          theme: OraTheme.dark(),
          home: RentalPropertyDetailView(
            model: _previewSampleProperty(),
            previewBannerLabel: 'Preview sample',
          ),
        ),
      );
      for (var frame = 0; frame < 4; frame++) {
        await tester.pump(const Duration(milliseconds: 50));
      }
      expect(tester.takeException(), isNull, reason: '$size');
    }
  });

  testWidgets('empty gallery shows intentional placeholder, no broken card', (
    tester,
  ) async {
    final model = _previewSampleProperty();
    await tester.pumpWidget(
      MaterialApp(
        theme: OraTheme.dark(),
        home: RentalPropertyDetailView(
          model: RentalPropertyDetailModel(
            title: model.title,
            galleryImages: const [],
            description: model.description,
            hostName: model.hostName,
            hostVerified: true,
          ),
        ),
      ),
    );
    await tester.pump();

    expect(find.text('Photos coming soon'), findsOneWidget);
    expect(
      find.text('This verified listing has no photos yet'),
      findsOneWidget,
    );
    // No page counter without images.
    expect(find.textContaining('/'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('multi-image gallery pages and counter track swipes', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: OraTheme.dark(),
        home: RentalPropertyDetailView(
          model: RentalPropertyDetailModel(
            title: 'Gallery sample',
            galleryImages: [
              for (var i = 0; i < 4; i++) MemoryImage(_pngBytes),
            ],
          ),
        ),
      ),
    );
    for (var i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 80));
    }

    expect(find.text('1 / 4'), findsOneWidget);
    // Aspect-preserving gallery: blurred cover backdrop + contained
    // foreground — portrait/landscape/square all display uncropped.
    final fits = tester
        .widgetList<Image>(find.byType(Image))
        .map((img) => img.fit)
        .toSet();
    expect(fits, containsAll(<BoxFit?>{BoxFit.cover, BoxFit.contain}));
    expect(tester.takeException(), isNull);

    // Swipe through every page — the counter and dots must follow.
    for (var page = 1; page < 4; page++) {
      await tester.fling(
        find.byType(PageView),
        const Offset(-400, 0),
        900,
      );
      await tester.pumpAndSettle();
      expect(find.text('${page + 1} / 4'), findsOneWidget);
    }
    expect(tester.takeException(), isNull);
  });

  testWidgets('failed image URL renders placeholder, not a blank card', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: OraTheme.dark(),
        home: RentalPropertyDetailView(
          model: RentalPropertyDetailModel(
            title: 'Broken image sample',
            galleryImages: const [
              NetworkImage('https://invalid.ora.test/photo.png'),
              NetworkImage('https://invalid.ora.test/photo-2.png'),
            ],
          ),
        ),
      ),
    );
    for (var i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 120));
    }

    // Both failed pages show the compact placeholder icon; counter still works.
    expect(find.byIcon(Icons.home_work_outlined), findsWidgets);
    expect(find.text('1 / 2'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('mixed data-url and network images share one gallery', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: OraTheme.dark(),
        home: RentalPropertyDetailView(
          model: RentalPropertyDetailModel(
            title: 'Mixed source sample',
            galleryImages: [
              MemoryImage(_pngBytes),
              const NetworkImage('https://invalid.ora.test/photo.png'),
            ],
          ),
        ),
      ),
    );
    for (var i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 120));
    }
    expect(find.text('1 / 2'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
// Vendor availability toggle: unavailable listings stay public but say so.
testWidgets('rental detail marks vendor-unavailable listings honestly', (
  tester,
) async {
  await tester.pumpWidget(
    MaterialApp(
      theme: OraTheme.dark(),
      home: RentalPropertyDetailView(
        model: RentalPropertyDetailModel(
          title: 'Unavailable fixture',
          availability: 'Contact the host for availability',
          available: false,
          contactPhone: '+923001234567',
          hostName: 'ORA Vendor',
        ),
      ),
    ),
  );
  await tester.pump();
  expect(
    find.text('Currently unavailable — check back later'),
    findsOneWidget,
  );
  expect(find.text('Contact the host for availability'), findsNothing);
});

testWidgets('rental detail available listing keeps generic availability', (
  tester,
) async {
  await tester.pumpWidget(
    MaterialApp(
      theme: OraTheme.dark(),
      home: RentalPropertyDetailView(
        model: RentalPropertyDetailModel(
          title: 'Available fixture',
          availability: 'Contact the host for availability',
        ),
      ),
    ),
  );
  await tester.pump();
  expect(find.text('Contact the host for availability'), findsOneWidget);
  expect(find.text('Currently unavailable — check back later'), findsNothing);
});
}
