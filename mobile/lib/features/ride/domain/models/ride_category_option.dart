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

/// Ora Move — cargo vehicle classes for `serviceType == 'move'`. The id is
/// sent as the ride `category`; backend validates membership in MOVE_VEHICLES
/// and uses it for pricing, dispatch matching and the driver offer gate.
const kMoveCategoryOptions = <RideCategoryOption>[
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

/// Ora Move — catalogue vehicle group → cargo vehicle class. Covers every
/// group rendered by the Logistics hub (catalogue_v1.json `logistics`
/// section). Hub tiles deep-link the group id; the request composer maps it
/// to the backend MOVE_VEHICLES class that drives pricing, dispatch
/// matching and the driver offer gate.
const kMoveCategoryByVehicleGroup = <String, String>{
  'bikes': 'move_loader',
  'three_wheeler': 'move_loader',
  'pickups': 'move_pickup',
  'vans': 'move_van',
  'trucks': 'move_truck',
  'trailers': 'move_truck',
  'specialized': 'move_truck',
  'freight': 'move_truck',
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
  return null;
}

/// Lookup across both option sets (deep-link seeds, driver-side filters).
RideCategoryOption? anyCategoryById(String? id) =>
    rideCategoryById(id) ?? moveCategoryById(id);
