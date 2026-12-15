import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ora/features/driver/presentation/view_models/driver_assigned_rides_view_model.dart';
import 'package:ora/features/driver/presentation/view_models/driver_invites_view_model.dart';
import 'package:ora/features/driver/presentation/view_models/driver_my_offers_view_model.dart';
import 'package:ora/features/driver/presentation/view_models/driver_open_rides_view_model.dart';
import 'package:ora/features/driver/presentation/views/driver_assigned_rides_view.dart';
import 'package:ora/demo/driver_seed.dart';

class _FakeMyOffersVm extends DriverMyOffersViewModel {
  _FakeMyOffersVm(this._s);
  final DriverMyOffersUiState _s;

  @override
  DriverMyOffersUiState build() => _s;

  @override
  Future<void> loadInitial() async {}

  @override
  Future<void> refresh() async {}

  @override
  void pausePolling() {}

  @override
  void resumePolling() {}
}

Widget _app() => ProviderScope(
  overrides: [
    driverAssignedRidesViewModelProvider.overrideWith(
      () => FakeAssignedVm(
        const DriverAssignedRidesUiState(
          phase: DriverAssignedRidesPhase.ready,
          rides: [],
        ),
      ),
    ),
    driverOpenRidesViewModelProvider.overrideWith(
      () => FakeOpenRidesVm(
        const DriverOpenRidesUiState(
          phase: DriverOpenRidesPhase.ready,
          rides: [],
        ),
      ),
    ),
    driverMyOffersViewModelProvider.overrideWith(
      () => _FakeMyOffersVm(
        const DriverMyOffersUiState(phase: DriverMyOffersPhase.ready),
      ),
    ),
    driverInvitesViewModelProvider.overrideWith(
      () => FakeInvitesVm(
        const DriverInvitesUiState(phase: DriverInvitesPhase.ready),
      ),
    ),
  ],
  child: const MaterialApp(
    home: Scaffold(body: DriverAssignedRidesView(active: true)),
  ),
);

void main() {
  testWidgets('Jobs screen shows Requests, Offers, Active, Delivered in order', (
    tester,
  ) async {
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();

    for (final label in ['Requests', 'Offers', 'Active (0)', 'Delivered']) {
      expect(find.text(label), findsOneWidget, reason: label);
    }

    // Requests is the default tab — the embedded open-requests feed shows
    // its info banner and browse filters.
    expect(
      find.textContaining('Available ride requests'),
      findsOneWidget,
    );
    expect(find.text('Service'), findsOneWidget);
    expect(find.text('Category'), findsOneWidget);
  });

  testWidgets('Offers tab shows the offers-given pane', (tester) async {
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();

    await tester.tap(find.text('Offers'));
    await tester.pumpAndSettle();

    expect(find.text('No offers yet'), findsOneWidget);
    expect(
      find.textContaining('ride requests will appear here'),
      findsOneWidget,
    );
  });

  testWidgets('Active and Delivered tabs bucket the assigned list', (
    tester,
  ) async {
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();

    await tester.tap(find.text('Active (0)'));
    await tester.pumpAndSettle();
    expect(find.text('No active rides'), findsOneWidget);

    await tester.tap(find.text('Delivered'));
    await tester.pumpAndSettle();
    expect(find.text('No delivered rides'), findsOneWidget);
  });

  testWidgets('logistics copy scopes the Requests tab to deliveries', (
    tester,
  ) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          driverAssignedRidesViewModelProvider.overrideWith(
            () => FakeAssignedVm(
              const DriverAssignedRidesUiState(
                phase: DriverAssignedRidesPhase.ready,
                rides: [],
              ),
            ),
          ),
          driverOpenRidesViewModelProvider.overrideWith(
            () => FakeOpenRidesVm(
              const DriverOpenRidesUiState(
                phase: DriverOpenRidesPhase.ready,
                rides: [],
              ),
            ),
          ),
          driverMyOffersViewModelProvider.overrideWith(
            () => _FakeMyOffersVm(
              const DriverMyOffersUiState(phase: DriverMyOffersPhase.ready),
            ),
          ),
          driverInvitesViewModelProvider.overrideWith(
            () => FakeInvitesVm(
              const DriverInvitesUiState(phase: DriverInvitesPhase.ready),
            ),
          ),
        ],
        child: const MaterialApp(
          home: Scaffold(
            body: DriverAssignedRidesView(
              active: true,
              jobSingular: 'delivery',
              jobPlural: 'deliveries',
              requestsInfoText: 'Available delivery requests.',
              requestsSheetTitle: 'New Delivery Request',
              requestsOfferLabel: 'Customer Offer',
              requestsInvitesSectionLabel: 'Delivery requests for you',
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.textContaining('Available delivery requests'), findsOneWidget);

    await tester.tap(find.text('Offers'));
    await tester.pumpAndSettle();
    expect(
      find.textContaining('delivery requests will appear here'),
      findsOneWidget,
    );

    await tester.tap(find.text('Delivered'));
    await tester.pumpAndSettle();
    expect(find.text('No delivered deliveries'), findsOneWidget);
  });
}
