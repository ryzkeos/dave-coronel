# Dayline Tracker

A calendar activity app. Pick a date, add tasks to it, and see your whole month at a glance.

## About

Dayline Tracker shows a month calendar in the center of the page. Choose a date and the Add Task panel beside it adds a task to that date. The tasks of the selected date are listed below, where you can mark them done, edit them or delete them. Every user sees only their own tasks.

- Month calendar with a task count on each date, Today shortcut and keyboard support (arrow keys, Page Up and Page Down, Home and End)
- Add Task panel with title, time (15 minute steps or All Day), priority and notes, with an empty state until a date is selected
- Task list of the selected date with check, edit and delete
- Side navigation: Calendar, Upcoming (open tasks from today on), Completed, Profile
- Header: your picture and name open the Profile page, and a Log Out icon button ends the session
- Profile: your picture with a small edit button on its lower right to change it, your name, email and task counts, with forms for your details (name, week start) and password
- A landing page that fills the screen, with log in and sign up dialogs over it, and light and dark themes
- Custom date picker, time and select fields. No native browser pickers are shown.
- Fits the screen: the header and side navigation are always in view, and the calendar, Add Task panel and task table share the screen height. Only the task table scrolls inside itself.
- Tasks are a table with aligned Time, Priority and Actions columns
- Phones: the side navigation becomes a bar at the bottom, priority becomes a colored dot, and every layout was checked at 390px

The backend runs on port 4013 and the frontend on 6013. Sessions are HttpOnly cookies with bcrypt password hashes, and every task query is scoped to the logged in user. The frontend proxies the api to the backend, so the cookie stays on one origin and other devices on the same network can open the app at the computer address.

## Credits

- Author: ryzkeos
- Published: November 28, 2026
- Built with: React 19, TypeScript, Vite, Node.js, Express 5, SQLite, Zod
- Tests with: Vitest, Supertest, Testing Library

## Version history

### v0.1 (2026-11-27)

- Added the backend with the accounts, the sessions and the tasks api.
- Added the frontend with the month calendar, the task panels and the settings.
- Added the readme and the frontend rules.

### v0.2.0 (2026-11-27)

- Renamed the app to Dayline and dropped the brand emphasis on the landing page.
- Fit the app to the screen height, with the header and the side navigation always in view.
- Turned the task list into a table with aligned Time, Priority and Actions columns.
- Justified the buttons and added the screen fit, table and button rules to the frontend docs.

### v0.3.0 (2026-11-28)

- Renamed the app to Dayline Tracker in the backend and the frontend config.
- Added the profile page, the header profile block and the log out icon button.
- Centered the calendar dates with the task count, stopped the Add Task panel from clipping, and kept the labels on one line.
- Added the shared popover, row, custom time picker and date time field.
- Replaced the native date, time and select controls with the shared fields.
- Added the shared resources and frontend rules to the docs.

### v0.4.0 (2026-11-29)

- Redesigned the landing page so it fills the screen, with a small name badge, a month preview and feature chips.
- Changed the log in dialog title to Dayline Tracker and fixed its line height.
- Made buttons that share a row, or stand alone in one, grow to fill the row, so they span the full width on phones.
- Replaced the Change Photo and Remove Photo buttons with an edit icon on the lower right of the profile picture.

### v0.5.0 (2026-11-29)

- Added `npm run seed` to create the admin account (John Ruenz, admin@local.com).
- Added `npm run seed:reset` to wipe the database, and `npm run seed:info` to add mockup accounts and tasks for the presentation.
- Replaced the demo account settings with admin account settings in the backend environment.

### v0.5.1 (2026-11-30)

- Replaced the plain calendar icon with a new Dayline Tracker logo: a calendar with binder rings, a day line and an amber dot for today.
- Used the logo in the header and on the landing page.
- Updated the browser tab icon to the logo on its blue background, with PNG versions for browsers that do not use SVG icons and for phone home screens.
