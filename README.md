# Dave Coronel

Four projects for Dave Coronel: Dayline, Team Roster, TraceNet and Printing Shop Services.

## About

This repository holds four systems.

The Array project is Dayline, a calendar activity app. Pick a date, add tasks to it and see the whole month at a glance. The month calendar sits in the center, the Add Task panel beside it adds a task to the chosen date, and the tasks of the selected date are listed below where they can be marked done, edited or deleted. The side navigation carries Calendar, Upcoming, Completed and Settings, the accounts have log in and sign up dialogs, and the light and dark themes are both there. The layout fits the screen, with the header and the side navigation always in view and the task table as the only scrolling part. It lives in the array folder.

The Linked List project is Team Roster, a sports roster manager. Players register with a full profile, apply to a team and wait for review, staff approve or reject each application, and an approved player joins the official roster with a position and a jersey number. The roles are admin, coach, player and viewer, and they are enforced by the backend. The events cover practices, games, tryouts and meetings with replies, attendance and scores, and the audit log keeps the approvals, the rejections, the releases and the role changes. It lives in the linked_list folder, under sports_roster-v0.1.

The Graph project is TraceNet, a disease contact tracing system on a people graph. People are nodes and contacts are edges from reported contacts, shared places and times, and household members. A positive test creates a case and the trace walks the graph to four degrees, scoring each contact as high, medium or low risk and suggesting quarantine and test dates. It has a network explorer with force layout, a likely source finder, a transmission tree with superspreaders, a hotspot map of places with infectious visitors, an outbreak simulator, daily check-ins, tasks, alerts and CSV reports. It lives in the graph folder.

The Queue project is Printing Shop Services, a complete print-order and printer-queue system built with .NET 8, Blazor Web App, EF Core, SQLite, cookie authentication and xUnit. Customers register, upload artwork, choose a service and copies, and follow their orders. Staff and administrators manage the service catalog, the pricing, the usage types, the printers, the users, the payments and one FIFO queue per printer. Money is stored as integer cents, each order snapshots the service and price, and the queue is a real linked list per printer with head, tail and active job pointers. It lives in the queue folder.

The Array, Linked List and Graph projects share the same shape: Node with TypeScript over a local SQLite file, React with TypeScript, and the frontend proxies the api to the backend. The Queue project uses .NET 8 and Blazor.

## Credits

- Author: ryzkeos
- Published: November 27, 2026
- Part of the Arkeos ecosystem
- Built with: React, TypeScript, Vite, Next.js, Node.js, Express, SQLite, Zod, .NET 8, Blazor, EF Core

## Version history

### v0.1 (2026-11-27)

- Added Dayline, the array project, with the accounts, the tasks api, the month calendar, the task panels and the settings.
- Added Team Roster, the linked list project, with the roles, the player profiles, the applications, the rosters, the events, the sports setup and the audit log.
- Added TraceNet, the graph project, with the people graph, the contact tracing, the network explorer, the outbreak simulation and the alerts.
- Added Printing Shop Services, the queue project, with the customer area, the staff operations, the linked-list FIFO queues and the income dashboard.

### v0.2.0 (2026-11-27)

- Renamed the Array app to Dayline and dropped the brand emphasis on the landing page.
- Fit Dayline to the screen height, turned the task list into a table and justified the buttons.