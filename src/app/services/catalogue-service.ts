import { Injectable, computed, signal } from '@angular/core';
import {
  ALL_GRADES,
  CartItem,
  Grade,
  Product,
  RATIO_ATTRIBUTE_KEYS,
  RatioGroup,
} from '../models/model';

const SIZE_ORDER: Record<string, number> = {
  XXS: 1,
  XS: 2,
  S: 3,
  M: 4,
  L: 5,
  XL: 6,
  XXL: 7,
  '2XL': 7,
  XXXL: 8,
  '3XL': 8,
  '4XL': 9,
  '5XL': 10,
};

export function sortSizes(sizes: string[]): string[] {
  return [...sizes].sort((a, b) => {
    const upperA = a.trim().toUpperCase();
    const upperB = b.trim().toUpperCase();

    const rankA = SIZE_ORDER[upperA];
    const rankB = SIZE_ORDER[upperB];
    if (rankA !== undefined && rankB !== undefined) return rankA - rankB;
    if (rankA !== undefined) return -1;
    if (rankB !== undefined) return 1;

    const numA = parseFloat(upperA);
    const numB = parseFloat(upperB);
    if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
      return numA - numB;
    }

    return upperA.localeCompare(upperB);
  });
}

function normalizeGrade(value: unknown): Grade | '' {
  const clean = String(value ?? '').trim().toUpperCase();
  return (ALL_GRADES as readonly string[]).includes(clean) ? (clean as Grade) : '';
}

function readField(row: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const val = row[key];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return String(val).trim();
    }
  }
  return '';
}

@Injectable({ providedIn: 'root' })
export class CatalogueService {
  readonly products = signal<Product[]>([]);
  readonly loadedFileName = signal<string>('');
  readonly cart = signal<CartItem[]>([]);
  readonly levels = signal<string[]>(['Brick']);

  private ratios: Record<string, Record<string, number>> = {};

  readonly availableAttributes = computed<string[]>(() => {
    const list = this.products();
    if (list.length === 0) return ['Brick', 'Category', 'Neck', 'Sleeve'];

    const populated = RATIO_ATTRIBUTE_KEYS.filter((key) =>
      list.some((p) => Boolean(p.attrs[key]?.trim())),
    );
    return populated.length > 0 ? [...populated] : ['Brick', 'Category', 'Neck', 'Sleeve'];
  });

  readonly cartCount = computed(() => this.cart().length);

  readonly cartTotalQuantity = computed(() =>
    this.cart().reduce((sum, item) => sum + this.getItemTotal(item), 0),
  );

  readonly cartTotalAmount = computed(() =>
    this.cart().reduce((sum, item) => sum + this.getItemTotal(item) * item.product.mrp, 0),
  );

  readonly unassignedGradeCount = computed(
    () => this.cart().filter((item) => !item.grade).length,
  );

  readonly gradeCounts = computed<Record<Grade, number>>(() => {
    const counts: Record<Grade, number> = { A: 0, B: 0, C: 0, D: 0 };
    for (const item of this.cart()) {
      if (item.grade) counts[item.grade]++;
    }
    return counts;
  });

  async loadExcel(file: File): Promise<void> {
    const buffer = await file.arrayBuffer();
    await this.loadFromBuffer(buffer, file.name);
  }

  async loadFromBuffer(buffer: ArrayBuffer, fileName = 'catalogue.xlsx'): Promise<void> {
    const XLSX = await import('xlsx');
    const workbook = XLSX.read(buffer);
    if (!workbook.SheetNames.length) {
      throw new Error('The Excel file does not contain any sheets.');
    }

    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    if (rows.length === 0) {
      throw new Error('The uploaded Excel sheet is empty.');
    }

    const productMap = new Map<string, Product>();

    for (const row of rows) {
      const styleCode = readField(row, 'Style_Code', 'Style Code', 'Product_Code', 'SKU');
      if (!styleCode) continue;

      if (!productMap.has(styleCode)) {
        const mrpRaw = Number(row['MRP'] ?? row['Price'] ?? 0);
        productMap.set(styleCode, {
          styleCode,
          name: readField(row, 'Style_Name', 'Product_Name', 'Name') || styleCode,
          description: readField(row, 'Style_Description', 'Description'),
          brand: readField(row, 'Brand_Name', 'Brand'),
          colour: readField(row, 'Vendor_Colour_Name', 'IK_Colour_Name', 'Colour', 'Color'),
          colourHex: readField(row, 'IK_Colour_Code', 'Colour_Code', 'Color_Code'),
          mrp: Number.isFinite(mrpRaw) ? mrpRaw : 0,
          currency: readField(row, 'Currency') || 'INR',
          sizes: [],
          defaultGrade: normalizeGrade(row['Grade'] ?? row['grade']),
          attrs: {
            Brick: readField(row, 'Brick'),
            Category: readField(row, 'Category'),
            Neck: readField(row, 'Neck'),
            Sleeve: readField(row, 'Sleeve'),
            Collar: readField(row, 'Collar'),
            Fit: readField(row, 'Fit'),
            Pattern: readField(row, 'Pattern'),
            Occasion: readField(row, 'Occasion'),
            Brand: readField(row, 'Brand_Name', 'Brand'),
          },
        });
      }

      const size = readField(row, 'Size_Code', 'Size', 'Size_Name');
      const product = productMap.get(styleCode)!;
      if (size && !product.sizes.includes(size)) {
        product.sizes.push(size);
      }
    }

    if (productMap.size === 0) {
      throw new Error('No valid products found. Ensure Style_Code and Size_Code columns exist.');
    }

    for (const product of productMap.values()) {
      product.sizes = sortSizes(product.sizes);
    }

    this.products.set([...productMap.values()]);
    this.loadedFileName.set(fileName);
    this.cart.set([]);
    this.ratios = {};
  }

