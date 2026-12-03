import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Cart } from './components/cart/cart';
import { Catalogue } from './components/catalogue/catalogue';
import { Upload } from './components/upload/upload';
import { CatalogueService } from './services/catalogue-service';

@Component({
  selector: 'app-root',
  imports: [MatButtonModule, MatIconModule, Upload, Catalogue, Cart],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  readonly store = inject(CatalogueService);
  readonly activeTab = signal<'catalogue' | 'cart'>('catalogue');

  openCatalogueTab(): void {
    this.activeTab.set('catalogue');
  }

  openCartTab(): void {
    this.activeTab.set('cart');
  }
}
