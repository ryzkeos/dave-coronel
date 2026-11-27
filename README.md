# Dave Coronel

The Array project for Dave Coronel.

## About

This repository holds Array, a calendar activity app. Pick a date, add tasks to it, and see the whole month at a glance. The project lives in the array folder: the backend with the accounts and the tasks api, the frontend with the calendar and the task panels, and the docs with the frontend rules.

Array shows a month calendar in the center of the page. Choose a date and the Add Task panel beside it adds a task to that date. The tasks of the selected date are listed below, where they can be marked done, edited or deleted. Every user sees only their own tasks.

The side navigation carries Calendar, Upcoming with the open tasks from today on, Completed and Settings. The settings hold the name, the week start with Monday or Sunday, the profile photo and the change password. The landing page sits under the log in and sign up dialogs, there is a profile menu, and the light and dark themes are both there. The date, time and select fields are custom, no native browser picker is shown, and on a phone the side navigation becomes a bar at the bottom.

The backend runs on port 4003 and the frontend on 6003. Sessions are HttpOnly cookies with bcrypt password hashes, and every task query is scoped to the logged in user. The frontend proxies the api to the backend, so the cookie stays on one origin and other devices on the same network can open the app at the computer address.

## Credits

- Author: ryzkeos
- Published: November 27, 2026
- Built with: React 19, TypeScript, Vite, Node.js, Express 5, SQLite
- Tests with: Vitest, Supertest, Testing Library

## Version history

### v0.1 (2026-11-27)

- Added the backend with the accounts, the sessions and the tasks api.
- Added the frontend with the month calendar, the task panels and the settings.
- Added the readme and the frontend rules.
