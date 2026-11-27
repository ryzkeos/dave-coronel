# Array

A calendar activity app. Pick a date, add tasks to it, and see your whole month at a glance.

## About

Array shows a month calendar in the center of the page. Choose a date and the Add Task panel beside it adds a task to that date. The tasks of the selected date are listed below, where they can be marked done, edited or deleted. Every user sees only their own tasks.

The side navigation carries Calendar, Upcoming with the open tasks from today on, Completed and Settings. The settings hold the name, the week start with Monday or Sunday, the profile photo and the change password. The landing page sits under the log in and sign up dialogs, there is a profile menu, and the light and dark themes are both there. The date, time and select fields are custom, no native browser picker is shown, and on a phone the side navigation becomes a bar at the bottom, with every layout checked at 390 pixels.

The backend runs on port 4003 and the frontend on 6003. Sessions are HttpOnly cookies with bcrypt password hashes, and every task query is scoped to the logged in user. The frontend proxies the api to the backend, so the cookie stays on one origin and other devices on the same network can open the app at the computer address. In production the frontend origin is set with FRONTEND_ORIGIN.

The api needs a login for every route except health, signup and login. It answers with data, with data and meta, or with an error that carries a code, a message and the details. A task holds a plain calendar date, a title, notes, a start time or nothing for all day, a priority of low, medium or high, and the done flag.

## Credits

- Author: ryzkeos
- Published: November 27, 2026
- Built with: React 19, TypeScript, Vite, Node.js, Express 5, SQLite, Zod
- Tests with: Vitest, Supertest, Testing Library

## Version history

### v0.1 (2026-11-27)

- Added the month calendar with a task count on each date, the Today shortcut and the keyboard support.
- Added the Add Task panel with the title, the time, the priority and the notes.
- Added the task list of the selected date with the check, the edit and the delete.
- Added the side navigation with Calendar, Upcoming, Completed and Settings.
- Added the accounts with the log in and sign up dialogs, the profile menu, the profile photo and the light and dark themes.
