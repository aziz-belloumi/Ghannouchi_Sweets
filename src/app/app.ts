import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'adm-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class App {
  constructor() {
    // Outlined icons suit the light, editorial look of the brand.
    inject(MatIconRegistry).setDefaultFontSetClass('material-icons-outlined');
  }
}
