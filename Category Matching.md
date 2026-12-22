# ORA — Category Matching Reference

Single source of truth: `backend/auth-service/src/rides/vehicle_matching.ts`


## 1. Rides — driver class → passenger request category

Passenger picks a vehicle class; only drivers of the mapped classes may see,
be invited to, offer on, or be assigned the request.

| Passenger request | Driver classes allowed |
|---|---|
| **Zip** (bike) | Zip |
| **Trio** (rickshaw) | Trio |
| **Easy** (compact car) | Easy, Breeze |
| **Breeze** (AC) | Breeze, Premium |
| **Premium** | Premium, Breeze |
| **Executive** (business) | Executive |


| courierVehicle | Driver categories that qualify |
|---|---|
| `bike` | zip |
| `rickshaw` | trio |
| `car` | easy, breeze, premium, executive (+ legacy: business, six_seater, seven_seater, van, bus) |

When `courierVehicle` is absent, courier requests follow the normal driver
pool behavior.

## 3. Logistics (Move Cargo) — partner class → request category


| Partner class (registration label) | Serves request categories |
|---|---|
| Bikes & Two-Wheelers | Bikes & Two-Wheelers, Three-Wheelers |
| Three-Wheelers | Bikes & Two-Wheelers, Three-Wheelers |
| Pickup & Light Container | Pickup & Light Container, Three-Wheelers |
| Vans & Mini Trucks | Vans & Mini Trucks, Pickup & Light Container |
| Medium & Heavy Trucks | Medium & Heavy Trucks, Vans & Mini Trucks, Pickup & Light Container |
| Trailers & Containers | Trailers & Containers, Medium & Heavy Trucks, Vans & Mini Trucks, Pickup & Light Container |
| Specialized Vehicles | Specialized Vehicles only |
| Air/Rail & Sea Freight | Freight only |





### Extra rules for move requests

- **Cargo capacity**: `cargo.weightKg` must be ≤ partner's verified
  `capacityKg`/`loadCapacity` at discovery, offer, and acceptance.
- **Trailer cap**: Trailers & Containers partners max **4 active jobs**
  (atomic, enforced inside the acceptance transaction; released on
  terminal state).
- **Legacy `move_*` categories** resolve to request groups, then intersect
  this matrix (e.g. `move_loader` → bikes+three_wheeler groups).
- **Pricing**: granular tile ids route through `moveVehicleClass()` →
  `move_*` pricing rules; customer-facing category is preserved.

## 4. Service isolation

- `serviceType=ride` → approved **drivers** only (class matrix above).
- `serviceType=courier|buy_deliver|intercity` → approved **drivers** only
  (courier adds the vehicle-class gate when specified).
- `serviceType=move` → approved **logistics partners** only.
- Partners never see ride/courier requests; drivers never see move requests.
