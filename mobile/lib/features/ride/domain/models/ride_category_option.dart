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
];

/// Ora Move — logistics tiles for `serviceType == 'move'`. These mirror the
/// Logistics hub grid (catalogue_v1.json `logistics` section) one-to-one:
/// the tile id is sent as the ride `category` and is the pricing key; the
/// backend resolves it to a cargo vehicle class for dispatch matching and
/// the driver offer gate.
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
];

/// Legacy cargo vehicle classes — rides created before tile-level pricing
/// still carry `move_*` categories; keep them resolvable for display and
/// driver-side filters.
const kMoveLegacyCategoryOptions = <RideCategoryOption>[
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
  for (final c in kMoveLegacyCategoryOptions) {
    if (c.id == id) return c;
  }
  return null;
}

/// Lookup across both option sets (deep-link seeds, driver-side filters).
RideCategoryOption? anyCategoryById(String? id) =>
    rideCategoryById(id) ?? moveCategoryById(id);
