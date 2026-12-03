export type Grade = 'A' | 'B' | 'C' | 'D';

export const ALL_GRADES: readonly Grade[] = ['A', 'B', 'C', 'D'];

export const RATIO_ATTRIBUTE_KEYS = [
  'Brick',
  'Category',
  'Neck',
  'Sleeve',
  'Collar',
  'Fit',
  'Pattern',
  'Occasion',
  'Brand',
] as const;

export interface RatioLevelPreset {
  id: string;
  label: string;
  keys: string[];
}

export const RATIO_LEVEL_PRESETS: readonly RatioLevelPreset[] = [
  { id: 'Brick', label: 'Brick', keys: ['Brick'] },
  { id: 'Category', label: 'Category', keys: ['Category'] },
  { id: 'Brick+Neck', label: 'Brick + Neck', keys: ['Brick', 'Neck'] },
  { id: 'Brick+Sleeve', label: 'Brick + Sleeve', keys: ['Brick', 'Sleeve'] },
  { id: 'Category+Brick', label: 'Category + Brick', keys: ['Category', 'Brick'] },
  { id: 'Brick+Neck+Sleeve', label: 'Brick + Neck + Sleeve', keys: ['Brick', 'Neck', 'Sleeve'] },
];

export interface Product {
  styleCode: string;
  name: string;
  description: string;
  brand: string;
  colour: string;
  colourHex: string;
  mrp: number;
  currency: string;
  sizes: string[];
  defaultGrade: Grade | '';
  attrs: Record<string, string>;
}

export interface CartItem {
  product: Product;
  grade: Grade | '';
  qty: Record<string, number>;
  sets: number;
}

export interface RatioGradeRow {
  grade: Grade;
  values: Record<string, number>;
}

export interface RatioGroup {
  key: string;
  attrs: { key: string; value: string }[];
  sizes: string[];
  rows: RatioGradeRow[];
  itemCount: number;
}
