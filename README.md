# Madame Ghannouchi — Back office (`admin` branch)

The back office of the Madame Ghannouchi website: an Angular 22 app for the atelier team. Only
accounts with the `Admin` role can sign in.

## Branches of this repository

| Branch | Contents |
| --- | --- |
| `main` | Backend — ASP.NET Core 10 REST API (also the full project documentation) |
| `admin` | This app — the back office (port 4300) |
| `customer` | The customer storefront (port 4200) |

## What it does

| Page | |
| --- | --- |
| Dashboard | Revenue, orders, average coffret, open orders, customers; revenue per day; orders by status; best sellers; latest orders |
| Sales report | Totals for any period (presets or custom dates) compared with the period before; revenue per day/week/month; breakdowns; every order of the period with a CSV export |
| Orders | Search, status filter, paging; side panel with items, customer and the next status step |
| Sweets / Categories / Boxes | Create, edit, and show or hide items on the storefront |
| Customers | Accounts with order count, total spent and last order |

## Run it

Start the API from the `main` branch first (`http://localhost:5046`), then:

```powershell
npm install
npm start   # http://localhost:4300, /api is proxied to http://localhost:5046
```

Development sign-in (seeded by the API): `admin@sweets.com` / `Admin123!`.

```powershell
npm test          # unit tests (Vitest)
npm run build     # production build in dist/
```

For production, set `apiUrl` and `storefrontUrl` in `src/environments/environment.ts`, and add the
back office's address to the API's `Cors:AllowedOrigins`.

## Structure (`src/app/`)

```
core/       auth store, guards, token-refresh interceptor, API models, shared state features
layout/     the sidebar shell
shared/     pipes (tnd), charts, date adapter and UI pieces (status badge, page header, dialogs)
features/   one folder per area: <feature>/data-access (api + store), <feature>/ui, <feature>.page.ts
```

State management uses **NgRx Signal Store**. `AuthStore` is app-wide; every other store is provided
by its route or page, so it is created when the page opens and freed when it closes. Reusable store
features keep the stores small: `withRequestStatus` (pending, fulfilled, error) and `withCatalogCrud`
(entity list, search, save, optimistic show/hide with rollback).
