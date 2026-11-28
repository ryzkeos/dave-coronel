# Dayline Tracker

A calendar activity app. Pick a date, add tasks to it, and see your whole month at a glance.

## About

Dayline Tracker shows a month calendar in the center of the page. Choose a date and the Add Task panel beside it adds a task to that date. The tasks of the selected date are listed below, where you can mark them done, edit them or delete them. Every user sees only their own tasks.

- Month calendar with a task count on each date, Today shortcut and keyboard support (arrow keys, Page Up and Page Down, Home and End)
- Add Task panel with title, time (15 minute steps or All Day), priority and notes, with an empty state until a date is selected
- Task list of the selected date with check, edit and delete
- Side navigation: Calendar, Upcoming (open tasks from today on), Completed, Profile
- Header: your picture and name open the Profile page, and a Log Out icon button ends the session
- Profile: your picture, name, email and task counts, with forms for your details (name, week start) and password
- Log in and sign up dialogs over a landing page, profile menu, light and dark themes
- Custom date picker, time and select fields. No native browser pickers are shown.
- Fits the screen: the header and side navigation are always in view, and the calendar, Add Task panel and task table share the screen height. Only the task table scrolls inside itself.
- Tasks are a table with aligned Time, Priority and Actions columns
- Phones: the side navigation becomes a bar at the bottom, priority becomes a colored dot, and every layout was checked at 390px

## Stack

- Frontend: React 19, TypeScript, Vite, react-router-dom (port 6003)
- Backend: Node, Express 5, TypeScript, zod, SQLite with better-sqlite3 (port 4003)
- Auth: HttpOnly cookie sessions, bcrypt password hashes. Every task query is scoped to the logged in user.
- Tests: vitest, supertest, testing-library

## Installation

```
cd backend
npm install
cp .env.example .env
npm run seed
cd ../frontend
npm install
```

`npm run seed` creates a demo account with sample tasks (`demo@example.com` / `demo_pass_1`).

## Usage

Run both servers in two terminals.

```
cd backend && npm run dev
cd frontend && npm run dev
```

Open http://localhost:6003. The frontend proxies `/api` to the backend, so the cookie stays on one origin.

To use it from another device on the same network, open `http://<your computer ip>:6003`. The backend accepts private network origins outside production. In production set `FRONTEND_ORIGIN` to the real address.

Checks:

```
cd backend && npm test && npm run typecheck
cd frontend && npm test && npm run build
```

## API

All routes need a login except health, signup and login. Responses are `{ data }`, `{ data, meta }` or `{ error: { code, message, details? } }`.

| Method | Path | What it does |
| --- | --- | --- |
| GET | /api/health | Server status |
| POST | /api/auth/signup, /api/auth/login, /api/auth/logout | Account session |
| GET | /api/auth/me | The logged in user |
| PATCH | /api/auth/profile | Name and week start |
| POST | /api/auth/change_password | Change password |
| PUT, GET, DELETE | /api/auth/avatar | Profile photo (png, jpeg, webp, up to 2 MB) |
| GET | /api/tasks | List tasks. Optional filters: `from`, `to`, `done`, `q`, `limit` |
| POST | /api/tasks | Add a task |
| GET, PATCH, DELETE | /api/tasks/:id | Read, change or delete a task |

A task has `task_date` ("2099-03-10", a plain calendar date), `title`, `notes`, `start_time` ("09:30" or null for all day), `priority` (low, medium, high) and `done`.

## Shared Resources

Reusable pieces in `frontend/src/components/common`:

- `Row`: lays out children of one kind (buttons, nav items, stat cards) with `justify` (start, center, end, between, around, evenly) and `wrap`. Children keep their natural size.
- `Popover`: a layer in a portal that opens below its field or flips above, becomes a bottom sheet on small screens, and closes on outside click or Escape without closing a dialog under it.
- `DateField`: custom calendar with month and year selects, Today and Clear. Value is `YYYY-MM-DD`.
- `TimeField`: custom hour, minute (5 minute steps) and AM or PM picker. Value is `HH:MM`.
- `DateTimeField`: a `DateField` and a `TimeField` in a `Row`. Value is `YYYY-MM-DDTHH:mm`.
- `SelectField`, `TextField`, `TextAreaField`, `Modal`, `Icon`, `ResponsiveLabel`, `TableWrapper`
- Native date, time, spinner, clear and file controls are hidden globally in `styles/components.css`.

## Folders

```
array/
  backend/   src (config, core, infrastructure, modules/auth, modules/tasks), tests, scripts
  frontend/  src (components, pages, layouts, services, state, shared, styles), tests
  docs/      frontend_rules.md
  README.md
```

## Credits

Built for Dave Coronel.

## Version History

- v0.1: calendar, tasks, auth, settings, themes
- v0.2: profile page, Dayline Tracker name, shared Popover, Row, custom time picker and DateTimeField
