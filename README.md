# Printing Shop Services

A complete print-order and printer-queue system built with .NET 8, Blazor Web App, EF Core, SQLite, cookie authentication, and xUnit.

Customers can register, upload print-ready artwork, choose a service and number of copies, and follow their orders. Staff and administrators can manage the service catalog, pricing, usage types, printers, users, payments, and one FIFO queue per printer.

## Main Features

### Customer Area

- Register, sign in, and sign out.
- View and edit profile name and email address.
- Upload, replace, or remove a PNG, JPG, JPEG, or WebP profile avatar up to 2 MB.
- Change a password.
- Browse active print services, usage types, and current prices.
- Upload PDF, image, EPS, AI, PSD, TIFF, WebP, SVG, or ZIP artwork up to 25 MB.
- Automatically capture file name, size, content type, uploader, copies, service, usage type, assigned printer, and creation time.
- Add file instructions such as size, color, finish, or material notes.
- Track queued, printing, ready, completed, and cancelled orders.
- View payments and download the original file.
- Cancel an order while it is still queued.

### Staff And Administrator Area

- Income dashboard based on the payment ledger.
- Outstanding work count and outstanding order value.
- Queue, printing, and ready-order metrics.
- Printer utilization by queued and completed job count.
- All-orders register with status and payment filters.
- One visible FIFO lane for every printer.
- Explicit start, mark-ready, complete, cancel, move-earlier, move-later, and same-usage reassignment actions.
- Service and price management without changing historical order totals.
- Usage-type management.
- Printer management with one dedicated usage type per printer.
- User role and account-status management.
- Immutable activity history for operational changes.

## Technology

- .NET 8 SDK
- Blazor Web App with Interactive Server render mode
- Entity Framework Core 8 with SQLite
- ASP.NET Core cookie authentication
- xUnit and SQLite in-memory integration tests
- Playwright for responsive browser and visual checks
- Plain CSS design tokens with no frontend runtime dependency

Wine is not required. The application runs directly on Linux, macOS, and Windows.

## Quick Start

### Prerequisites

- .NET 8 SDK
- Node.js and npm only if browser tests will be run

### Seed The Demo Data

From this directory:

```bash
npm run seed
```

The seed is idempotent. It creates missing demo records without duplicating existing users, services, printers, orders, or queue jobs.

To reset the database and uploaded demo files first:

```bash
npm run seed:reset
```

### Run The Application

```bash
dotnet run --project src/PrintingShopServices
```

Open:

```text
http://localhost:5119
```

`npm run dev` is an equivalent wrapper.

## Seeded Accounts

| Role | Email | Password |
|---|---|---|
| Administrator | `admin@printshop.local` | `Admin123!` |
| Staff | `staff@printshop.local` | `Staff123!` |
| Customer | `customer@printshop.local` | `Customer123!` |
| Customer | `maria@example.com` | `Customer123!` |
| Customer | `noah@example.com` | `Customer123!` |

The seed creates four usage types, eight services, six printers, fourteen orders, fourteen print jobs, four completed payments, and valid linked FIFO queues.

## Common Commands

```bash
# Build
npm run build

# Run .NET tests
npm test

# Seed without changing existing demo records
npm run seed

# Reset and reseed
npm run seed:reset

# Run browser and responsive checks
npm run test:ui

# Start the development server
npm run dev
```

The browser suite uses an isolated database at `/tmp/opencode/printing-shop-ui.db` with separate temporary upload and avatar directories, so it does not modify development data.

## Roles

### Customer

- Access only their own orders and files.
- Submit and cancel queued orders.
- View order and payment history.

### Staff

- Access the operations dashboard, all orders, and printer queue board.
- Start, reorder, reassign, cancel, and complete print work.
- Record payments.

### Administrator

- Include all staff permissions.
- Manage services, prices, usage types, printers, and users.
- Add and deactivate catalog records without deleting order history.

## Queue Model

Each printer owns one transactional FIFO queue. A queued print job stores:

- `PreviousJobId`
- `NextJobId`

The printer stores:

- `QueueHeadJobId`
- `QueueTailJobId`
- `ActiveJobId`

Only queued jobs are linked. Starting, cancelling, or reassigning a job detaches it from the chain and updates the printer pointers in the same database transaction.

The implementation maintains these invariants:

1. A printer has at most one head and one tail.
2. A queued job belongs to exactly one printer queue.
3. Every previous link has a reciprocal next link.
4. Every next link has a reciprocal previous link.
5. The first job has no previous link.
6. The last job has no next link.
7. Non-queued jobs have null queue links.
8. A job can only be reassigned to an active printer with the same usage type.

Queue mutations live in `Services/QueueService.cs`; UI components do not edit queue links directly.

## Pricing And Payments

Money is stored as integer cents. Each order snapshots:

