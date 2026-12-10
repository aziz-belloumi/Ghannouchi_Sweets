import { ChangeDetectionStrategy, Component, Injector, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Sweet } from '../../../core/models/api.models';
import { TndPipe } from '../../../shared/pipes/tnd.pipe';
import { PageHeaderComponent } from '../../../shared/ui/page-header.component';
import { EmptyStateComponent, LoadingComponent } from '../../../shared/ui/state-views.component';
import { ThumbComponent } from '../../../shared/ui/thumb.component';
import { SweetsStore } from '../data-access/catalog.stores';
import { SweetFormDialog } from './sweet-form.dialog';

@Component({
  selector: 'adm-sweets-page',
  imports: [
    MatIconModule,
    MatSlideToggleModule,
    MatTooltipModule,
    TndPipe,
    PageHeaderComponent,
    EmptyStateComponent,
    LoadingComponent,
    ThumbComponent
  ],
  templateUrl: './sweets.page.html',
  styleUrl: '../catalog-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SweetsPage {
  readonly store = inject(SweetsStore);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);

  openForm(sweet: Sweet | null = null): void {
    // The injector gives the dialog access to the route-scoped catalog stores.
    this.dialog.open(SweetFormDialog, { data: sweet, width: '620px', injector: this.injector });
  }
}
