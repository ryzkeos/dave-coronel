# Dave Coronel

Two projects for Dave Coronel: Dayline, a calendar activity app, and Team Roster, a sports roster manager.

## About

This repository holds two systems.

The Array project is Dayline, a calendar activity app. Pick a date, add tasks to it and see the whole month at a glance. The month calendar sits in the center, the Add Task panel beside it adds a task to the chosen date, and the tasks of the selected date are listed below where they can be marked done, edited or deleted. The side navigation carries Calendar, Upcoming, Completed and Settings, the accounts have log in and sign up dialogs, and the light and dark themes are both there. The layout fits the screen, with the header and the side navigation always in view and the task table as the only scrolling part. It lives in the array folder, with the backend, the frontend and the frontend rules.

The Linked List project is Team Roster, a sports roster manager. Players register with a full profile, apply to a team and wait for review, staff approve or reject each application, and an approved player joins the official roster with a position and a jersey number. The roles are admin, coach, player and viewer, and they are enforced by the backend. The events cover practices, games, tryouts and meetings with replies, attendance and scores, and the audit log keeps the approvals, the rejections, the releases and the role changes. It lives in the linked_list folder, under sports_roster-v0.1.

Both systems are built the same way. The backend is Node with TypeScript over a local SQLite file, the frontend is React with TypeScript, and the frontend proxies the api to the backend so the cookie stays on one origin and another device on the same network needs one address only.

## Credits

- Author: ryzkeos
- Published: November 27, 2026
- Part of the Arkeos ecosystem
- Built with: React, TypeScript, Vite, Next.js, Node.js, Express, SQLite, Zod

## Version history

### v0.1 (2026-11-27)

- Added Dayline, the array project, with the accounts, the tasks api, the month calendar, the task panels and the settings.
- Added Team Roster, the linked list project, with the roles, the player profiles, the applications, the rosters, the events, the sports setup and the audit log.

### v0.2.0 (2026-11-27)

- Renamed the Array app to Dayline and dropped the brand emphasis on the landing page.
- Fit Dayline to the screen height, turned the task list into a table and justified the buttons.
