import admin from 'firebase-admin';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
admin.initializeApp({ projectId: 'oraapp-a9be5' });

const fs = admin.firestore();
const today = new Date().toISOString().slice(0, 10);
const nextYear = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10);

async function seedVendor(uid: string, kind: string, name: string) {
  await fs.doc(`users/${uid}`).set({ displayName: name, role: 'passenger' });
  await fs.doc(`vendors/${uid}_${kind}`).set({
    status: 'approved', kind, ownerUid: uid, displayName: name,
  });
}

async function main() {
  const owner1 = 'seed-rental-owner-1';
  const owner2 = 'seed-rental-owner-2';
  const svcOwner = 'svc-owner-demo';
  const svcOwner2 = 'seed-svc-owner-2';

  await seedVendor(owner1, 'rental', 'Lahore Homes');
  await seedVendor(owner2, 'rental', 'Gulberg Stays');
  await seedVendor(svcOwner2, 'service', 'Quick Fix Electricians');

  await fs.doc('rentalListings/seed-rental-1').set({
    listingId: 'seed-rental-1', status: 'active', ownerUid: owner1,
    vendorId: `${owner1}_rental`,
    title: '2-Bed Family Flat, DHA Phase 5',
    categoryId: 'residential', propertyType: 'apartments_flats',
    description: 'Bright 2-bedroom apartment near DHA Phase 5 commercial. '
      + 'Lift access, dedicated parking, 24/7 security. Ideal for a small family.',
    city: 'Lahore', area: 'DHA Phase 5',
    address: 'Block C, DHA Phase 5, Lahore',
    priceMinor: 6500000, priceUnit: 'month',
    maxGuests: 4, bedrooms: 2,
    amenities: ['Parking', 'Lift', 'Security', 'Backup power'],
    rules: ['No parties', 'Family preferred'],
    images: [], coverThumb: null,
    availableFrom: today, availableTo: nextYear,
    contactNumber: '+923001112233',
    ratingAvg: 4.6, ratingCount: 12,
    searchTokens: ['dha', 'flat', 'apartment', 'lahore', '2 bed'],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });

  await fs.doc('rentalListings/seed-rental-2').set({
    listingId: 'seed-rental-2', status: 'active', ownerUid: owner2,
    vendorId: `${owner2}_rental`,
    title: 'Private Room with Attached Bath, Gulberg',
    categoryId: 'residential', propertyType: 'rooms_shared_rooms',
    description: 'Furnished private room in a quiet Gulberg house. '
      + 'Attached bathroom, shared kitchen, Wi-Fi included.',
    city: 'Lahore', area: 'Gulberg III',
    address: 'Street 12, Gulberg III, Lahore',
    priceMinor: 2500000, priceUnit: 'month',
    maxGuests: 2, bedrooms: 1,
    amenities: ['Wi-Fi', 'Furnished', 'Kitchen access'],
    rules: ['No smoking', 'Guests by permission'],
    images: [], coverThumb: null,
    availableFrom: today, availableTo: nextYear,
    contactNumber: '+923001112233',
    ratingAvg: 4.2, ratingCount: 5,
    searchTokens: ['room', 'gulberg', 'furnished', 'shared'],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });

  await fs.doc('serviceListings/seed-svc-2').set({
    listingId: 'seed-svc-2', status: 'active', ownerUid: svcOwner2,
    vendorId: `${svcOwner2}_service`,
    title: 'Electrical wiring & fan installation',
    city: 'Lahore', categoryId: 'home_repair', subcategoryId: 'electrical',
    description: 'Complete home wiring, fan and switch installation, '
      + 'MCB/breaker replacement. Certified electricians, same-day visits.',
    priceMinor: 180000, ratingAvg: 4.8, ratingCount: 21,
    priceUnit: 'job',
    features: ['Same Day', 'Warranty', 'Trained Staff'],
    searchTokens: ['electrician', 'wiring', 'fan', 'switch'],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });

  console.log('seeded 2 rentals + 1 service (AC listing already exists = 2 services total)');
}
main();
