process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ projectId: 'ora-app-d8112' });
const d = await getFirestore().collection('drivers').doc('ewB1PCEFkn1qX5cmGf17X6br9Svs').get();
console.log('availabilityState:', d.data()?.availabilityState);
