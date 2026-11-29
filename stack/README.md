# Course Atlas

The PLV CEIT course guide, from program down to a single course.

## About

Course Atlas helps students of the College of Engineering and Information Technology (CEIT) at Pamantasan ng Lungsod ng Valenzuela (PLV) find their courses. Information is split into five levels: Programs, Year Levels, Semesters, Courses and Course Information. A stack trail with Back and Forward buttons shows where you are and keeps navigation simple on phones and laptops. Admins add and edit every level with pictures. Users sign up with a name, email and password and can set a profile photo.

- Five levels: Programs, then a program (year levels), then a year level (semesters), then a semester (courses), then a course (units, hours, prerequisites, description).
- Admin tools on every page: Add, Edit and Delete.
- Header search with a filter by programs or courses.
- Mock curriculum for BSIT, BSCE and BSEE with year levels, semesters and courses, loaded on demand with `npm run seed:info`.
- Seed commands in `backend`: `npm run seed` creates the admin account (default admin@local.com, admin777), `npm run seed:info` loads the mock curriculum, and `npm run seed:reset` wipes everything.
- Shared `DateField`, `TimeField` and `DateTimeField` that open a popover (a bottom sheet under 40rem). Stored values are `YYYY-MM-DD`, `HH:MM` and `YYYY-MM-DDTHH:mm`.
- Shared `Row` component with an explicit `justify` for rows of buttons, chips and nav items.
- No native date, time or select pickers are shown.

The backend runs on port 4021 and the frontend on 6021. Both listen on all interfaces, the frontend proxies `/api` and `/uploads` to the backend, and private network origins are allowed by default, so another device on the same network opens the app at the host address. The data is stored in `backend/data/course_atlas.sqlite` and the uploads in `backend/data/uploads/`.

The program list follows the PLV article on Wikipedia. Course codes, titles, units and prerequisites are mock data made for presentation and are not the official curriculum. Replace them with the official PLV curriculum in the admin screens.

## Credits

- Author: ryzkeos
- Published: November 28, 2026
- Built with: React, TypeScript, Vite, Node.js, SQLite

## Version history

### v0.1 (2026-11-28)

- Added the five information levels, the sample curriculum, the search, the accounts, the profile photos and the admin tools.

### v0.2 (2026-11-28)

- Added the custom date, time and select controls and the shared Row layout.
- Added the global native control reset.

### v0.3 (2026-11-29)

- Page titles and subtitles now slide when they are wider than the screen instead of wrapping.
- Redesigned the homepage with a search bar, the five level path and live totals.

### v0.3.1 (2026-11-29)

- Changed the ports to 4021 for the backend and 6021 for the frontend.

### v0.3.2 (2026-11-29)

- Rebalanced the homepage on desktop with a smaller title, wider search bar, larger level cards and boxed totals.

### v0.4 (2026-11-29)

- Page titles and subtitles wrap again, with a smaller title size, instead of sliding.
- The database now starts empty. Added `npm run seed`, `npm run seed:info` and `npm run seed:reset`.
- Course, year level, semester and program descriptions are much longer.

### v0.5 (2026-11-29)

- The stack trail is now a real push and pop stack. Opening a page pushes it, Back pops it and Forward brings it back, so Back returns to the page you came from.
