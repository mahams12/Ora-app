import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ora/app/theme/ora_theme.dart';
import 'package:ora/features/vendor/presentation/views/vendor_post_service_view.dart';

// Validation-feedback regression for the services posting form — the same
// silent-submit bug the rental form had: errors rendered only inline, far
// up the scrolling form, so Post looked dead. Every failed submit must
// show a SnackBar naming the missing fields and scroll the first invalid
// field into view.

const titleHint = 'e.g. AC Installation & Repair Service';

Future<void> pumpForm(WidgetTester tester) async {
  tester.view
    ..devicePixelRatio = 1
    ..physicalSize = const Size(1170, 2532);
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(
      child: MaterialApp(
        theme: OraTheme.dark(),
        home: const VendorPostServiceView(),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

Future<void> scrollTo(WidgetTester tester, Finder finder) async {
  await tester.scrollUntilVisible(
    finder,
    250,
    scrollable: find.byType(Scrollable).first,
  );
  await tester.pumpAndSettle();
}

Future<void> fillField(
  WidgetTester tester,
  String currentText,
  String value,
) async {
  final textFinder = find.text(currentText).first;
  await scrollTo(tester, textFinder);
  final field = find.ancestor(
    of: textFinder,
    matching: find.byType(TextField),
  );
  await tester.enterText(field.first, value);
  await tester.pumpAndSettle();
}

Future<void> tapPost(WidgetTester tester) async {
  await scrollTo(tester, find.text('Post Service'));
  await tester.tap(find.text('Post Service'), warnIfMissed: false);
  await tester.pumpAndSettle();
}

String snackbarText(WidgetTester tester) {
  final snackbar = find.descendant(
    of: find.byType(SnackBar),
    matching: find.byType(Text),
  );
  expect(snackbar, findsOneWidget);
  return tester.widget<Text>(snackbar.first).data ?? '';
}

void main() {
  testWidgets('empty form: snackbar names every missing field', (
    tester,
  ) async {
    await pumpForm(tester);
    await tapPost(tester);

    final text = snackbarText(tester);
    expect(text, startsWith('Please complete: '));
    for (final label in [
      'service title',
      'description',
      'category',
      'subcategory',
      'service location',
      'price',
      'at least one photo',
    ]) {
      expect(text, contains(label), reason: 'missing "$label" in "$text"');
    }
  });

  testWidgets('filled fields are not named in the snackbar', (tester) async {
    await pumpForm(tester);
    await fillField(tester, titleHint, 'AC Repair Experts');
    await fillField(tester, 'Enter price', '1500');

    await tapPost(tester);
    final text = snackbarText(tester);
    expect(text, isNot(contains('service title,')));
    expect(text, isNot(contains('price')));
    expect(text, contains('description'));
    expect(text, contains('category'));
  });

  testWidgets('failed submit scrolls the first invalid field into view', (
    tester,
  ) async {
    await pumpForm(tester);

    // Tapping Post requires scrolling to the bottom of the form first.
    await tapPost(tester);
    final position = tester
        .state<ScrollableState>(find.byType(Scrollable).first)
        .position;
    // The first invalid field is the title at the very top — the view must
    // have scrolled back up from the submit button at the bottom.
    expect(position.pixels, lessThan(400));
  });

  testWidgets('second rapid submit does not queue duplicate snackbars', (
    tester,
  ) async {
    await pumpForm(tester);
    await tapPost(tester);
    expect(find.byType(SnackBar), findsOneWidget);
    // hideCurrentSnackBar pattern — a second failure replaces rather than
    // stacking behind the first.
    await tapPost(tester);
    expect(find.byType(SnackBar), findsOneWidget);
  });
}
