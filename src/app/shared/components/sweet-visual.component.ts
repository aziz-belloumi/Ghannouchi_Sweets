import { CommonModule } from '@angular/common';
import { Component, computed, input } from '@angular/core';

const PALETTES = [
  { bg: 'radial-gradient(circle at 50% 40%, #FBF6EC 0%, #EFE4D2 100%)', accent: '#B8864A', nut: '#7C9465', glaze: '#F6DEAE' },
  { bg: 'radial-gradient(circle at 50% 40%, #FAF4EC 0%, #ECDDCB 100%)', accent: '#A0663F', nut: '#D9B58E', glaze: '#F7E3CC' },
  { bg: 'radial-gradient(circle at 50% 40%, #F8F2E6 0%, #E8DAC2 100%)', accent: '#94673A', nut: '#D3A256', glaze: '#F6DFB2' },
  { bg: 'radial-gradient(circle at 50% 40%, #F7F5EE 0%, #E6E1D2 100%)', accent: '#7D6450', nut: '#B9A68B', glaze: '#F3EDE0' },
  { bg: 'radial-gradient(circle at 50% 40%, #FAF1E2 0%, #EBD6B4 100%)', accent: '#A26C33', nut: '#5E7A4F', glaze: '#F8E2BC' }
];

@Component({
  selector: 'app-sweet-visual',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (imageUrl()) {
      <img
        [src]="imageUrl()!"
        [alt]="name()"
        class="sweet-photo"
        (error)="onImgError($event)"
      />
    } @else {
      <div class="sweet-svg-wrap" [class.sweet-svg-wrap--mini]="size() === 'mini'" [style.background]="palette().bg">
        <svg viewBox="0 0 64 64" class="sweet-svg" aria-hidden="true">
          <!-- Fluted gold pastry paper cup -->
          <path
            d="M13 39 L19 55 L45 55 L51 39 Z"
            [attr.fill]="palette().accent"
            opacity="0.2"
          />
          <path
            d="M13 39 L19 55 L45 55 L51 39 M21 39 L24 55 M32 39 V55 M43 39 L40 55"
            fill="none"
            [attr.stroke]="palette().accent"
            stroke-width="1.4"
            stroke-linejoin="round"
            opacity="0.72"
          />

          @switch (variant()) {
            @case (0) {
              <!-- Layered Diamond Pistachio Baklava -->
              <polygon
                points="32,12 52,27 32,42 12,27"
                [attr.fill]="palette().accent"
              />
              <polygon
                points="32,15 47,27 32,39 17,27"
                [attr.fill]="palette().glaze"
                opacity="0.55"
              />
              <path
                d="M22 22 L42 32 M22 32 L42 22"
                [attr.stroke]="palette().accent"
                stroke-width="1"
                opacity="0.45"
              />
              <circle cx="32" cy="27" r="5.5" [attr.fill]="palette().nut" />
              <circle cx="29" cy="25" r="1.4" fill="#FFFDF7" opacity="0.7" />
            }
            @case (1) {
              <!-- Carved Maamoul Dome -->
              <ellipse cx="32" cy="34" rx="18.5" ry="12.5" [attr.fill]="palette().accent" />
              <ellipse cx="32" cy="31" rx="15" ry="8.5" [attr.fill]="palette().glaze" opacity="0.28" />
              <path
                d="M19 34 Q32 15 45 34"
                fill="none"
                stroke="#FFF7EA"
                stroke-width="1.6"
                opacity="0.72"
              />
              <path
                d="M23 26 L32 39 L41 26"
                fill="none"
                stroke="#FFF7EA"
                stroke-width="1.4"
                opacity="0.65"
              />
              <circle cx="32" cy="24" r="3.2" [attr.fill]="palette().nut" />
            }
            @case (2) {
              <!-- Golden Triangular Samsa -->
              <polygon
                points="32,11 52,43 12,43"
                [attr.fill]="palette().accent"
                stroke="#FFF6E8"
                stroke-width="1.5"
              />
              <polygon
                points="32,17 45,39 19,39"
                [attr.fill]="palette().glaze"
                opacity="0.35"
              />
              <circle cx="32" cy="31" r="4.6" [attr.fill]="palette().nut" />
            }
            @default {
              <!-- Almond Ring Kaak Warka -->
              <circle
                cx="32"
                cy="30"
                r="14"
                fill="none"
                [attr.stroke]="palette().accent"
                stroke-width="8.5"
              />
              <circle
                cx="32"
                cy="30"
                r="14"
                fill="none"
                [attr.stroke]="palette().glaze"
                stroke-width="3"
                opacity="0.6"
              />
              <circle
                cx="32"
                cy="30"
                r="14"
                fill="none"
                [attr.stroke]="palette().nut"
                stroke-width="1.8"
                stroke-dasharray="3.5 4.5"
              />
            }
          }
        </svg>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }
    .sweet-photo {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: inherit;
      display: block;
    }
    .sweet-svg-wrap {
      width: 100%;
      height: 100%;
      border-radius: inherit;
      display: grid;
      place-items: center;
      padding: 0.35rem;
      position: relative;
      overflow: hidden;
    }
    .sweet-svg {
      width: 100%;
      height: 100%;
      max-width: 112px;
      max-height: 112px;
      filter: drop-shadow(0 5px 8px rgba(61, 38, 24, 0.16));
      transition: transform 360ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    :host-context(.sweet-card:hover) .sweet-svg {
      transform: scale(1.08) rotate(-3deg);
    }
    .sweet-svg-wrap--mini {
      padding: 1px;
    }
    .sweet-svg-wrap--mini .sweet-svg {
      filter: none;
    }
  `
})
export class SweetVisualComponent {
  readonly name = input.required<string>();
  readonly imageUrl = input<string | null>(null);
  readonly size = input<'card' | 'mini'>('card');

  private readonly hash = computed(() => {
    const str = this.name();
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (h * 31 + str.charCodeAt(i)) >>> 0;
    }
    return h;
  });

  readonly palette = computed(() => PALETTES[this.hash() % PALETTES.length]);
  readonly variant = computed(() => this.hash() % 4);

  onImgError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.style.display = 'none';
  }
}