  isInCart(styleCode: string): boolean {
    return this.cart().some((item) => item.product.styleCode === styleCode);
  }

  addToCart(productsToAdd: Product[], overrideGrade?: Grade | ''): number {
    const newItems: CartItem[] = [];

    for (const product of productsToAdd) {
      if (this.isInCart(product.styleCode)) continue;

      const qty: Record<string, number> = {};
      for (const size of product.sizes) {
        qty[size] = 0;
      }

      newItems.push({
        product,
        grade: overrideGrade || product.defaultGrade || '',
        qty,
        sets: 1,
      });
    }

    if (newItems.length > 0) {
      this.cart.update((current) => [...current, ...newItems]);
    }
    return newItems.length;
  }

  removeFromCart(styleCode: string): void {
    this.cart.update((current) => current.filter((item) => item.product.styleCode !== styleCode));
  }

  clearCart(): void {
    this.cart.set([]);
  }

  updateItemGrade(styleCode: string, grade: Grade | ''): void {
    this.cart.update((current) =>
      current.map((item) =>
        item.product.styleCode === styleCode ? { ...item, grade } : item,
      ),
    );
  }

  updateItemQty(styleCode: string, size: string, value: number): void {
    const safeVal = Math.max(0, Math.floor(Number(value) || 0));
    this.cart.update((current) =>
      current.map((item) =>
        item.product.styleCode === styleCode
          ? { ...item, qty: { ...item.qty, [size]: safeVal } }
          : item,
      ),
    );
  }

  updateItemSets(styleCode: string, sets: number): void {
    const safeSets = Math.max(1, Math.floor(Number(sets) || 1));
    this.cart.update((current) =>
      current.map((item) =>
        item.product.styleCode === styleCode ? { ...item, sets: safeSets } : item,
      ),
    );
  }

  getItemSizeSum(item: CartItem): number {
    return Object.values(item.qty).reduce((sum, val) => sum + (Number(val) || 0), 0);
  }

  getItemTotal(item: CartItem): number {
    return this.getItemSizeSum(item) * item.sets;
  }

  setRatioLevels(levels: string[]): void {
    const valid = levels.filter((l) => l.trim().length > 0);
    this.levels.set(valid.length > 0 ? valid : ['Brick']);
  }

  getGroupKey(item: CartItem, activeLevels = this.levels()): string {
    return activeLevels.map((lvl) => item.product.attrs[lvl]?.trim() || 'N/A').join(' | ');
  }

  private getRatioStorageId(groupKey: string, grade: Grade, activeLevels = this.levels()): string {
    return `${activeLevels.join('+')}::${groupKey}::${grade}`;
  }

  buildGroups(activeLevels = this.levels()): RatioGroup[] {
    const groupsMap = new Map<string, RatioGroup>();
    const gradesInGroup = new Map<string, Set<Grade>>();

    for (const item of this.cart()) {
      if (!item.grade) continue;

      const key = this.getGroupKey(item, activeLevels);
      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          key,
          attrs: activeLevels.map((lvl) => ({
            key: lvl,
            value: item.product.attrs[lvl]?.trim() || 'N/A',
          })),
          sizes: [],
          rows: [],
          itemCount: 0,
        });
        gradesInGroup.set(key, new Set<Grade>());
      }

      const group = groupsMap.get(key)!;
      group.itemCount++;
      gradesInGroup.get(key)!.add(item.grade);

      for (const size of item.product.sizes) {
        if (!group.sizes.includes(size)) {
          group.sizes.push(size);
        }
      }
    }

    for (const group of groupsMap.values()) {
      group.sizes = sortSizes(group.sizes);
      const presentGrades = ALL_GRADES.filter((g) => gradesInGroup.get(group.key)!.has(g));

      for (const grade of presentGrades) {
        const id = this.getRatioStorageId(group.key, grade, activeLevels);
        const saved = this.ratios[id] ?? {};
        const values: Record<string, number> = {};

        for (const size of group.sizes) {
          values[size] = saved[size] ?? 0;
        }

        group.rows.push({ grade, values });
      }
    }

    return [...groupsMap.values()];
  }

  applyGroups(groups: RatioGroup[], activeLevels = this.levels()): number {
    for (const group of groups) {
      for (const row of group.rows) {
        const id = this.getRatioStorageId(group.key, row.grade, activeLevels);
        this.ratios[id] = { ...row.values };
      }
    }

    let updatedCount = 0;

    this.cart.update((current) =>
      current.map((item) => {
        if (!item.grade) return item;

        const id = this.getRatioStorageId(
          this.getGroupKey(item, activeLevels),
          item.grade,
          activeLevels,
        );
        const ratio = this.ratios[id];
        if (!ratio) return item;

        const nextQty: Record<string, number> = { ...item.qty };
        for (const size of item.product.sizes) {
          nextQty[size] = Math.max(0, Math.floor(Number(ratio[size]) || 0));
        }
        updatedCount++;
        return { ...item, qty: nextQty };
      }),
    );

    return updatedCount;
  }

  resetSavedRatiosForLevels(activeLevels = this.levels()): void {
    const prefix = `${activeLevels.join('+')}::`;
    for (const id of Object.keys(this.ratios)) {
      if (id.startsWith(prefix)) {
        for (const size of Object.keys(this.ratios[id])) {
          this.ratios[id][size] = 0;
        }
      }
    }
  }
}
