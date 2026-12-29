import 'package:flutter/material.dart';

/// Visual ride category catalog for compose UI.
///
/// [id] is sent as the server `category` string when create is enabled.
/// Fares are never fabricated here — display uses [priceLabel] only.
class RideCategoryOption {
  const RideCategoryOption({
    required this.id,
    required this.name,
    required this.blurb,
    required this.icon,
  });

  final String id;
  final String name;
  final String blurb;
  final IconData icon;

  /// Honest label until a pricing snapshot exists.
  String get priceLabel => 'Price TBD';
}

const kRideCategoryOptions = <RideCategoryOption>[
  RideCategoryOption(
    id: 'zip',
    name: 'Zip',
    blurb: 'Bike',
    icon: Icons.two_wheeler_rounded,
  ),
  RideCategoryOption(
    id: 'trio',
    name: 'Trio',
    blurb: 'Rickshaw',
    icon: Icons.airport_shuttle_rounded,
  ),
  RideCategoryOption(
    id: 'easy',
    name: 'Easy',
    blurb: 'Compact',
    icon: Icons.directions_car_rounded,
  ),
  RideCategoryOption(
    id: 'breeze',
    name: 'Breeze',
    blurb: 'AC comfort',
    icon: Icons.ac_unit_rounded,
  ),
  RideCategoryOption(
    id: 'executive',
    name: 'Executive',
    blurb: 'Larger',
    icon: Icons.airport_shuttle_outlined,
  ),
  RideCategoryOption(
    id: 'premium',
    name: 'Premium',
    blurb: 'Luxury feel',
    icon: Icons.workspace_premium_rounded,
  ),
  RideCategoryOption(
    id: 'six_seater',
    name: '6-Seater',
    blurb: 'Group travel option',
    icon: Icons.airline_seat_recline_extra_rounded,
  ),
  RideCategoryOption(
    id: 'seven_seater',
    name: '7-Seater',
    blurb: 'Room for a larger group',
    icon: Icons.family_restroom_rounded,
  ),
  RideCategoryOption(
    id: 'van',
    name: 'Van',
    blurb: 'Space for a group',
    icon: Icons.airport_shuttle_rounded,
  ),
  RideCategoryOption(
    id: 'bus',
    name: 'Bus',
    blurb: 'Group transport option',
    icon: Icons.directions_bus_rounded,
  ),
];

/// Women-Only rides — car classes only (Bike/Mini/AC/Premium/Business);
/// Trio (rickshaw) is excluded from the women-only picker.
const kWomenOnlyRideCategoryIds = <String>{
  'zip',
  'easy',
  'breeze',
  'premium',
  'executive',
};

final kWomenOnlyRideCategoryOptions = kRideCategoryOptions
    .where((o) => kWomenOnlyRideCategoryIds.contains(o.id))
    .toList(growable: false);

/// Ride classes that only serve intracity trips — bike (zip) and
/// rickshaw (trio) never take intercity bookings, so the composer
/// hides the Intercity chip for them.
const kIntracityOnlyRideCategoryIds = <String>{'zip', 'trio'};

/// Move (cargo) categories that only serve intracity shipments —
/// two-wheelers and loader rickshaws stay inside the city; every
/// other logistics category can run both intracity and intercity.
const kIntracityOnlyMoveCategoryIds = <String>{
  'bikes',
  'three_wheeler',
  'move_loader',
};

/// Freight-family move categories — the "Air, Rail & Sea Freight"
/// group splits into per-mode request categories so each booking
/// prices and dispatches on the real mode.
const kFreightMoveCategoryIds = <String>{
  'freight',
  'freight_air',
  'freight_rail',
  'freight_sea',
};

