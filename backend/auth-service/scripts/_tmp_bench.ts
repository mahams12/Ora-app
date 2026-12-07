/* Baseline benchmark — measures per-request cost precisely; scale math is analytic. */
import { memoryDb } from '../src/__tests__/helpers/memory_db';
import { listPublishedListings, getPublishedListing, toBrowseSummary } from '../src/marketplace/listings';
import { performance } from 'perf_hooks';

function synthPhoto(kb: number, seed: number): string {
  const bytes = kb * 1024;
  const b64len = Math.ceil((bytes / 3) * 4);
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let s = '';
  let i = seed;
  while (s.length < b64len) {
    i = (i * 1103515245 + 12345) & 0x7fffffff;
    s += chars[i % 64];
  }
  return 'data:image/jpeg;base64,' + s;
}

async function seed(db: any, count: number, photosPerListing: number) {
  const col = db.collection('marketplaceListings');
  for (let i = 0; i < count; i++) {
    await col.doc(`L${i}`).set({
      listingId: `L${i}`,
      vendorId: 'V1',
      type: 'service',
      categoryId: 'home',
      subcategoryId: 'cleaning',
      title: `Cleaning service ${i}`,
      description: 'A'.repeat(200),
      price: 5000,
      priceUnit: 'Per Job',
      location: 'Lahore',
      details: {},
      photos: Array.from({ length: photosPerListing }, (_, p) => synthPhoto(90, i * 7 + p)),
      coverThumb: synthPhoto(24, i * 13 + 1),
      status: 'published',
      publishedAt: new Date(Date.now() - i * 1000).toISOString(),
      createdAt: new Date().toISOString(),
      version: 1,
    });
  }
}

async function run() {
  const db = memoryDb() as any;
  await seed(db, 120, 3); // 120 listings × 3 photos × ~90KB — realistic page composition

  // Browse page of 50 (typical first page)
  const t0 = performance.now();
  const list = await listPublishedListings(db, { type: 'service', limit: 50 } as any);
  const tList = performance.now() - t0;
  const summaries = list.map((l: any) => toBrowseSummary(l));
  const browseBytes = Buffer.byteLength(JSON.stringify({ listings: summaries, nextCursor: null }));
  const perItem = browseBytes / list.length;

  // Photo-free bytes for comparison (metadata share)
  const stripped = list.map((l: any) => ({ ...l, photos: [] }));
  const metaBytes = Buffer.byteLength(JSON.stringify({ listings: stripped }));

  const det = await getPublishedListing(db, 'L0');
  const detailBytes = Buffer.byteLength(JSON.stringify(det));

  // Concurrency: 100/500 parallel browse requests — event-loop cost per request
  for (const conc of [100, 500]) {
    const t = performance.now();
    await Promise.all(
      Array.from({ length: conc }, () =>
        listPublishedListings(db, { type: 'service', limit: 50 } as any).then((l) =>
          Buffer.byteLength(JSON.stringify({ listings: l.map((x: any) => toBrowseSummary(x)) })),
        ),
      ),
    );
    const wall = performance.now() - t;
    console.log(`conc=${conc} wall=${wall.toFixed(0)}ms per-req-serialize=${(wall / conc).toFixed(2)}ms`);
  }

  console.log(`BASELINE browse50: items=${list.length} bytes=${(browseBytes / 1024 / 1024).toFixed(2)}MB perItem=${(perItem / 1024).toFixed(1)}KB metaOnly=${(metaBytes / 1024).toFixed(0)}KB query+map=${tList.toFixed(1)}ms`);
  console.log(`BASELINE detail: bytes=${(detailBytes / 1024).toFixed(0)}KB`);
  console.log(`ANALYTIC at scale: browse payload is per-PAGE not per-corpus — 1k/5k/10k listings same ${(browseBytes / 1024 / 1024).toFixed(2)}MB per 50-item page; cost driver is page size × page fetches`);
  process.exit(0);
}
run().catch((e) => { console.error(e); process.exit(1); });
