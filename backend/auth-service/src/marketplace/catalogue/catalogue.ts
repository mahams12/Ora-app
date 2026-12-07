/**
 * Marketplace catalogue contract — server-side mirror of
 * mobile/assets/marketplace/catalogue_v1.json. The bundled file is the
 * single source of truth; it is vendored here so app, backend and admin
 * validate identical category/subcategory IDs (contract-tested).
 */
import catalogueData from './catalogue_v1.json';

export interface CatalogueSubcategory {
  id: string;
  name: string;
  keywords: string[];
  image: string;
}

export interface CatalogueCategory {
  id: string;
  name: string;
  image: string;
  blurb: string;
  types: CatalogueSubcategory[];
}

export interface RentalCatalogueSub {
  categoryId: string;
  categoryName: string;
  sub: CatalogueSubcategory;
}

interface CatalogueSection {
  id: string;
  name: string;
  image: string;
  blurb: string;
  subcategories: { id: string; name: string; keywords?: string[]; image?: string }[];
}

function toSection(raw: CatalogueSection[]): CatalogueCategory[] {
  return raw.map((c) => ({
    id: c.id,
    name: c.name,
    image: c.image,
    blurb: c.blurb,
    types: (c.subcategories ?? []).map((t) => ({
      id: t.id,
      name: t.name,
      keywords: t.keywords ?? [],
      image: t.image ?? '',
    })),
  }));
}

const rentalCategories: CatalogueCategory[] = toSection(
  catalogueData.rental as CatalogueSection[],
);
const subIndex = new Map<string, RentalCatalogueSub>();
for (const cat of rentalCategories) {
  for (const sub of cat.types) {
    subIndex.set(sub.id, { categoryId: cat.id, categoryName: cat.name, sub });
  }
}

export function rentalCatalogue(): CatalogueCategory[] {
  return rentalCategories;
}

export function rentalCatalogueVersion(): number {
  return catalogueData.version;
}

/** Resolve a subcategory (propertyType) id → parent category, or null. */
export function lookupRentalSubcategory(propertyType: string): RentalCatalogueSub | null {
  return subIndex.get(propertyType) ?? null;
}

export function isRentalCategory(id: string): boolean {
  return rentalCategories.some((c) => c.id === id);
}
