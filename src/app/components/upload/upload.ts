import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { CatalogueService } from '../../services/catalogue-service';

@Component({
  selector: 'app-upload',
  imports: [MatButtonModule, MatIconModule, MatSnackBarModule],
  templateUrl: './upload.html',
  styleUrl: './upload.scss',
})
export class Upload {
  readonly store = inject(CatalogueService);
  private readonly snack = inject(MatSnackBar);

  @Output() readonly catalogueLoaded = new EventEmitter<void>();

  readonly loading = signal(false);

  onFileChosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      void this.readFile(file);
    }
    input.value = '';
  }

  async readFile(file: File): Promise<void> {
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      this.snack.open('Please select a valid .xlsx Excel file.', 'OK', { duration: 3000 });
      return;
    }

    this.loading.set(true);
    try {
      await this.store.loadExcel(file);
      this.snack.open(
        `Loaded ${this.store.products().length} products from ${file.name}.`,
        'OK',
        { duration: 3000 },
      );
      this.catalogueLoaded.emit();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to read the Excel file.';
      this.snack.open(msg, 'OK', { duration: 4000 });
    } finally {
      this.loading.set(false);
    }
  }
}
