import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:ora/app/router/app_router.dart';
import 'package:ora/app/theme/ora_theme.dart';
import 'package:ora/features/marketplace/catalogue/catalogue_models.dart';
import 'package:ora/features/marketplace/catalogue/catalogue_provider.dart';
import 'package:ora/features/marketplace/data/marketplace_models.dart';
import 'package:ora/features/marketplace/data/marketplace_providers.dart';
import 'package:ora/features/marketplace/data/services_models.dart';
import 'package:ora/features/marketplace/data/services_providers.dart';
import 'package:ora/features/marketplace/shared/demo/demo_listings.dart';
import 'package:ora/features/super_app/recent/recent_activity.dart';

Future<MarketplaceCatalogue> loadMarketplaceCatalogue() async {
  TestWidgetsFlutterBinding.ensureInitialized();
  final source = await rootBundle.loadString(
    'assets/marketplace/catalogue_v1.json',
  );
  return MarketplaceCatalogue.fromJson(
    jsonDecode(source) as Map<String, dynamic>,
  );
}

Future<GoRouter> pumpMarketplaceRoute(
  WidgetTester tester, {
  required String location,
  required MarketplaceCatalogue catalogue,
  double textScale = 1,
  bool demoListingsEnabled = false,
  List<MarketplaceListing> publishedListings = const [],
  List<ServiceListing> serviceListings = const [],
}) async {
  final router = createAppRouter(initialLocation: location);
  addTearDown(router.dispose);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        catalogueProvider.overrideWith((ref) async => catalogue),
        demoListingsEnabledProvider.overrideWithValue(demoListingsEnabled),
        publishedListingsProvider.overrideWith(
          (ref, query) async => ListingPage(
            items: publishedListings
                .where(
                  (listing) =>
                      listing.type == query.type &&
                      (query.categoryId == null ||
                          listing.categoryId == query.categoryId) &&
                      (query.subcategoryId == null ||
                          listing.subcategoryId == query.subcategoryId),
                )
                .toList(),
          ),
        ),
        recentActivityStorageProvider.overrideWithValue(
          InMemoryRecentActivityStorage(),
        ),
        // Services module — hermetic defaults so no test hits the network.
        serviceListingsProvider.overrideWith(
          (ref, query) async => serviceListings
              .where(
                (listing) =>
                    (query.categoryId == null ||
                        listing.categoryId == query.categoryId) &&
                    (query.subcategoryId == null ||
                        listing.subcategoryId == query.subcategoryId),
              )
              .toList(),
        ),
        serviceInquiriesProvider.overrideWith((ref, role) async => const []),
      ],
      child: MaterialApp.router(
        theme: OraTheme.dark(),
        routerConfig: router,
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(
            context,
          ).copyWith(textScaler: TextScaler.linear(textScale)),
          child: child!,
        ),
      ),
    ),
  );
  for (var frame = 0; frame < 6; frame++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
  return router;
}

void setMarketplaceTestSurface(WidgetTester tester, Size size) {
  tester.view
    ..devicePixelRatio = 1
    ..physicalSize = size;
}

void resetMarketplaceTestSurface(WidgetTester tester) {
  tester.view
    ..resetPhysicalSize()
    ..resetDevicePixelRatio();
}
