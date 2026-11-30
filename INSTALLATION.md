# Installation

How to set up and run each system in this repository.

## Prerequisites

- Node.js 22.13 or newer and npm for Dayline Tracker, Team Roster, TraceNet, Course Atlas and Exam Tree.
- .NET 8 SDK for Printing Shop Services.
- No database server is needed. Every system uses a local SQLite file that is created on the first start.

Each system is independent. Run only the one you need.

## Dayline Tracker (array)

```bash
cd array/backend
npm install
cp .env.example .env
npm run seed
npm run dev
```

In a second terminal:

```bash
cd array/frontend
npm install
npm run dev
```

- Backend: http://localhost:4013
- Frontend: http://localhost:6013
- Admin account: `admin@local.com` / `admin777` (John Ruenz). Change it with `SEED_ADMIN_*` in `.env`.
- `npm run seed` creates the admin account.
- `npm run seed:info` adds mockup tasks for the admin and two mock accounts (`maya.santos@local.com` and `luis.reyes@local.com`, password `mockup777`), for the presentation.
- `npm run seed:reset` wipes everything in the database. Run `npm run seed` after it to create the admin again.
- To use it from another device on the network, open `http://<computer-ip>:6013`. The frontend proxies `/api` to the backend.

## Team Roster (linked-list)

```bash
cd linked-list/backend
npm install
cp .env.example .env
npm run dev
```

In a second terminal:

```bash
cd linked-list/frontend
npm install
cp .env.example .env
npm run dev
```

- Backend: http://localhost:4011
- Frontend: http://localhost:6011
- Admin account: `admin@local.com` / `admin777` (John Ruenz). Change it with `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_NAME` in `backend/.env`.
- `npm run seed` creates the admin account and the four starter sports.
- `npm run seed:info` adds the mock data for the presentation: coaches, a viewer, players, five teams, applications in every status, rosters, events, attendance and the audit log. The demo accounts use the password `demo12345` (`coach.reyes@local.com`, `coach.santos@local.com`, `viewer@local.com`, `player01@local.com` and up).
- `npm run seed:reset` wipes the database and the uploaded photos, then creates the admin again. Run `npm run seed:info` after it to load the mock data.

## TraceNet (graph)

```bash
cd graph/backend
npm install
cp .env.example .env
```

Optionally change the `SEED_` values in `graph/backend/.env`, then:

```bash
npm run seed
npm run seed:info
npm run dev
```

In a second terminal:

```bash
cd graph/frontend
npm install
npm run dev
```

- Backend: http://localhost:4014
- Frontend: http://localhost:6014
- `npm run seed` creates the admin account only. Default: `admin@local.com` and `admin777`, named John Ruenz.
- `npm run seed:info` loads all the mockup data for the demo, and adds the tracer and viewer accounts.
- `npm run seed:reset` wipes everything, including accounts. Run `npm run seed` again after it.
- The map data page reads the OpenStreetMap extract in `backend/osm_data`.

## Printing Shop Services (queue)

Requires the .NET 8 SDK.

```bash
cd queue
dotnet build PrintingShopServices.sln
dotnet run --project src/PrintingShopServices
```

Or, with the npm helper scripts:

```bash
cd queue
npm install
npm run dev
```

- Server: http://localhost:5119
- `npm run seed` creates the admin only: `admin@local.com` / `admin777` (John Ruenz). Change it with `Seed__AdminEmail`, `Seed__AdminPassword` and `Seed__AdminName`.
- `npm run seed:reset` wipes the database and the uploaded files. Run `npm run seed` after it to create the admin again.
- `npm run seed:info` adds the mock information: 4 usage types, 8 services, 6 printers, 14 orders with print jobs and payments, and 4 accounts. The mock accounts use the password `mockup777`, for example `sam.staff@local.com` (staff) and `jamie.cruz@local.com` (customer).
- The database and the uploads live under `queue/src/PrintingShopServices/App_Data`.
- Tests: `npm run test` and `npm run test:ui`.

## Course Atlas (stack)

```bash
cd stack/backend
npm install
cp .env.example .env
npm run dev
```

Set `SESSION_SECRET` in `stack/backend/.env` before the first start. The admin values are optional. Then, in a second terminal:

```bash
cd stack/frontend
npm install
npm run dev
```

- Backend: http://localhost:4021
- Frontend: http://localhost:6021
- The database starts empty. Run these in `stack/backend`:
  - `npm run seed` creates the admin account. The defaults are `admin@local.com` and `admin777`, named John Ruenz. Change them with `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`.
  - `npm run seed:info` adds the mock curriculum: 3 programs, 12 year levels, 25 semesters and 132 courses with full descriptions.
  - `npm run seed:reset` wipes everything, including users and uploaded files. Run `npm run seed` again afterwards.
- The database is `backend/data/course_atlas.sqlite` and the uploads are `backend/data/uploads`.

## Exam Tree (tree)

```bash
cd tree
npm run install_all
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
npm run seed
npm run dev
```

- Frontend: http://localhost:6020
- Backend: http://localhost:4020
- `npm run seed` wipes the database and creates only the admin: John Ruenz, `admin@local.com`, password `admin777`.
- `npm run seed:info` adds the mock information: 4 subjects, 16 quiz files, 64 questions, 2 teachers, 6 students and sample attempts. The mock accounts use the password `Password123`, for example `maria.santos@school.test` and `ana.cruz@school.test`.
- `npm run seed:reset` wipes the whole database again.
- Students can sign up on their own. Teacher and admin accounts are created by an admin.
- Production: `npm run build`, then `npm start --prefix backend` and `npm start --prefix frontend`.

## Checks

```bash
# Dayline Tracker
cd array/backend && npm test && npm run typecheck
cd array/frontend && npm test && npm run build

# Team Roster
cd linked-list/backend && npm run typecheck
cd linked-list/frontend && npm run typecheck && npm run build

# TraceNet
cd graph/backend && npm run typecheck
cd graph/frontend && npm run build

# Printing Shop Services
cd queue && npm run test

# Course Atlas
cd stack/backend && npm run typecheck
cd stack/frontend && npm run build

# Exam Tree
cd tree && npm run typecheck && npm run build
```

## Notes

- Every backend listens on all interfaces, so another device on the same network can reach it through the frontend address.
- The frontends proxy `/api` to their backend, so the session cookie stays on one origin.
- The SQLite files and the uploads are local and are not committed. Delete a database file to recreate it on the next start.
