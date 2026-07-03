export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  oldPrice?: number;
  stock: number;
  rating: number;
  badges: string[];
  description: string;
  shortTip: string;
  specs: Record<string, string>;
  useCases: string[];
  pros: string[];
  considerations: string[];
  advisorReason: string;
  image: string;
  colorAccent: string;
  recommendedUse: string;
  mainFeature: string;
  bestFor: string;
}
