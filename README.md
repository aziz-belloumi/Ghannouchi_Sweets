# Ghannouchi Sweets

A full-stack web application for **Maison Ghannouchi**, a Tunisian patisserie that sells bespoke
sweets boxes (*coffret-écrin*). Customers create an account, pick a box, compose it from the daily
sweets catalog and place an order. The domain layer guarantees that every composition follows the
house ratios — a full box, half/half, one-third/two-thirds, or three equal parts.

The project is made of three applications. Each one lives on its own branch of this repository:

| Branch | What it is |
| --- | --- |
| `main` | Backend — ASP.NET Core 10 REST API, layered solution in `backend/` (Domain / Application / Infrastructure / API), plus this documentation |
| `customer` | Customer storefront — Angular 22 standalone SPA (Angular Material, CDK drag & drop, signals), port 4200 |
| `admin` | Back office — Angular 22 + NgRx Signal Store, port 4300 |

On the `customer` and `admin` branches the Angular app sits at the root of the branch. To work on
all three at once, check each branch out in its own folder:

```powershell
git clone https://github.com/aziz-belloumi/Ghannouchi_Sweets.git
cd Ghannouchi_Sweets
git worktree add ../Ghannouchi_Sweets-customer customer
git worktree add ../Ghannouchi_Sweets-admin admin
```

---

## Table of contents

