import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ora/app/theme/ora_theme.dart';
import 'package:ora/features/rental_vendor/presentation/views/rental_post_property_view.dart';

// Validation-feedback regression: a failed submit on this long scrolling
// form used to render errors only inline at the offending field — invisible
// from the submit button, so the button looked dead. Now every failed
// submit must (a) show a SnackBar naming the missing/invalid fields and
// (b) scroll the first invalid field into view.

const titleHint = 'e.g. 2-Bed Apartment in Gulberg, Lahore';
const descriptionHint = 'Write a detailed description about your '
    'property...\n(e.g. size, features, nearby places, rules, etc.)';

Future<void> pumpForm(WidgetTester tester) async {
  await tester.pumpWidget(
    ProviderScope(
      child: MaterialApp(
        theme: OraTheme.dark(),
        home: const RentalPostPropertyView(),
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

/// Fills the field currently showing [currentText] — the hint when empty,
/// the entered value on a re-fill.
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
  await scrollTo(tester, find.text('Post Rental Property'));
  await tester.tap(find.text('Post Rental Property'));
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

Future<void> fillAllTextFieldsValid(WidgetTester tester) async {
  await fillField(tester, titleHint, 'Test House');
  await fillField(
    tester,
    descriptionHint,
    'A long enough description for validation.',
  );
  await fillField(tester, 'Enter price', '2500');
  await fillField(tester, 'Enter address', 'Testville');
  await fillField(tester, '0300 1234567', '03005550001');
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
      'property title',
      'description',
      'property type',
      'rent price',
      'location',
      'availability dates',
      'at least one photo',
      'contact number',
    ]) {
      expect(text, contains(label), reason: 'snackbar should name $label');
    }

    // Inline errors render too — the underlying validation is unchanged.
    expect(find.text('Enter a property title.'), findsOneWidget);
    expect(find.text('Enter the property location.'), findsOneWidget);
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

  testWidgets('filled fields are not named — missing location reported', (
    tester,
  ) async {
    await pumpForm(tester);
    await fillField(tester, titleHint, 'Test House');
    await fillField(
      tester,
      descriptionHint,
      'A long enough description for validation.',
    );
    await fillField(tester, 'Enter price', '2500');
    await fillField(tester, '0300 1234567', '03005550001');

    await tapPost(tester);
    final text = snackbarText(tester);
    expect(text, contains('location'));
    expect(text, isNot(contains('property title')));
    expect(text, isNot(contains('rent price')));
    expect(text, isNot(contains('contact number')));
  });

  testWidgets('missing photos are named even when text fields are valid', (
    tester,
  ) async {
    await pumpForm(tester);
    await fillAllTextFieldsValid(tester);

    await tapPost(tester);
    final text = snackbarText(tester);
    expect(text, contains('at least one photo'));
    expect(text, isNot(contains('location')));
    expect(
      find.text('Add at least one photo of the property.'),
      findsOneWidget,
    );
  });

  testWidgets('invalid contact named; corrected contact is not', (
    tester,
  ) async {
    await pumpForm(tester);
    await fillField(tester, '0300 1234567', '123');
    await tapPost(tester);
    expect(snackbarText(tester), contains('contact number'));

    // Let the first SnackBar fully dismiss — otherwise it is still queued
    // ahead of the second one and the assertion reads stale content.
    await tester.pump(const Duration(seconds: 4));
    await tester.pumpAndSettle();

    // Correcting the contact clears it from the next failure summary.
    await fillField(tester, '123', '03005550001');
    await tapPost(tester);
    expect(snackbarText(tester), isNot(contains('contact number')));
  });

  testWidgets('invalid date range is named in the summary', (tester) async {
    await pumpForm(tester);

    // Pick the same day for From and To — an invalid (empty) range.
    await scrollTo(tester, find.text('From'));
    await tester.tap(find.text('From'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('OK'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('To'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('OK'));
    await tester.pumpAndSettle();

    await tapPost(tester);
    expect(snackbarText(tester), contains('availability dates'));
    expect(
      find.text('The availability start date must be before the end date.'),
      findsOneWidget,
    );
  });
}
