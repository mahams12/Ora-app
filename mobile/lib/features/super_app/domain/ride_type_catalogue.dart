import '../../../core/constants/app_constants.dart';

sealed class RideTypeAction {
  const RideTypeAction();
}

class RideCategoryAction extends RideTypeAction {
  const RideCategoryAction(this.categoryId);

  final String categoryId;
}

class RideIntercityAction extends RideTypeAction {
  const RideIntercityAction();
}

class RideCourierAction extends RideTypeAction {
  const RideCourierAction();
}

class RideComingLaterAction extends RideTypeAction {
  const RideComingLaterAction();
}

/// For Events — opens the dedicated services page listing vendors'
/// cars for events (with driver, decorated, group transport).
class RideForEventsAction extends RideTypeAction {
  const RideForEventsAction();
}

/// Women-Only rides — opens the ride composer in women-only mode
/// (`serviceType: 'ride'` + `womenOnly: true` on create).
class RideWomenOnlyAction extends RideTypeAction {
  const RideWomenOnlyAction();
}

class RideTypeOption {
  const RideTypeOption({
    required this.id,
    required this.name,
    required this.blurb,
    required this.image,
    required this.action,
  });

  final String id;
  final String name;
  final String blurb;
  final String image;
  final RideTypeAction action;

  bool get comingLater => action is RideComingLaterAction;
}

const kRideTypeCatalogue = <RideTypeOption>[
  RideTypeOption(
    id: 'bike',
    name: 'Bike',
    blurb: 'Quick city rides',
    image: 'assets/marketplace/rides/bike.webp',
    action: RideCategoryAction('zip'),
  ),
  RideTypeOption(
    id: 'rickshaw',
    name: 'Rickshaw',
    blurb: 'Three wheels for everyday journeys',
    image: 'assets/marketplace/rides/rickshaw.webp',
    action: RideCategoryAction('trio'),
  ),
  RideTypeOption(
    id: 'mini',
    name: 'Mini',
    blurb: 'Compact city travel',
    image: AppConstants.serviceCityRidesAsset,
    action: RideCategoryAction('easy'),
  ),
  RideTypeOption(
    id: 'ac',
    name: 'AC',
    blurb: 'Comfortable rides',
    image: 'assets/marketplace/rides/ac.webp',
    action: RideCategoryAction('breeze'),
  ),
  RideTypeOption(
    id: 'premium',
    name: 'Premium',
    blurb: 'A refined ride experience',
    image: 'assets/marketplace/rides/premium.webp',
    action: RideCategoryAction('premium'),
  ),
  RideTypeOption(
    id: 'business_class',
    name: 'Business class',
    blurb: 'Extra room for the ride',
    image: 'assets/marketplace/rides/business_class.webp',
    action: RideCategoryAction('executive'),
  ),
  RideTypeOption(
    id: 'for_events',
    name: 'For Events',
    blurb: 'Cars for events & weddings',
    image: 'assets/marketplace/rides/for_events.webp',
    action: RideForEventsAction(),
  ),
  RideTypeOption(
    id: 'six_seater',
    name: '6-Seater',
    blurb: 'Group travel option',
    image: 'assets/marketplace/rides/six_seater.webp',
    action: RideCategoryAction('six_seater'),
  ),
  RideTypeOption(
    id: 'seven_seater',
    name: '7-Seater',
    blurb: 'Room for a larger group',
    image: 'assets/marketplace/rides/seven_seater.webp',
    action: RideCategoryAction('seven_seater'),
  ),
  RideTypeOption(
    id: 'van',
    name: 'Van',
    blurb: 'Space for a group',
    image: 'assets/marketplace/rides/van.webp',
    action: RideCategoryAction('van'),
  ),
  RideTypeOption(
    id: 'bus',
    name: 'Bus',
    blurb: 'Group transport option',
    image: 'assets/marketplace/rides/bus.webp',
    action: RideCategoryAction('bus'),
  ),
  RideTypeOption(
    id: 'intercity',
    name: 'Intercity',
    blurb: 'Travel between cities',
    image: AppConstants.serviceIntercityAsset,
    action: RideIntercityAction(),
  ),
  RideTypeOption(
    id: 'courier',
    name: 'Courier',
    blurb: 'Send a parcel across the city',
    image: AppConstants.serviceCourierAsset,
    action: RideCourierAction(),
  ),
  RideTypeOption(
    id: 'women_only',
    name: 'Women-Only Rides',
    blurb: 'A dedicated ride option',
    image: 'assets/marketplace/rides/women_only.webp',
    action: RideWomenOnlyAction(),
  ),
];
