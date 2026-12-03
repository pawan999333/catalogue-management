import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { RATIO_LEVEL_PRESETS, RatioGroup } from '../../models/model';
import { CatalogueService } from '../../services/catalogue-service';

export interface RatioDialogResult {
  applied: boolean;
  updatedCount: number;
}

@Component({
  selector: 'app-ratio-dialog',
  imports: [
    FormsModule,
    MatButtonModule,
    MatDialogModule,
    MatExpansionModule,
    MatFormFieldModule,
    MatIconModule,
    MatSelectModule,
  ],
  templateUrl: './ratio-dialog.html',
  styleUrl: './ratio-dialog.scss',
})
export class RatioDialog {
  readonly store = inject(CatalogueService);
  private readonly dialogRef = inject(MatDialogRef<RatioDialog, RatioDialogResult>);

  readonly presets = RATIO_LEVEL_PRESETS;
  readonly selectedLevels = signal<string[]>([...this.store.levels()]);
  readonly groups = signal<RatioGroup[]>([]);

  constructor() {
    this.rebuildGroups();
  }

  get selectedPresetId(): string {
    const current = this.selectedLevels().join('+');
    const match = this.presets.find((p) => p.keys.join('+') === current);
    return match ? match.id : 'CUSTOM';
  }

  onPresetChange(presetId: string): void {
    const match = this.presets.find((p) => p.id === presetId);
    if (!match) return;

    this.selectedLevels.set([...match.keys]);
    this.store.setRatioLevels(match.keys);
    this.rebuildGroups();
  }

  toggleAttribute(attr: string): void {
    const current = this.selectedLevels();
    const exists = current.includes(attr);
    if (exists && current.length === 1) return;

    const next = exists ? current.filter((a) => a !== attr) : [...current, attr];
    this.selectedLevels.set(next);
    this.store.setRatioLevels(next);
    this.rebuildGroups();
  }

  isAttributeActive(attr: string): boolean {
    return this.selectedLevels().includes(attr);
  }

  rebuildGroups(): void {
    this.groups.set(this.store.buildGroups(this.selectedLevels()));
  }

  rowSum(values: Record<string, number>): number {
    return Object.values(values).reduce((sum, val) => sum + (Number(val) || 0), 0);
  }

  onValueChange(values: Record<string, number>, size: string, raw: number): void {
    values[size] = Math.max(0, Math.floor(Number(raw) || 0));
  }

  resetRatio(): void {
    this.store.resetSavedRatiosForLevels(this.selectedLevels());
    this.groups.update((list) =>
      list.map((group) => ({
        ...group,
        rows: group.rows.map((row) => {
          const zeroed: Record<string, number> = {};
          for (const size of group.sizes) {
            zeroed[size] = 0;
          }
          return { ...row, values: zeroed };
        }),
      })),
    );
  }

  setRatio(): void {
    const updatedCount = this.store.applyGroups(this.groups(), this.selectedLevels());
    this.dialogRef.close({ applied: true, updatedCount });
  }

  close(): void {
    this.dialogRef.close({ applied: false, updatedCount: 0 });
  }
}
