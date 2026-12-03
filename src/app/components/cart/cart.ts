import { DecimalPipe } from '@angular/common';
import { Component, EventEmitter, Output, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ALL_GRADES, RATIO_LEVEL_PRESETS } from '../../models/model';
import { CatalogueService } from '../../services/catalogue-service';
import type { RatioDialogResult } from '../ratio-dialog/ratio-dialog';

@Component({
  selector: 'app-cart',
  imports: [
    DecimalPipe,
    FormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatSelectModule,
    MatSnackBarModule,
  ],
  templateUrl: './cart.html',
  styleUrl: './cart.scss',
})
export class Cart {
  readonly store = inject(CatalogueService);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);

  @Output() readonly goToCatalogue = new EventEmitter<void>();

  readonly grades = ALL_GRADES;
  readonly presets = RATIO_LEVEL_PRESETS;

  get selectedPresetId(): string {
    const current = this.store.levels().join('+');
    const match = this.presets.find((p) => p.keys.join('+') === current);
    return match ? match.id : 'CUSTOM';
  }

  onPresetChange(presetId: string): void {
    const match = this.presets.find((p) => p.id === presetId);
    if (match) {
      this.store.setRatioLevels(match.keys);
    }
  }

  async openRatioDialog(): Promise<void> {
    if (this.store.cartCount() === 0) return;

    const { RatioDialog } = await import('../ratio-dialog/ratio-dialog');
    const ref = this.dialog.open<typeof RatioDialog.prototype, unknown, RatioDialogResult>(
      RatioDialog,
      {
        width: '780px',
        maxWidth: '95vw',
        autoFocus: false,
      },
    );

    ref.afterClosed().subscribe((result) => {
      if (result?.applied) {
        this.snack.open(
          `Applied grade-wise ratios to ${result.updatedCount} cart item(s).`,
          'OK',
          { duration: 3000 },
        );
      }
    });
  }
}
