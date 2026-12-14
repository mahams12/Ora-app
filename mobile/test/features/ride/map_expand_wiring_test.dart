import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ora/features/ride/presentation/models/ride_map_preview_model.dart';
import 'package:ora/features/ride/presentation/widgets/ride_map_preview.dart';

void main() {
  testWidgets('compact preview shows expand chrome and fires onExpand',
      (tester) async {
    var expanded = false;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: RideMapPreview(
            model: const RideMapPreviewModel(
              routeIdentity: "t", status: RideMapPreviewStatus.idle,
            ),
            height: 140,
            enableMaps: false,
            onExpand: () => expanded = true,
          ),
        ),
      ),
    );
    await tester.pump();
    expect(find.byIcon(Icons.open_in_full_rounded), findsOneWidget);
    await tester.tap(find.byIcon(Icons.open_in_full_rounded));
    expect(expanded, isTrue);
  });
}
