import { Component, EventEmitter, Output, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Product } from '../../models/model';
import { CatalogueService } from '../../services/catalogue-service';

@Component({
  selector: 'app-catalogue',
  imports: [
    FormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    MatSnackBarModule,
  ],
  templateUrl: './catalogue.html',
  styleUrl: './catalogue.scss',
})
export class Catalogue {
  readonly store = inject(CatalogueService);
  private readonly snack = inject(MatSnackBar);

  @Output() readonly goToCart = new EventEmitter<void>();

  readonly searchText = signal('');
  readonly selectedCategory = signal('');
  readonly selectedBrick = signal('');
  readonly selectedStyleCodes = signal<Set<string>>(new Set());

  readonly pageIndex = signal(0);
  readonly pageSize = signal(12);

  readonly categories = computed(() => this.uniqueAttrValues('Category'));
  readonly bricks = computed(() => this.uniqueAttrValues('Brick'));

  readonly filteredProducts = computed<Product[]>(() => {
    const query = this.searchText().trim().toLowerCase();
    const category = this.selectedCategory();
    const brick = this.selectedBrick();

    return this.store.products().filter((p) => {
      if (category && p.attrs['Category'] !== category) return false;
      if (brick && p.attrs['Brick'] !== brick) return false;
      if (!query) return true;

      return (
        p.name.toLowerCase().includes(query) ||
        p.styleCode.toLowerCase().includes(query) ||
        p.colour.toLowerCase().includes(query) ||
        (p.attrs['Brick'] ?? '').toLowerCase().includes(query)
      );
    });
  });

  readonly pagedProducts = computed<Product[]>(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.filteredProducts().slice(start, start + this.pageSize());
  });

  readonly allVisibleSelected = computed(() => {
    const visible = this.pagedProducts();
    if (visible.length === 0) return false;
    const selected = this.selectedStyleCodes();
    return visible.every((p) => selected.has(p.styleCode));
  });

  readonly someVisibleSelected = computed(() => {
    const visible = this.pagedProducts();
    const selected = this.selectedStyleCodes();
    const count = visible.filter((p) => selected.has(p.styleCode)).length;
    return count > 0 && count < visible.length;
  });

  private uniqueAttrValues(attr: string): string[] {
    const set = new Set<string>();
    for (const p of this.store.products()) {
      const val = p.attrs[attr]?.trim();
      if (val) set.add(val);
    }
    return [...set].sort();
  }

  onSearchChange(value: string): void {
    this.searchText.set(value);
    this.pageIndex.set(0);
  }

  onCategoryChange(value: string): void {
    this.selectedCategory.set(value);
    this.pageIndex.set(0);
  }

  onBrickChange(value: string): void {
    this.selectedBrick.set(value);
    this.pageIndex.set(0);
  }

  clearFilters(): void {
    this.searchText.set('');
    this.selectedCategory.set('');
    this.selectedBrick.set('');
    this.pageIndex.set(0);
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  isSelected(styleCode: string): boolean {
    return this.selectedStyleCodes().has(styleCode);
  }

  toggleSelection(styleCode: string, checked: boolean): void {
    this.selectedStyleCodes.update((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(styleCode);
      } else {
        next.delete(styleCode);
      }
      return next;
    });
  }

  toggleAllVisible(checked: boolean): void {
    this.selectedStyleCodes.update((prev) => {
      const next = new Set(prev);
      for (const p of this.pagedProducts()) {
        if (checked) {
          next.add(p.styleCode);
        } else {
          next.delete(p.styleCode);
        }
      }
      return next;
    });
  }

  addSelectedToCart(): void {
    const selected = this.selectedStyleCodes();
    const products = this.store.products().filter((p) => selected.has(p.styleCode));
    if (products.length === 0) return;

    const added = this.store.addToCart(products);
    this.selectedStyleCodes.set(new Set());

    if (added > 0) {
      this.snack
        .open(`Added ${added} product(s) to cart.`, 'View Cart', { duration: 3000 })
        .onAction()
        .subscribe(() => this.goToCart.emit());
    } else {
      this.snack.open('Selected products are already in the cart.', 'OK', { duration: 2500 });
    }
  }

  addSingleToCart(product: Product): void {
    const added = this.store.addToCart([product]);
    if (added > 0) {
      this.snack.open(`Added ${product.name} to cart.`, 'OK', { duration: 2000 });
    }
  }
}
