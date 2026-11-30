# Printing Shop Services

A complete print-order and printer-queue system built with .NET 8, Blazor Web App, EF Core, SQLite, cookie authentication, and xUnit.

## About

Printing Shop Services helps a print shop run its orders from upload to pickup. Customers register, upload artwork, choose a service and the number of copies, and follow their orders through queued, printing, ready and completed. Staff and administrators manage the service catalog, the pricing, the usage types, the printers, the users, the payments and one FIFO queue per printer.

The customer area has registration, sign in, profile editing, an avatar upload up to 2 MB, a password change, a browse of active services with prices, an artwork upload up to 25 MB that accepts PDF, image, EPS, AI, PSD, TIFF, WebP, SVG and ZIP, file instructions such as size, color, finish or material, a track of the order status and payments, and the ability to cancel a queued order.

The staff and administrator area has an income dashboard from the payment ledger, an outstanding work count and value, queue and printer metrics, one visible FIFO lane for every printer, explicit start, mark ready, complete, cancel, move earlier, move later and same-usage reassignment actions, service and price management without changing historical totals, usage type and printer management, user role and account status management, and an immutable activity history for every operational change.

Money is stored as integer cents. Each order snapshots the service name, the usage type name, the price per copy, the number of copies and the total price. Changing a catalog price affects only future orders. Paid charges and refunds are stored in a payment ledger, and the administrator income dashboard is the sum of paid charges minus paid refunds.

The queue model is a real linked-list FIFO per printer. A queued job stores the previous and next job ids, and the printer stores the head, tail and active job ids. The invariants are maintained in `Services/QueueService.cs`: a printer has at most one head and one tail, a queued job belongs to exactly one printer queue, every previous link has a reciprocal next link, the first job has no previous link, the last job has no next link, non-queued jobs have null queue links, and a job can only be reassigned to an active printer with the same usage type.

Uploaded artwork is stored outside `wwwroot` under `src/PrintingShopServices/App_Data/uploads`, and profile avatars under `App_Data/avatars`. The server enforces a 25 MB maximum, an extension allow-list, actual streamed size, file signature checks for PDF, PNG, JPEG, WebP, ZIP and EPS, and random storage names to prevent path traversal and name collisions.

The database is SQLite through EF Core 8. The application runs on Linux, macOS and Windows without Wine. The server listens on `http://localhost:5119`. `npm run seed` creates the administrator only. `npm run seed:info` also loads four usage types, eight services, six printers, fourteen orders, fourteen print jobs, four completed payments, and valid linked FIFO queues, plus a staff member and three customers. `npm run seed:reset` wipes the database and the uploaded files.

## Credits

- Author: ryzkeos
- Published: November 27, 2026
- Built with: .NET 8, Blazor Web App, EF Core, SQLite, xUnit, Playwright

## Version history

### v0.2 (2026-11-30)

- Added `npm run seed` for the default administrator, `npm run seed:reset` to wipe everything and `npm run seed:info` for the mockup information.
- Removed the hardcoded demo records from the default start.

### v0.1 (2026-11-27)

- Added the customer area with registration, profile, avatar, password, artwork upload and order tracking.
- Added the staff and administrator area with the dashboard, the queue board, the catalog, the printers, the users and the activity log.
- Added the linked-list FIFO queue per printer with start, reorder, reassign and cancel in the same transaction.
- Added the price snapshots, the payment ledger and the income dashboard.
- Added the file handling with upload validation, signature checks and random storage names.