- [Features](#features)
- [User experience walkthrough](#user-experience-walkthrough)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Database schema](#database-schema)
- [Box composition rules](#box-composition-rules)
- [Getting started](#getting-started)
- [Command reference](#command-reference)
- [API reference](#api-reference)
- [Authentication flow](#authentication-flow)
- [Security model](#security-model)
- [Configuration](#configuration)
- [Design system & theming](#design-system--theming)
- [Admin back office](#admin-back-office)
- [Testing](#testing)
- [Production build](#production-build)
- [Project conventions](#project-conventions)
- [Troubleshooting](#troubleshooting)
- [Known limitations & roadmap](#known-limitations--roadmap)

---

## Features

**Storefront (Angular)**

- Sign-in / registration with reactive forms and inline validation.
- Interactive **box builder**: drag sweets from the catalog into the coffret, or click to add in
  steps of +1 / +5 / +10 / +15.
- Live capacity tracking (filled, remaining, percentage) and live price estimate.
- Split presets derived from the box capacity (`30`, `15/15`, `10/20`, `20/10`, `10/10/10`).
- Animated 3D lid, bounce-in sweets, and three coffret finishes (ivory, ebony, pistachio).
- Category filter + search across French and Arabic product names.
- English / French UI with a persisted language preference.
- Offline-aware error states ("could not reach the atelier kitchen") with retry.
- Auth guard / guest guard, plus an HTTP interceptor that transparently refreshes expired tokens.

**API (ASP.NET Core)**

- JWT bearer authentication with **refresh-token rotation** (old token revoked on every refresh).
- ASP.NET Core Identity (`ApplicationUser`, `Admin` role) with an admin account and role seeded at startup.
- Catalog endpoints for categories, sweets and boxes; write operations restricted to `Admin`.
- Order endpoints for custom boxes and fixed boxes, validated both by the domain and against the database.
- Domain-level composition validator returning a `Result` object (no exceptions for business failures).
- EF Core migrations for Identity, refresh tokens and orders.
- Swagger UI with a Bearer security definition (Development only).

---

## User experience walkthrough

Both screens share a heritage-style shell: a boutique strip reading *Maison Ghannouchi · Tunisian
Gastronomic Jewelry*, the language switcher, and the warm cream/gold palette described below.

**`/auth` — the atelier door**

- Customers sign up and sign in with **Google only** ("Continue with Google"); the account is created the first time. The button uses Google Identity Services and the client id from `GET /api/auth/google/config`.
- Validation with translated messages: email format, password minimum 8 characters with a letter and a digit, full name
  minimum 2 characters, plus show/hide password.
- Signature ratio chips advertise the allowed coffret splits before the user ever reaches the builder.
- Network errors surface as *"cannot reach the server at http://localhost:5046"*.

**`/builder` — the coffret atelier**

| Column | Contents |
| --- | --- |
| Left — catalog panel | Search field, category filter, an "add per action" stepper (1 / 5 / 10 / 15), and a draggable tray of sweet cards showing artwork, price per piece and the quantity already in the box |
| Right — box stage | Box selector, live counters (pieces filled, varieties used, estimated TND price), the animated 3D coffret and its lid, finish selector, empty state, allowed-split presets, tasting summary and the checkout button |

Interaction map:

| Gesture | Effect |
| --- | --- |
| Drag a sweet card into the coffret | Adds `addStep` pieces, capped by the remaining capacity |
| Click a sweet card | Same as dragging |
| `+1` / `+5` / `−1` / `−5` on a tray line | Adjusts one variety; removing the last piece drops it from the box |
| Split preset chip | Rewrites the quantities of the current varieties to the preset (only when the variety count matches) |
| Lid button | Plays the 520 ms 3D open/close animation |
| `Empty` | Clears the composition and any previous confirmation |
| Checkout | Re-validates, POSTs `/api/orders/custom-box`, closes the lid and shows an order-reference card with "Compose Another Box" |

While the catalog loads, a spinner and a translated "preparing fresh Baklava & Maamoul trays"
message are shown; a failed load renders an offline card with a "Retry Connection" button.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────┐
│  Angular 22 SPA  ·  http://localhost:4200                    │
│  features: auth · box-builder · shared: language, sweet art  │
└───────────────────────────┬──────────────────────────────────┘
                            │  /api/**  (dev proxy → :5046)
┌───────────────────────────▼──────────────────────────────────┐
│  Sweets.API  ·  ASP.NET Core 10 Web API  ·  :5046            │
│  Controllers: Auth · Users · Categories · Sweets · Boxes ·    │
│               Orders                                          │
└───────────────────────────┬──────────────────────────────────┘
        ┌───────────────────┼────────────────────┐
        ▼                   ▼                    ▼
 Sweets.Application   Sweets.Domain      Sweets.Infrastructure
 DTOs & requests      Entities, box      EF Core (AppDbContext),
                      rules, Result      Identity, JWT, seeding
                                                │
                                                ▼
                                        PostgreSQL · sweets_dev
```

Dependency direction: `API → Infrastructure → Application → Domain`. The Domain project has no
external dependencies, which keeps the box rules unit-testable in isolation.

### Backend layers

| Project | Key files | Responsibility |
| --- | --- | --- |
| `Sweets.Domain` | `Entities/{Category,Sweet,Box}.cs`, `Orders/{Order,OrderItem}.cs`, `Boxes/{BoxComposition,BoxCompositionValidator,CompositionError}.cs`, `Common/Result.cs` | Entities with guarded constructors, the composition rules, the error enum and a `Result` type. No package references. |
| `Sweets.Application` | `Auth/{AuthRequests,AuthResponse}.cs`, `Catalog/{CatalogDtos,OrderDtos}.cs` | Request contracts with DataAnnotations and the DTO records consumed by the API. Depends only on Domain. |
| `Sweets.Infrastructure` | `Persistence/{AppDbContext,DbSeeder}`, `Persistence/Configurations/*`, `Migrations/*`, `Identity/{ApplicationUser,JwtService,JwtSettings,IJwtService}`, `Auth/RefreshToken.cs` | EF Core mapping, Npgsql provider, migrations, Identity stores, JWT issuing/validation and the startup seeder. |
| `Sweets.API` | `Program.cs`, `Controllers/*`, `appsettings*.json` | HTTP surface, DI and middleware wiring, CORS, Swagger. |

`Program.cs` wiring order: controllers → CORS policy `AllowAngular`
(`http://localhost:4200`) → Swagger with a Bearer scheme → `AppDbContext` on Npgsql → Identity →
`JwtSettings` options → JWT bearer validation → `IJwtService` → seeder → Swagger UI (Development) →
`UseHttpsRedirection` → CORS → authentication → authorization → controllers.

The Application project currently holds contracts only: controllers query `AppDbContext` directly,
so there is no service or CQRS layer yet.

### Frontend building blocks

| Path | Purpose |
| --- | --- |
| `core/services/auth.service.ts` | Signal-based session (`accessToken`, `refreshTokenValue`, `currentUser`, `isAuthenticated`), localStorage keys `gs_access_token` / `gs_refresh_token` / `gs_user`, signInWithGoogle/refresh/logout |
| `core/services/catalog.service.ts` | The five catalog/order HTTP calls against `environment.apiUrl` |
| `core/services/i18n.service.ts` | `lang` signal persisted in `gs_lang`, `t('builder.x', { n })` lookup with `{{param}}` interpolation, keeps `<html lang>` in sync |
| `core/interceptors/auth.interceptor.ts` | Adds the bearer header and performs a single-flight refresh on `401` (queues parallel requests, logs out when the refresh itself fails) |
| `core/guards/auth.guard.ts` | `authGuard` redirects to `/auth`; `guestGuard` redirects to `/builder` |
| `core/models/*` | `AuthResponse`, `AuthUser`, `GoogleSignInRequest`, `GoogleConfig`, `CategoryDto`, `SweetDto`, `BoxDto`, order payloads |
| `core/i18n/translations.ts` | `en` / `fr` dictionaries grouped under `heritage`, `auth` and `builder` |
| `core/validators/box-composition.validator.ts` | Client mirror of the domain rules plus `getAllowedSplitPresets(capacity)` and localized error messages |
| `features/auth/` | Reactive-forms sign-in / registration screen |
| `features/box-builder/` | The coffret builder (`box-builder.component.{ts,html,scss}`) |
| `shared/components/sweet-visual.component.ts` | Inline SVG pastry artwork (five palettes) when `imageUrl` is missing or fails to load |
| `shared/components/language-switcher.component.ts` | FR / EN pill used on both screens |

Builder state is entirely signal-driven:

- **Writable**: `isLoading`, `loadErrorKey` (`offline` | `generic`), `categories`, `sweets`, `boxes`,
  `selectedCategoryId`, `searchQuery`, `addStep`, `selectedBox`, `boxItems`, `lidOpen`,
  `boxDropPulse`, `selectedCoffretTheme`, `isCheckingOut`, `confirmedOrder`.
- **Computed**: `filteredSweets`, `capacity`, `totalPieces`, `remainingPieces`, `fillPercentage`,
  `estimatedPrice`, `validation`, `allowedPresets`, `canCheckout`, `guidanceMessage`.

---

## Tech stack

| Layer | Technology |
| --- | --- |
| API | .NET 10 (`net10.0`), ASP.NET Core controllers, Swashbuckle/OpenAPI |
| Persistence | EF Core 10, `Npgsql.EntityFrameworkCore.PostgreSQL`, code-first migrations |
| Identity & security | ASP.NET Core Identity, `Microsoft.AspNetCore.Authentication.JwtBearer`, HMAC-SHA256 access tokens, rotating refresh tokens |
| Domain tests | xUnit + `Microsoft.NET.Test.Sdk` |
| Frontend | Angular 22 (standalone components, signals), TypeScript 6, SCSS |
| UI | Angular Material 22, Angular CDK drag & drop, Angular animations |
| Frontend tests | Vitest 5 + jsdom |
| Tooling | `dotnet` CLI, Angular CLI, Prettier, npm 11 |

---

## Repository layout

```
Ghannouchi_Sweets/
├── README.md                     ← this file
├── backend/
│   ├── .gitignore
│   ├── Sweets.slnx               ← .NET solution (new XML format)
│   ├── src/
│   │   ├── Sweets.API/           ← controllers, Program.cs, appsettings
│   │   ├── Sweets.Application/   ← Auth/ and Catalog/ DTOs & request contracts
│   │   ├── Sweets.Domain/        ← entities, Orders, Boxes rules, Result
│   │   └── Sweets.Infrastructure/← AppDbContext, EF configurations, migrations,
│   │                               Identity user, JWT service, DbSeeder
│   └── tests/
│       └── Sweets.Domain.Tests/  ← xUnit tests for composition rules, order status and reports
└── .gitignore                    ← keeps local copies of the Angular apps out of main
```

Storefront routes (`customer` branch): `/auth` (guest only) and `/builder` (authenticated); everything else redirects to `/builder`.

---

## Database schema

```
categories 1 ──────< sweets                          (FK, ON DELETE RESTRICT)
AspNetUsers 1 ─────< RefreshTokens                   (logical only — no FK)
AspNetUsers 1 ─────< Orders 1 ─────< OrderItems      (OrderItems → Orders FK)
OrderItems >──────── sweets                          (logical only — no FK)
```

| Table | Columns of note | Notes |
| --- | --- | --- |
| `categories` | `Id` uuid PK, `NameAr` / `NameFr` varchar(200), `Slug` varchar(200), `ImageUrl` varchar(500), `SortOrder`, `IsActive` | Unique index on `Slug` |
| `sweets` | `Id` uuid PK, names, `PricePerPiece` numeric(10,3), `IsActive`, `CategoryId` | FK → `categories` with `Restrict`; indexes on `CategoryId` and `IsActive` |
| `boxes` | `Id` uuid PK, names, `Capacity`, `PriceMode` int (0 = fixed, 1 = per piece), `FixedPrice` numeric(10,3), `SortOrder`, `IsActive` | Index on `IsActive` |
| `Orders` | `Id`, `UserId` uuid, `BoxId` uuid, `TotalPrice` numeric, `CreatedAt` timestamptz | `UserId` is a `Guid` while Identity stores ids as strings — no FK |
| `OrderItems` | `Id`, `SweetId` uuid, `Quantity` int, `OrderId` uuid (nullable) | FK → `Orders`; no FK to `sweets` |
| `RefreshTokens` | `Id`, `Token` text, `UserId` text, `ExpiresAt` timestamptz, `IsRevoked` bool | One row per issued refresh token; `UserId` has no FK to `AspNetUsers` |
| `AspNetUsers`, `AspNetRoles`, `AspNetUserRoles`, `AspNetUserClaims`, `AspNetUserLogins`, `AspNetRoleClaims`, `AspNetUserTokens` | default Identity schema | `AspNetUsers.FullName` is the only custom column |

Migration history:

| Migration | Creates |
| --- | --- |
| `20261026025455_InitialCreate` | `boxes`, `categories`, `sweets` + indexes |
| `20261205002153_AddIdentity` | Identity tables and `AspNetUsers.FullName` |
| `20261205152154_AddRefreshTokens` | `RefreshTokens` |
| `20261208160052_AddOrders` | `Orders`, `OrderItems` |

Catalog tables use snake_case names while Identity and order tables keep their default PascalCase
names. `OrderId` is nullable in the database because EF discovers that relationship through the
`Order.Items` collection rather than a declared foreign key.

---

## Box composition rules

A composition is `capacity` + a list of `(sweetId, quantity)`. Both the C# validator
(`Sweets.Domain/Boxes/BoxCompositionValidator.cs`) and its TypeScript mirror
(`core/validators/box-composition.validator.ts`) enforce:

1. Capacity must be positive.
2. At least one sweet type is required.
3. At most **3 distinct sweets** per box.
4. The same sweet cannot appear twice.
5. Total quantity must equal the box capacity.
6. Only these splits are allowed:
   - one sweet: `[capacity]`
   - two sweets: `[half/half]` or `[third/two-thirds]`
   - three sweets: `[third/third/third]` (only when capacity is divisible by 3)

For the 30-piece box this means `[30]`, `[15/15]`, `[10/20]`, `[20/10]` and `[10/10/10]`.
Violations return a `CompositionError` code (`TooFewSweets`, `TooManySweets`, `DuplicateSweet`,
`QuantityMismatch`, `UnevenSplit`, `InvalidCapacity`). The client validates first for instant
feedback; the API re-validates on `POST /api/orders/custom-box`.

---

## Getting started

### Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- PostgreSQL 14+ running locally (default `localhost:5432`)
- Node.js 20+ with npm 11
- `dotnet-ef` CLI for migrations: `dotnet tool install --global dotnet-ef`

### 1. Database

Create the development database:

```sql
CREATE DATABASE sweets_dev;
```

Then store the API's secrets with `dotnet user-secrets` (in your user profile, never in the
repository). The script asks for your PostgreSQL password and generates a fresh JWT signing key:

```powershell
powershell -ExecutionPolicy Bypass -File backend\scripts\set-dev-secrets.ps1
```

The API refuses to start without `ConnectionStrings:DefaultConnection` and a `Jwt:Secret` of at
least 32 bytes. In production, set them as the environment variables
`ConnectionStrings__DefaultConnection` and `Jwt__Secret`.

### 2. Backend

```powershell
cd backend
dotnet restore Sweets.slnx
dotnet ef database update --project src/Sweets.Infrastructure --startup-project src/Sweets.API
dotnet run --project src/Sweets.API
```

- API: `http://localhost:5046` (HTTPS profile: `https://localhost:7207`)
- Swagger UI: `http://localhost:5046/swagger` (Development only)

Migrations are **not** applied automatically — run `dotnet ef database update` after pulling new
migrations. The seeder *does* run on startup and creates the `Admin` role plus the admin account.

New migration:

```powershell
dotnet ef migrations add <Name> --project src/Sweets.Infrastructure --startup-project src/Sweets.API
```

### 3. Frontend

From a checkout of the `customer` branch:

```powershell
npm install
npm start
```

Open `http://localhost:4200`. The back office runs the same way from the `admin` branch on
`http://localhost:4300` (see [Admin back office](#admin-back-office)). Each dev server uses `proxy.conf.json` to forward `/api/**` to
`http://localhost:5046`, so `environment.development.ts` can keep `apiUrl: '/api'`.

### Seeded credentials

| Email | Password | Role |
| --- | --- | --- |
| `admin@sweets.com` | `Admin123!` | `Admin` |

> These are development seed values defined in `DbSeeder.cs`. Change or remove them before any
> non-local deployment.

### Seeding catalog data

The seeder only creates the admin account — categories, sweets and boxes start empty, and the
builder shows its fallback box until the `/api/boxes` call returns data. Log in as admin (Swagger
"Authorize" with the `accessToken`, or the UI) and create the catalog:

```http
POST /api/categories
{ "nameAr": "بقلاوة", "nameFr": "Baklawa", "slug": "baklawa", "imageUrl": null, "sortOrder": 1 }

POST /api/sweets
{ "nameAr": "بقلاوة بالفستق", "nameFr": "Baklawa pistache", "pricePerPiece": 2.5, "categoryId": "<category-id>", "imageUrl": null }

POST /api/boxes
{ "nameAr": "علبة ملكية 30 قطعة", "nameFr": "Coffret Royal (30 pcs)", "capacity": 30, "fixedPrice": 75, "imageUrl": null, "sortOrder": 1 }
```

Existing catalog rows can be inspected at `http://localhost:5046/swagger` or queried directly in
PostgreSQL (`SELECT * FROM categories;`, etc.).

---

## Command reference

| Task | Command | Directory |
| --- | --- | --- |
| Restore + build the solution | `dotnet build Sweets.slnx` | `backend/` |
| Apply migrations | `dotnet ef database update --project src/Sweets.Infrastructure --startup-project src/Sweets.API` | `backend/` |
| Add a migration | `dotnet ef migrations add <Name> --project src/Sweets.Infrastructure --startup-project src/Sweets.API` | `backend/` |
| Run the API | `dotnet run --project src/Sweets.API` | `backend/` |
| Run backend tests | `dotnet test Sweets.slnx` | `backend/` |
| Install frontend dependencies | `npm install` | `customer` / `admin` branch |
| Start the dev server | `npm start` (alias for `ng serve`) | `customer` / `admin` branch |
| Production build | `npm run build` | `customer` / `admin` branch |
| Run frontend tests | `npm test` (Vitest through `ng test`) | `customer` / `admin` branch |
| Format with Prettier | `npx prettier --write .` | `customer` / `admin` branch |

---

## API reference

All routes are prefixed with `/api`. Authenticated routes expect `Authorization: Bearer <accessToken>`.

| Method | Route | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/auth/google/config` | anonymous | Public Google client id (`null` when not configured) |
| `POST` | `/auth/google` | anonymous | Customer sign-up / sign-in with a Google ID token (`{ credential }`); creates the account on first use, links an existing account with the same verified e-mail |
| `POST` | `/auth/login` | anonymous | E-mail + password, **admin accounts only** (back office); customers get `401 InvalidCredentials` |
| `POST` | `/auth/refresh` | anonymous | Exchange a valid refresh token for a new pair. Reusing an already-rotated token revokes the whole session |
| `POST` | `/auth/logout` | anonymous | Revoke the session behind a refresh token (always `204`) |
| `GET` | `/users/me` | bearer | Current user id, email and full name from the token claims |
| `GET` | `/categories` | anonymous | Active categories ordered by `sortOrder` |
| `POST` | `/categories` | `Admin` | Create a category |
| `GET` | `/sweets` | anonymous | Active sweets |
| `POST` | `/sweets` | `Admin` | Create a sweet (category must exist) |
| `GET` | `/boxes` | anonymous | Active boxes (id, names, capacity, fixed price, price mode) |
| `POST` | `/boxes` | `Admin` | Create a fixed-price box |
| `POST` | `/orders/custom-box` | bearer | Validate the composition and checkout details (pickup or delivery, date from tomorrow up to 60 days, slot, phone, address for delivery, finish, gift message, notes) and create the order. Returns `{ orderId, reference }` |
| `GET` | `/orders/mine` | bearer | The signed-in customer's orders, newest first |
| `GET` | `/orders/{id}` | bearer | One of the customer's own orders (`404` for anyone else's) |
| `POST` | `/orders/{id}/cancel` | bearer | Cancel an own order while it is still `Pending` (`409` afterwards) |
| `GET` | `/admin/dashboard` | `Admin` | KPIs, 14-day revenue, status breakdown, best sellers, latest orders |
| `GET` | `/admin/orders?status&search&page&pageSize` | `Admin` | Paged order list with customer and box names |
| `GET` | `/admin/orders/{id}` | `Admin` | Order detail with items and the allowed next statuses |
| `PATCH` | `/admin/orders/{id}/status` | `Admin` | Move an order along its lifecycle (`409` if not allowed) |
| `GET` | `/admin/reports/sales?from&to&basis` | `Admin` | Totals for a date range (shop time, inclusive) vs the previous period of equal length, revenue per day/week/month, breakdowns and the orders behind them. `basis=Delivered` counts delivered orders only |
| `GET` | `/admin/customers` | `Admin` | Customer accounts with order count, total spent and last order |
| `GET/POST` | `/admin/{categories,sweets,boxes}` | `Admin` | Full catalog list (including hidden items) / create |
| `PUT` | `/admin/{categories,sweets,boxes}/{id}` | `Admin` | Update an item |
| `PATCH` | `/admin/{categories,sweets,boxes}/{id}/active` | `Admin` | Show or hide an item on the storefront |

Custom-box payload:

```json
{
  "boxId": "<box-id>",
  "boxCapacity": 30,
  "items": [
    { "sweetId": "<sweet-1>", "quantity": 15 },
    { "sweetId": "<sweet-2>", "quantity": 15 }
  ]
}
```

Validation failures return `400` with `{ "error": "<CompositionError code or message>" }`.

### Behaviour notes

- Controllers use `[Route("api/[controller]")]`, so the route names follow the class names
  (`Auth`, `Users`, `Categories`, `Sweets`, `Boxes`, `Orders`).
- Catalog reads project subsets: boxes return `id`, `nameAr`, `nameFr`, `capacity`, `fixedPrice`;
  sweets return `id`, names, `pricePerPiece`, `imageUrl`, `categoryId`; categories are ordered by
  `sortOrder`.
- `POST /api/sweets` answers `201 CreatedAtAction`; `POST /api/categories` and `POST /api/boxes`
  return the created entity with `200`.
- Custom-box ordering: build `BoxComposition` → `BoxCompositionValidator.Validate` → confirm the box exists, is active and
  matches `boxCapacity` → confirm every sweet exists and is on sale → resolve the user from the `NameIdentifier` claim →
  `total = box.FixedPrice` for fixed-price boxes, otherwise `Σ pricePerPiece × quantity` → save `Order` with its `OrderItem`s.
- Fixed-box ordering: load the box, `total = (FixedPrice ?? 0) × quantity`, then save an order with
  an empty item list.
- The sweet-existence check calls `ToList()` instead of `ToListAsync()` on purpose — a workaround
  documented in `OrdersController` for a .NET 10 compiler issue.
- Orders have a status: `Pending → Confirmed → Preparing → Ready → Delivered`, one step at a time;
  any order that is not yet delivered can be `Cancelled`. The rule lives in `Order.ChangeStatus`.
- Login, register and refresh responses include the user's `roles`.
- Sales report days follow Tunisia time (UTC+1), so an order placed at 00:30 counts on that day. Periods up to
  31 days are grouped by day, up to ~6 months by week (Monday–Sunday), longer ones by month; at most three years.
- Error shapes are not uniform: Identity failures return an `IdentityError[]`, auth failures a plain
  `Unauthorized("message")` string, order/domain failures `{ "error": "..." }`, and model-binding
  failures the default `ProblemDetails` body.

---

## Authentication flow

1. `POST /api/auth/google` (customers) or `/login` (admins) returns `{ accessToken, refreshToken, email, fullName }`.
2. The SPA stores the tokens in `localStorage` (`gs_access_token`, `gs_refresh_token`, `gs_user`)
   and exposes them through signals in `AuthService`.
3. `authInterceptor` attaches `Authorization: Bearer …` to every non-auth request.
4. Access tokens live **15 minutes** (`Jwt:AccessTokenMinutes`); refresh tokens live **7 days**
   (`Jwt:RefreshTokenDays`) and are persisted in the `RefreshTokens` table.
5. On a `401`, the interceptor calls `/auth/refresh` once, queues concurrent requests, retries them
   with the new token, and logs the user out if the refresh itself fails.
6. Refresh is rotating: the used token is marked revoked, a new one is issued.

The access token carries `sub`, `email`, `jti`, `fullName` and role claims; `ClockSkew` is zero.

---

## Security model

| Capability | Anonymous | Customer | Admin |
| --- | --- | --- | --- |
| Google sign-in (creates the account) / refresh | ✓ | ✓ | ✓ |
| Password sign-in | – | – | ✓ |
| Browse categories, sweets and boxes | ✓ | ✓ | ✓ |
| Read own profile (`/api/users/me`) | – | ✓ | ✓ |
| Place, follow and cancel own orders | – | ✓ | ✓ |
| Manage catalog, orders, customers, reports (`/api/admin/*`) | – | – | ✓ |

- Roles come from ASP.NET Identity; issued tokens include `ClaimTypes.Role` claims, and the write
  endpoints require `[Authorize(Roles = "Admin")]`.
- **Google sign-in:** the API checks the ID token's signature, issuer, expiry and audience (`Google:ClientId`) and requires a Google-verified e-mail. Accounts created this way have no password. Admin accounts never open through Google. Linking an older password account to Google removes its password and ends its other sessions.
- **Passwords (admins):** at least 8 characters with a letter and a digit, not containing the e-mail's name
  part (`LetterAndDigitPasswordValidator`). Accounts made under the old 6-character rule can still
  sign in.
- **Lockout:** 5 wrong passwords lock an admin account for 15 minutes (`423 LockedOut`). Unknown e-mails,
  customer e-mails and wrong passwords all get the same `401 InvalidCredentials`; customer e-mails never
  count towards a lockout.
- **Rate limits:** signing in allows 10 requests a minute per IP; session renewal and sign-out 60;
  placing and cancelling orders 10 a minute per customer (`429 TooManyRequests` with `Retry-After`).
  The client IP comes from `X-Forwarded-For` when the request arrives through loopback (the Angular
  dev proxy) or a proxy listed in `ForwardedHeaders:KnownProxies`.
- **Open orders:** a customer can have at most 5 pending orders (`409 TooManyPendingOrders`).
- **Access tokens** are HS256, valid 15 minutes, checked for issuer, audience, lifetime (30 s skew)
  and signature.
- **Refresh tokens** are 64 random bytes; only their SHA-256 hash is stored. Each refresh rotates the
  token within a session "family"; presenting a rotated token again (a stolen copy) revokes the
  family. Lifetime follows `Jwt:RefreshTokenDays`; expired tokens are purged daily. Signing out
  calls `/auth/logout`.
- **Headers:** `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, a
  deny-all `Content-Security-Policy` on API responses, and HSTS outside development. Request bodies
  are capped at 1 MB.
- **Admin account:** created on first start from `Seed:AdminPassword` (user-secrets or
  `Seed__AdminPassword`). Development falls back to `Admin123!`; production creates no admin
  without it.
- **Order history:** every status change records who made it and when (`OrderStatusChanges`).
- The SPAs keep both tokens in `localStorage`, so an injected script could read them. Moving the
  refresh token to an http-only cookie is the next hardening step.

---

## Configuration

| Setting | Where | Notes |
| --- | --- | --- |
| `ConnectionStrings:DefaultConnection` | user-secrets / env `ConnectionStrings__DefaultConnection` | PostgreSQL connection (never committed) |
| `Jwt:Secret` | user-secrets / env `Jwt__Secret` | HMAC signing key, at least 32 bytes (never committed) |
| `Jwt:Issuer` / `Audience` | `appsettings.json` | Token issuer and audience |
| `Jwt:AccessTokenMinutes` / `RefreshTokenDays` | `appsettings.json` | 15 / 7 |
| `Google:ClientId` | user-secrets / env `Google__ClientId` (`set-dev-secrets.ps1 -GoogleClientId …`) | OAuth web client id; add `http://localhost:4201` (and your site) to its authorised JavaScript origins |
| `ForwardedHeaders:KnownProxies` | appsettings / env `ForwardedHeaders__KnownProxies__0` | IP addresses of your reverse proxy, so rate limits see real client IPs |
| `Seed:AdminPassword` | user-secrets / env `Seed__AdminPassword` | Password of the first admin account (only used when it does not exist yet) |
| `apiUrl` | `src/environments/environment.development.ts` | `/api` (uses the dev proxy) |
| `apiUrl` | `src/environments/environment.ts` | `http://localhost:5046/api` (production build) |
| Proxy target | `proxy.conf.json` | `http://localhost:5046` |
| CORS origin | `Program.cs` | Only `http://localhost:4200` is allowed |

> The database password and JWT signing key live outside the repository (see *Getting started*).
> The seeded admin password is still a development value: change it before shipping, and update the
> CORS policy and production `apiUrl` for the real host.

---

## Design system & theming

The visual identity is derived from the **Madame Ghannouchi** logo (`public/brand/`): charcoal ink on
warm ivory, the sand-coloured waves of the logo background, and a sparing champagne-gold accent.

- **Brand assets** (`public/brand/`): `logo-dark.png` / `logo-light.png` (transparent cut-outs of the
  logo for light and dark surfaces), `logo-original.jpg`, `cake.svg` / `cake-180.png` / `favicon.ico` (tab and home-screen icon) and `waves.svg`
  (decorative background used by `.gs-waves`).
- **Design tokens** (`src/styles.scss`): `--gs-ink #231e1c`, `--gs-ivory #fbf8f3`, `--gs-cream #f6f0e7`,
  `--gs-sand #eae1d4`, `--gs-line #e6ddd0`, `--gs-gold #b08d57`, `--gs-gold-deep #8f6f3e`,
  `--gs-sage #5f7a5c` (success), `--gs-rose #a4493d` (errors), plus radius, shadow and easing tokens.
- **Typography**: Cormorant Garamond (display, lining numerals), Jost (interface — echoes the logo's
  "Pâtisserie Tunisienne" line), Noto Naskh Arabic (Arabic names), Material Icons.
- **Material overrides**: M3 system tokens mapped to the brand, plus `form-field-overrides`,
  `snack-bar-overrides` and `tooltip-overrides` (ink containers, 12 px fields).
- **Primitives**: `.gs-btn` (pill button, `--ghost` / `--block` variants), `.gs-eyebrow`, `.gs-waves`,
  `.luxury-field`.
- **Shell**: `SiteHeaderComponent` (announcement strip, centred logo, language switcher, user chip)
  and `SiteFooterComponent` are shared by both pages.
- **Coffret finishes**: Ivory & Gold, Ebony & Gold, Pistachio Sage — the lid carries the logo.
- **Motion**: `lidMotion` (620 ms 3D lid lift), `sweetBounce`, `bannerFade`, auth panel swap; all
  transitions respect `prefers-reduced-motion`.
- **Artwork**: `SweetVisualComponent` draws an inline SVG pastry from one of five gradient palettes
  when a sweet has no image, and falls back to it when an image URL fails to load.

---

## Admin back office

The `admin` branch holds a separate Angular app for the atelier team. It uses the same API and the same
brand, and only accounts with the `Admin` role can sign in.

```powershell
# in a checkout of the admin branch
npm install
npm start          # http://localhost:4300, proxies /api to http://localhost:5046
```

| Page | What it does |
| --- | --- |
| Dashboard | Revenue, orders, average coffret, open orders, customers; revenue per day; orders by status; best sellers; latest orders |
| Sales report | Pick a period (presets or any dates) and see revenue, orders, average coffret, pieces and customers, compared with the period before; revenue per day/week/month, by coffret, best sellers, by status; every order of the period with a CSV export. The period is kept in the URL, so a report can be shared |
| Orders | Search, filter by status, paging; side panel with the items, customer and a one-click next step or cancel |
| Sweets / Categories / Boxes | Create, edit, and show or hide items on the storefront |
| Customers | Accounts with order count, total spent and last order; search and sort |

Structure (`src/app/`):

```
core/       auth store, guards, token-refresh interceptor, API models, shared state features
layout/     the sidebar shell
shared/     pipes (tnd) and UI pieces (status badge, page header, empty/loading states, dialogs)
features/   one folder per area: <feature>/data-access (api + store), <feature>/ui, <feature>.page.ts
```

State management uses **NgRx Signal Store**. `AuthStore` is app-wide. Every other store is provided
by its route or page, so it is created when the page opens and freed when it closes. Two reusable
store features keep the stores small:
- `withRequestStatus` adds pending, fulfilled and error state.
- `withCatalogCrud` adds entity list, search, save and optimistic show/hide with rollback.

In production builds the API address comes from `src/environments/environment.ts`. Allowed browser
origins are set on the API with `Cors:AllowedOrigins`, which defaults to ports 4200 and 4300.

---

## Testing

Backend (xUnit):

```powershell
dotnet test backend/Sweets.slnx
```

Covers `BoxCompositionValidator`: full box, 15/15, 10/20, 20/10, 10/10/10, and the invalid cases
(wrong total, duplicates, too many varieties, bad splits).

Storefront (`customer` branch, Vitest via `ng test`):

```powershell
npm test
```

Specs: `box-composition.validator.spec.ts`, `i18n.service.spec.ts`, `app.spec.ts`.

Back office (`admin` branch, `npm test`): sales report store and period helpers, CSV export, orders store, admin guard, API error parsing, slugify
and the dinar pipe.

---

## Production build

```powershell
# API
dotnet publish backend/src/Sweets.API -c Release -o publish/api

# Storefront (customer branch) — the back office (admin branch) builds the same way
npm run build
# output: dist/sweets-frontend/browser/
```

Before deploying, set the production API URL in `src/environments/environment.ts`, add the deployed
origin to the CORS policy, and provide real JWT/DB secrets. The Angular build is served as static
files; the API and the SPA are deployed separately.

---

## Project conventions

- **Bilingual content, bilingual UI.** Product and box names carry both `NameAr` and `NameFr`;
  the interface itself switches between English and French (`I18nService`, `translations.ts`).
- **Private setters + constructors.** Domain entities validate their own invariants
  (`Box`, `Sweet` throw on invalid capacity or price) and expose parameterless constructors only
  for EF Core.
- **`Result` instead of exceptions** for expected business failures in the domain.
- **`Guid` keys** for catalog entities; catalog tables use snake_case plural names (`boxes`,
  `categories`, `sweets`) configured in `Persistence/Configurations`.
- **Standalone Angular components** with signals and `inject()`; no NgModules.
- **Formatting**: Prettier with `printWidth: 100`, single quotes and the Angular HTML parser;
  `.editorconfig` fixes UTF-8, 2-space indentation and single quotes in TypeScript.
- **Strict-ish TypeScript**: `noImplicitReturns`, `noFallthroughCasesInSwitch`,
  `noPropertyAccessFromIndexSignature`, `noImplicitOverride`, `isolatedModules`.
- **Build budgets** (production): 500 kB warning / 1 MB error for the initial bundle, 20 kB / 28 kB
  for any single component stylesheet.
- **Ignored artifacts**: `bin/`, `obj/`, `.vs/`, `node_modules/`, `dist/` and `.angular/` are
  git-ignored; local overrides can use `appsettings.*.local.json`.

---

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| Browser console reports a CORS error | API not running, or the SPA is not served from `http://localhost:4200` (the only allowed origin) |
| "Cannot reach the Ghannouchi Sweets server (http://localhost:5046)" | Backend down or on another port; align `proxy.conf.json`, the environment `apiUrl` and `launchSettings.json` |
| `relation "boxes" does not exist` | Migrations were never applied — run `dotnet ef database update` |
| Npgsql connection refused or `28P01` | Wrong host, port, database, user or password in `appsettings.Development.json` |
| `401` immediately after signing in / refresh loop | Access token expired with no valid refresh token; clear `gs_access_token`, `gs_refresh_token` and `gs_user` from localStorage, then sign in again |
| Snackbar: "No active Box record found from /api/boxes" | Catalog is empty — create a box through `POST /api/boxes` as admin |
| Builder always shows a 30-piece coffret | Same cause: `/api/boxes` returned no rows, so the client fallback box is used |
| `dotnet ef` is not recognised | `dotnet tool install --global dotnet-ef` |
| `dotnet build` rejects `Sweets.slnx` | Requires the .NET 10 SDK; older SDKs cannot read the `.slnx` format |
| HTTPS redirection warning when starting the API | The `http` launch profile has no HTTPS endpoint; use the `https` profile or ignore the warning |
| Dev server port already in use | Start with `ng serve --port 4300` and add that origin to the CORS policy |

---

## Known limitations & roadmap

- Customers cannot see their order history or status on the storefront yet; there are no payment endpoints.
- Catalog data (categories, sweets, boxes) is not seeded; create it in the back office.
- The production `apiUrl` values still point to localhost; set them (and `Cors:AllowedOrigins`) before deploying.
- Swagger is enabled only in Development; there is no rate limiting on auth endpoints.
- No CI pipeline or container setup is included in the repository.
- The `Application` project contains contracts only; controllers query `AppDbContext` directly, so
  there is no service layer, repositories or CQRS handlers yet.
- The schema mixes naming conventions (`categories`, `sweets`, `boxes` vs `Orders`, `OrderItems`,
  `RefreshTokens`) and defines no foreign keys from orders to `AspNetUsers`, `sweets` or `boxes`;
  `Order.UserId` is a `Guid` while Identity user ids are strings.
- Catalog `GET` endpoints accept no paging, sorting or category parameters — all filtering happens
  client-side after the full list is downloaded.
- Registration signs the user in immediately; email confirmation and password reset are not wired up.
- Some translation keys (gift-card note and preview) exist without a corresponding form control, and
  such a note is not part of the order payload.

---

## License

No license file is present in this repository. All rights reserved by the author unless stated otherwise.
