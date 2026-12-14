import '../../../../../core/network/api_client.dart';
import '../../../../../core/network/request_context.dart';

/// One customer review for a logistics partner — server-shaped, never invented.
class LogisticsReview {
  const LogisticsReview({
    required this.stars,
    required this.createdAt,
    required this.reviewerName,
    required this.comment,
  });

  final int stars;
  final String? createdAt;
  final String? reviewerName;
  final String? comment;

  factory LogisticsReview.fromJson(Map<String, dynamic> json) {
    final rawStars = json['stars'];
    return LogisticsReview(
      stars: rawStars is num ? rawStars.toInt() : 0,
      createdAt: json['createdAt'] is String ? json['createdAt'] as String : null,
      reviewerName:
          json['reviewerName'] is String ? json['reviewerName'] as String : null,
      comment: json['comment'] is String ? json['comment'] as String : null,
    );
  }
}

class LogisticsReviewsPage {
  const LogisticsReviewsPage({
    required this.average,
    required this.count,
    required this.reviews,
  });

  final double? average;
  final int count;
  final List<LogisticsReview> reviews;
}

/// HTTP data source for GET /v1/drivers/:driverId/reviews — the passenger-facing
/// review list backed by the immutable `ratings` collection. Same realtime
/// model as the offers inbox: callers re-fetch when the inbox polls or a ride
/// nudge arrives.
class LogisticsReviewsDataSource {
  const LogisticsReviewsDataSource(this._apiClient);

  final ApiClient _apiClient;

  Future<LogisticsReviewsPage> getDriverReviews({
    required String driverId,
    required RequestContext context,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/drivers/$driverId/reviews',
      context: context,
    );
    final data = response.data?['data'] is Map
        ? Map<String, dynamic>.from(response.data!['data'] as Map)
        : (response.data ?? const <String, dynamic>{});
    final raw = data['reviews'];
    final reviews = raw is List
        ? raw
              .whereType<Map<Object?, Object?>>()
              .map(
                (e) => LogisticsReview.fromJson(
                  Map<String, dynamic>.from(e),
                ),
              )
              .toList()
        : const <LogisticsReview>[];
    final rawAvg = data['average'];
    final rawCount = data['count'];
    return LogisticsReviewsPage(
      average: rawAvg is num ? rawAvg.toDouble() : null,
      count: rawCount is num ? rawCount.toInt() : reviews.length,
      reviews: reviews,
    );
  }
}
