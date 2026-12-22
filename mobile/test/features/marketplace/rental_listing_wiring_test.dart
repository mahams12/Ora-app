import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:ora/core/network/api_client.dart';
import 'package:ora/core/network/request_context.dart';
import 'package:ora/features/marketplace/data/marketplace_api.dart';

class MockApiClient extends Mock implements ApiClient {}

class FakeRequestContext extends Fake implements RequestContext {}

void main() {
  setUpAll(() => registerFallbackValue(FakeRequestContext()));

  test(
    'rental create forwards availability window, contact number and photos',
    () async {
      final client = MockApiClient();
      final captured = <Map<String, dynamic>>[];

      Map<String, dynamic> listingPayload() => {
            'listingId': 'lst-1',
            'vendorId': 'v-1',
            'status': 'draft',
            'title': 't',
            'categoryId': 'residential',
            'propertyType': 'houses',
            'description': 'd',
            'city': 'Lahore',
            'priceMinor': 4500000,
            'priceUnit': 'month',
            'images': const <dynamic>[],
            'version': 1,
            'createdAt': '2026-12-04T00:00:00.000Z',
          };

      // Two stubs — mocktail matches the exact named-argument shape: the
      // create call carries a body, the chained submit call carries none.
      when(
        () => client.post<Map<String, dynamic>>(
          any(),
          data: any(named: 'data'),
          context: any(named: 'context'),
          idempotent: any(named: 'idempotent'),
        ),
      ).thenAnswer((invocation) async {
        final data = invocation.namedArguments[#data];
        if (data is Map) captured.add(data.cast<String, dynamic>());
        return Response<Map<String, dynamic>>(
          requestOptions: RequestOptions(),
          statusCode: 201,
          data: {'data': listingPayload()},
        );
      });
      when(
        () => client.post<Map<String, dynamic>>(
          any(),
          context: any(named: 'context'),
          idempotent: any(named: 'idempotent'),
        ),
      ).thenAnswer((invocation) async {
        final data = invocation.namedArguments[#data];
        if (data is Map) captured.add(data.cast<String, dynamic>());
        return Response<Map<String, dynamic>>(
          requestOptions: RequestOptions(),
          statusCode: 201,
          data: {'data': listingPayload()},
        );
      });

      final api = MarketplaceApi(client);
      await api.createListing(
        body: {
          'type': 'rental',
          'categoryId': 'residential',
          'subcategoryId': 'houses',
          'title': 'Device validation house',
          'description': 'Three bed portion near park',
          'price': 45000,
          'priceUnit': 'Per Month',
          'location': 'Bahria Town, Lahore',
          'contactNumber': '03005550001',
          'details': {
            'availableFrom': '2026-12-06',
            'availableTo': '2026-12-31',
            'amenities': ['Wi-Fi', 'Parking'],
          },
          'photos': ['data:image/jpeg;base64,AAA'],
          'coverThumb': 'data:image/jpeg;base64,BBB',
        },
        context: const RequestContext(requestId: 'test'),
      );

      expect(captured, isNotEmpty);
      final createBody = captured.first;
      // The fields the form collects must survive the mapping onto the
      // backend rental schema — previously dropped silently.
      expect(createBody['contactNumber'], '03005550001');
      expect(createBody['availableFrom'], '2026-12-06');
      expect(createBody['availableTo'], '2026-12-31');
      expect(createBody['images'], ['data:image/jpeg;base64,AAA']);
      expect(createBody['coverThumb'], 'data:image/jpeg;base64,BBB');
      expect(createBody['priceMinor'], 4500000);
      expect(createBody['priceUnit'], 'month');
      expect(createBody['city'], 'Lahore');
      expect(createBody['area'], 'Bahria Town');
      expect(createBody['amenities'], ['Wi-Fi', 'Parking']);
    },
  );
}