- Service name
- Usage type name
- Price per copy
- Number of copies
- Total price

Changing a catalog price affects only future orders. Existing order totals remain unchanged.

Paid charges and refunds are stored in a payment ledger. The administrator income dashboard is the sum of paid charges minus paid refunds.

## File Handling

Uploaded artwork is stored outside `wwwroot` under:

```text
src/PrintingShopServices/App_Data/uploads
```

Profile avatars are stored separately under:

```text
src/PrintingShopServices/App_Data/avatars
```

Avatar files use generated per-user names, are limited to 2 MB, and accept only PNG, JPG, JPEG, and WebP files whose signatures match their declared type. The authenticated avatar endpoint never exposes another user's file.

The artwork download endpoint checks that a customer owns the order or that the requester is staff/admin. Stored artwork names are generated independently from user file names.

The server enforces:

- Maximum 25 MB size
- Supported extension allow-list
- Actual streamed size check
- File signature checks for PDF, PNG, JPEG, WebP, ZIP, and EPS
- Random storage names to prevent path traversal and name collisions

## Configuration

`src/PrintingShopServices/appsettings.json` contains the main settings:

```json
{
  "Database": {
    "Path": "App_Data/printing-shop.db"
  },
  "Storage": {
    "UploadPath": "App_Data/uploads",
    "AvatarPath": "App_Data/avatars",
    "MaxFileSizeBytes": 26214400,
    "MaxAvatarSizeBytes": 2097152
  }
}
```

ASP.NET Core environment variables can override them:

```bash
Database__Path=/var/lib/printing-shop/printing-shop.db \
Storage__UploadPath=/var/lib/printing-shop/uploads \
Storage__AvatarPath=/var/lib/printing-shop/avatars \
dotnet run --project src/PrintingShopServices
```

## Project Layout

```text
Printing Shop Services/
├── src/PrintingShopServices/
│   ├── Components/
│   │   ├── Layout/          Application shell and navigation
│   │   ├── Pages/           Customer and account pages
│   │   ├── Pages/Admin/     Operations and administration pages
│   │   └── Shared/          Reusable Blazor components
│   ├── Data/                EF Core context and model configuration
│   ├── Models/              Entities, enums, DTOs, and formatting
│   ├── Services/            Auth, profiles, catalog, files, avatars, orders, queue, dashboard, seed
│   ├── wwwroot/             Global stylesheet and browser interaction bridges
│   └── Program.cs           Host, authentication, endpoints, and startup
├── tests/PrintingShopServices.Tests/
├── tests/ui/                Playwright responsive and upload checks
├── package.json             Seed, build, test, and development wrappers
└── playwright.config.js
```

## Verification

The current implementation is verified with:

```bash
dotnet build PrintingShopServices.sln --no-restore
dotnet test PrintingShopServices.sln --no-restore
npm run test:ui
```

The .NET suite covers queue link integrity, FIFO start behavior, one-position reordering, same-usage reassignment, cancellation, price snapshots, upload validation, partial and full payments, registration, profile updates, avatar validation and replacement, password changes, seed idempotency, and dashboard totals.

The Playwright suite verifies real authentication, artwork upload, automatic metadata display, order creation, queue visibility, profile editing, avatar upload, the profile popover and its keyboard controls, console errors, equal-height administration panels, and page-level horizontal overflow at both 390px and 1100px.

## Native Window Options

The current deliverable is a browser-hosted Blazor Web App: `dotnet run` starts the ASP.NET Core server and opens the application in the default browser. It is not yet packaged as a native desktop executable, but the same application can be delivered in a real desktop window.

### Recommended: .NET MAUI Blazor Hybrid

For one shared .NET codebase and native Windows, macOS, and Android windows, extract the reusable Razor components, data layer, and domain services into a Razor Class Library and host them in a .NET 8 MAUI Blazor Hybrid application. Existing services and business rules can be reused; the layout and navigation can remain largely unchanged.

### Fastest: WebView2 Desktop Host

For a Windows desktop executable with the smallest change, add a WebView2 host that starts or connects to the existing ASP.NET Core application and displays it in a native window. This preserves the current UI exactly, but it is a desktop shell around the web application rather than a fully native control set.

A fully native XAML rewrite is possible but is not recommended when preserving the current Blazor screens and test coverage is the priority.

## Production Notes

Before deploying publicly:

- Serve the application over HTTPS.
- Persist ASP.NET Core Data Protection keys outside the application directory.
- Move the database, artwork uploads, and avatars to durable, backed-up storage.
- Replace `EnsureCreated` with versioned EF Core migrations for schema evolution.
- Replace development seed credentials and disable or remove the seed command in the deployed environment.
- Set restrictive file-system ACLs for uploaded artwork and profile avatars.
- Add centralized logging and monitoring.
