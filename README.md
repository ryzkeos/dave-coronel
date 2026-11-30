# Dave Coronel

Six projects for Dave Coronel: Dayline Tracker, Team Roster, TraceNet, Printing Shop Services, Course Atlas and Exam Tree.

This release on main ships the Graph, the Linked List and the Tree. The Array, the Queue and the Stack keep their earlier main snapshots until they are finished.

## About

This repository holds six systems.

The Array project is Dayline Tracker, a calendar activity app. Pick a date, add tasks to it and see the whole month at a glance. The month calendar sits in the center, the Add Task panel beside it adds a task to the chosen date, and the tasks of the selected date are listed below where they can be marked done, edited or deleted. The side navigation carries Calendar, Upcoming, Completed and Profile, the header profile block opens the profile page, and a log out icon button ends the session. The custom date, time and select pickers replace the native controls, the light and dark themes are both there, and the layout fits the screen with the task table as the only scrolling part. It lives in the array folder.

The Linked List project is Team Roster, a sports roster manager. Players register with a full profile, apply to a team and wait for review, staff approve or reject each application, and an approved player joins the official roster with a position and a jersey number. The roles are admin, coach, player and viewer, and they are enforced by the backend. The events cover practices, games, tryouts and meetings with replies, attendance and scores, and the audit log keeps the approvals, the rejections, the releases and the role changes. The custom pickers and the shared Row layout are used across the pages. A linked list is a chain of nodes where each node holds its data and points to the next node and to the previous one. Here every player on a roster is a node, and the lineup order is stored only as those prev and next pointers, with a head and a tail on the team. Approving a player appends a node, releasing a player unlinks it, and moving a player in the lineup rewires its neighbors without renumbering anyone. The team page spotlights the lineup like a sports highlight reel, starting at the head and moving to the next player every 5 seconds, and the same highlight moves down the roster table. It lives in the linked-list folder.

The Graph project is TraceNet, a disease contact tracing system on a people graph. People are nodes and contacts are edges from reported contacts, shared places and times, and household members. A positive test creates a case and the trace walks the graph to four degrees, scoring each contact as high, medium or low risk and suggesting quarantine and test dates. It has a network explorer with force layout, a likely source finder, a transmission tree with superspreaders, a hotspot map of places with infectious visitors, an outbreak simulator, daily check-ins, tasks, alerts and CSV reports. The map data page imports OpenStreetMap data, draws the road layer and finds routes. It lives in the graph folder.

The Queue project is Printing Shop Services, a complete print-order and printer-queue system built with .NET 8, Blazor Web App, EF Core, SQLite, cookie authentication and xUnit. Customers register, upload artwork, choose a service and copies, and follow their orders. Staff and administrators manage the service catalog, the pricing, the usage types, the printers, the users, the payments and one FIFO queue per printer. Money is stored as integer cents, each order snapshots the service and price, and the queue is a real linked list per printer with head, tail and active job pointers. It lives in the queue folder.

The Stack project is Course Atlas, the PLV CEIT course guide. The information runs five levels from Programs to Course Information, a stack trail with Back and Forward buttons shows where you are, and admins add and edit every level with pictures. Users sign up with a name, email and password and can set a profile photo. The sample data covers BSIT, BSCE and BSEE, and the custom pickers and the shared Row layout are used across the pages. It lives in the stack folder.

The Tree project is Exam Tree, a quiz and examination system. Quizzes are organized in a tree seven levels deep from All Subjects to a Quiz File. Teachers add, edit and delete questions in the panel beside the tree, students answer with a timer and get a scored review, and the dashboards, the attempt history, the admin user management and the activity log cover the rest. It lives in the tree folder.

The Array, Linked List, Graph, Stack and Tree projects share the same shape: Node with TypeScript over a local SQLite file, React with TypeScript, and the frontend proxies the api to the backend. The Queue project uses .NET 8 and Blazor.

## Credits

- Author: ryzkeos
- Published: November 28, 2026
- Part of the Arkeos ecosystem
- Built with: React, TypeScript, Vite, Next.js, Node.js, Express, SQLite, Zod, .NET 8, Blazor, EF Core

## Version history

### v1.0.0 (2026-11-30)

- Released TraceNet, Team Roster and Exam Tree together as v1.0.0.

### v0.1 (2026-11-27)

- Added Dayline, the array project, with the accounts, the tasks api, the month calendar, the task panels and the settings.
- Added Team Roster, the linked list project, with the roles, the player profiles, the applications, the rosters, the events, the sports setup and the audit log.
- Added TraceNet, the graph project, with the people graph, the contact tracing, the network explorer, the outbreak simulation and the alerts.
- Added Printing Shop Services, the queue project, with the customer area, the staff operations, the linked-list FIFO queues and the income dashboard.

### v0.2.0 (2026-11-27)

- Renamed the Array app to Dayline and dropped the brand emphasis on the landing page.
- Fit Dayline to the screen height, turned the task list into a table and justified the buttons.

### v0.3.0 (2026-11-28)

- Renamed Dayline to Dayline Tracker and added the profile page, the header profile block and the log out icon button.
- Added the shared popover, row and custom date, time and select pickers to Dayline and Team Roster.
- Added the OpenStreetMap import, the road layer, the area picker and the route tool to TraceNet.
- Added Course Atlas, the stack project, with the five information levels, the search, the accounts and the admin tools.
- Added Exam Tree, the tree project, with the 7 level quiz tree, the roles, the quiz taking, the grading and the dashboards.

### v0.4.0 (2026-11-28)

- Replaced the native date, time and select controls with custom pickers and added the shared Row layout to TraceNet.
- Added the custom date, time and select controls and the shared Row layout to Course Atlas.
- Replaced the native date and time inputs with custom pickers and added the shared Row layout to Exam Tree.