/// Ora Move — canonical cargo request categories for `serviceType ==
/// 'move'`. These mirror the Logistics hub grid (catalogue_v1.json
/// `logistics` section) one-to-one: the id is sent verbatim as the ride
/// `category` — the pricing key and the value the backend accepts
/// (MOVE_REQUEST_GROUPS) for dispatch matching and the partner offer
/// gate.
const kMoveCategoryOptions = <RideCategoryOption>[
  RideCategoryOption(
    id: 'bikes',
    name: 'Bikes & Two-Wheelers',
    blurb: 'Documents & small parcels',
    icon: Icons.two_wheeler_rounded,
  ),
  RideCategoryOption(
    id: 'three_wheeler',
    name: 'Three-Wheeler',
    blurb: 'Loaders for local goods',
    icon: Icons.electric_rickshaw,
  ),
  RideCategoryOption(
    id: 'pickups',
    name: 'Pickups & Light Commercial',
    blurb: 'Furniture, appliances, shop stock',
    icon: Icons.local_shipping_outlined,
  ),
  RideCategoryOption(
    id: 'vans',
    name: 'Vans & Mini Trucks',
    blurb: 'Covered and temperature-controlled',
    icon: Icons.airport_shuttle_rounded,
  ),
  RideCategoryOption(
    id: 'trucks',
    name: 'Medium & Heavy Trucks',
    blurb: 'Bulk goods and long hauls',
    icon: Icons.local_shipping_rounded,
  ),
  RideCategoryOption(
    id: 'trailers',
    name: 'Trailers & Container Transport',
    blurb: 'Containers, port and industrial cargo',
    icon: Icons.local_shipping_rounded,
  ),
  RideCategoryOption(
    id: 'specialized',
    name: 'Specialized Vehicles & Machinery',
    blurb: 'Construction, towing and special cargo',
    icon: Icons.precision_manufacturing_outlined,
  ),
  RideCategoryOption(
    id: 'freight',
    name: 'Air, Rail & Sea Freight',
    blurb: 'National and international freight',
    icon: Icons.flight_takeoff_rounded,
  ),
  RideCategoryOption(
    id: 'freight_air',
    name: 'Air Freight',
    blurb: 'Airport-to-airport cargo',
    icon: Icons.flight_takeoff_rounded,
  ),
  RideCategoryOption(
    id: 'freight_rail',
    name: 'Rail Freight',
    blurb: 'Cargo train consignments',
    icon: Icons.train_rounded,
  ),
  RideCategoryOption(
    id: 'freight_sea',
    name: 'Sea Freight',
    blurb: 'Port-to-port shipments',
    icon: Icons.directions_boat_rounded,
  ),
];

/// Legacy `move_*` cargo classes — rides created before tile-level
/// pricing still carry them; the backend accepts them for existing
/// records and older clients. Kept resolvable for display/draft restore
/// and driver-side filters, never offered as new selections.
const kLegacyMoveCategoryOptions = <RideCategoryOption>[
  RideCategoryOption(
    id: 'move_loader',
    name: 'Loader',
    blurb: '3-wheeler cargo rickshaw',
    icon: Icons.electric_rickshaw,
  ),
  RideCategoryOption(
    id: 'move_pickup',
    name: 'Pickup',
    blurb: 'Small truck for goods',
    icon: Icons.local_shipping_outlined,
  ),
  RideCategoryOption(
    id: 'move_van',
    name: 'Van',
    blurb: 'Enclosed cargo van',
    icon: Icons.airport_shuttle_rounded,
  ),
  RideCategoryOption(
    id: 'move_truck',
    name: 'Truck',
    blurb: 'Large & heavy loads',
    icon: Icons.local_shipping_rounded,
  ),
];

/// Every move category id the backend accepts — granular group ids plus
/// the legacy `move_*` classes.
bool isMoveCategoryId(String id) =>
    kMoveCategoryOptions.any((o) => o.id == id) ||
    kLegacyMoveCategoryOptions.any((o) => o.id == id);

/// Move option/category id → backend `category`. Granular group ids ARE
/// the category now; legacy `move_*` ids pass through unchanged. Returns
/// null for anything else (fail closed — never remap unknown ids).
String? moveCategoryIdForOption(String? optionId) =>
    (optionId != null && isMoveCategoryId(optionId)) ? optionId : null;

/// Ora Move — catalogue vehicle group → backend `category`. Every hub tile
/// id is itself the pricing key (tile-level pricing); legacy `move_*` class
/// ids stay valid for older app builds.
const kMoveCategoryByVehicleGroup = <String, String>{
  'bikes': 'bikes',
  'three_wheeler': 'three_wheeler',
  'pickups': 'pickups',
  'vans': 'vans',
  'trucks': 'trucks',
  'trailers': 'trailers',
  'specialized': 'specialized',
  'freight': 'freight',
  'freight_air': 'freight_air',
  'freight_rail': 'freight_rail',
  'freight_sea': 'freight_sea',
  'move_loader': 'move_loader',
  'move_pickup': 'move_pickup',
  'move_van': 'move_van',
  'move_truck': 'move_truck',
};

RideCategoryOption? rideCategoryById(String? id) {
  if (id == null) return null;
  for (final c in kRideCategoryOptions) {
    if (c.id == id) return c;
  }
  return null;
}

RideCategoryOption? moveCategoryById(String? id) {
  if (id == null) return null;
  for (final c in kMoveCategoryOptions) {
    if (c.id == id) return c;
  }
  for (final c in kLegacyMoveCategoryOptions) {
    if (c.id == id) return c;
  }
  return null;
}

/// Lookup across both option sets (deep-link seeds, driver-side filters).
RideCategoryOption? anyCategoryById(String? id) =>
    rideCategoryById(id) ?? moveCategoryById(id);
