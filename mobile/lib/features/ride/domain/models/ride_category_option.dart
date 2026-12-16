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

/// Ora Move — canonical cargo request categories for `serviceType ==
/// 'move'`. The id is sent verbatim as the ride `category`; these are the
/// catalogue logistics vehicle-group ids the backend accepts
/// (MOVE_REQUEST_GROUPS) and uses for pricing, dispatch matching and the
/// partner offer gate.
const kMoveCategoryOptions = <RideCategoryOption>[
  RideCategoryOption(
    id: 'bikes',
    name: 'Bikes & Two-Wheelers',
    blurb: 'Documents & small parcels',
    icon: Icons.two_wheeler_rounded,
  ),
  RideCategoryOption(
    id: 'three_wheeler',
    name: 'Three-Wheelers',
    blurb: 'Loaders for local goods',
    icon: Icons.electric_rickshaw,
  ),
  RideCategoryOption(
    id: 'pickups',
    name: 'Pickups',
    blurb: 'Furniture, appliances, shop stock',
    icon: Icons.local_shipping_outlined,
  ),
  RideCategoryOption(
    id: 'vans',
    name: 'Vans & Mini Trucks',
    blurb: 'Enclosed cargo vans',
    icon: Icons.airport_shuttle_rounded,
  ),
  RideCategoryOption(
    id: 'trucks',
    name: 'Medium & Heavy Trucks',
    blurb: 'Large & heavy loads',
    icon: Icons.local_shipping_rounded,
  ),
  RideCategoryOption(
    id: 'trailers',
    name: 'Trailers & Containers',
    blurb: 'Container & trailer transport',
    icon: Icons.inventory_2_outlined,
  ),
  RideCategoryOption(
    id: 'specialized',
    name: 'Specialized Vehicles',
    blurb: 'Machinery & specialist transport',
    icon: Icons.precision_manufacturing,
  ),
  RideCategoryOption(
    id: 'freight',
    name: 'Air/Rail & Sea Freight',
    blurb: 'Long-haul freight modes',
    icon: Icons.public,
  ),
];

/// Legacy `move_*` cargo classes — still accepted by the backend for
/// existing records and older clients, resolved for display/draft
/// restore but never offered as new selections.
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
