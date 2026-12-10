import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthStore } from '../core/auth/auth.store';

interface NavItem {
  label: string;
  icon: string;
  link: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

@Component({
  selector: 'adm-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatIconModule, MatTooltipModule],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ShellComponent {
  readonly auth = inject(AuthStore);
  readonly storefrontUrl = environment.storefrontUrl;
  readonly menuOpen = signal(false);

  readonly sections: NavSection[] = [
    {
      title: 'Overview',
      items: [
        { label: 'Dashboard', icon: 'space_dashboard', link: '/dashboard' },
        { label: 'Orders', icon: 'receipt_long', link: '/orders' },
        { label: 'Sales report', icon: 'query_stats', link: '/reports' }
      ]
    },
    {
      title: 'Catalog',
      items: [
        { label: 'Sweets', icon: 'cake', link: '/catalog/sweets' },
        { label: 'Categories', icon: 'category', link: '/catalog/categories' },
        { label: 'Boxes', icon: 'inventory_2', link: '/catalog/boxes' }
      ]
    },
    {
      title: 'People',
      items: [{ label: 'Customers', icon: 'group', link: '/customers' }]
    }
  ];

  constructor() {
    // Close the mobile drawer after each navigation.
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef))
      )
      .subscribe(() => this.menuOpen.set(false));
  }
}
