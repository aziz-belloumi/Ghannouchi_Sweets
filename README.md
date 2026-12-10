# Madame Ghannouchi — Storefront (`customer` branch)

The customer website of Madame Ghannouchi, Pâtisserie Tunisienne: an Angular 22 app where customers
create an account, pick a coffret, fill it with traditional sweets and place an order. Available in
French, English and Arabic.

## Branches of this repository

| Branch | Contents |
| --- | --- |
| `main` | Backend — ASP.NET Core 10 REST API (also the full project documentation) |
| `admin` | The back office for the atelier team (port 4300) |
| `customer` | This app — the storefront (port 4200) |

## Run it

Start the API from the `main` branch first (`http://localhost:5046`), then:

```powershell
npm install
npm start   # http://localhost:4200, /api is proxied to http://localhost:5046
```

```powershell
npm test          # unit tests (Vitest)
npm run build     # production build in dist/
```

For production, set `apiUrl` in `src/environments/environment.ts` and add the storefront's address
to the API's `Cors:AllowedOrigins`.

## Structure (`src/app/`)

```
core/       guards, interceptor, i18n (fr/en/ar), models, services, validators
features/   auth (sign in / register) and box-builder (the coffret builder)
shared/     site header and footer, language switcher, sweet artwork
```

The design follows the Madame Ghannouchi logo: charcoal ink on warm ivory, sand waves and a
champagne-gold accent (tokens in `src/styles.scss`, assets in `public/brand/`).
