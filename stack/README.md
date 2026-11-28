# Course Atlas

The PLV CEIT course guide, from program down to a single course.

## About

Course Atlas helps students of the College of Engineering and Information Technology (CEIT) at Pamantasan ng Lungsod ng Valenzuela (PLV) find their courses. Information is split into five levels: Programs, Year Levels, Semesters, Courses and Course Information. A stack trail with Back and Forward buttons shows where you are and keeps navigation simple on phones and laptops. Admins add and edit every level with pictures. Users sign up with a name, email and password and can set a profile photo.

## Installation

Requires Node 22.13 or newer.

```
cd backend
npm install
cp .env.example .env
npm run dev
```

In a second terminal:

```
cd frontend
npm install
npm run dev
```

Set `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `SESSION_SECRET` in `backend/.env`. The first admin is created from these values on start.

## Usage

- Backend: http://0.0.0.0:4007. Frontend: http://0.0.0.0:6007. Both listen on all interfaces, so another device on the same network can open `http://<your_ip>:6007`.
- The frontend proxies `/api` and `/uploads` to the backend, so no extra setting is needed for other devices. Set `VITE_API_URL` only if the backend runs elsewhere, and add that frontend address to `CORS_ORIGINS`.
- Private network origins are allowed by default (`CORS_ALLOW_LAN=true`). Turn it off in production.
- Levels: Programs, then a program (year levels), then a year level (semesters), then a semester (courses), then a course (units, hours, prerequisites, description).
- Admin: use the Add, Edit and Delete buttons on each page.
- Search: use the search box in the header. Filter by programs or courses.
- Sample data: on the first start the database is filled with BSIT, BSCE and BSEE, with year levels, semesters and courses. The program list follows the PLV article on Wikipedia. Course codes, titles, units and prerequisites are sample data and not the official curriculum. Replace them with the official PLV curriculum in the admin screens. Set `SEED_SAMPLE_DATA=false` to start empty. Delete the sqlite file to reseed.
- Controls: no native date, time or select pickers are used. The shared `DateField`, `TimeField` and `DateTimeField` open a popover (a bottom sheet under 40rem). Stored values are `YYYY-MM-DD`, `HH:MM` and `YYYY-MM-DDTHH:mm`. Rows of buttons, chips and nav items use the shared `Row` component with an explicit `justify`.
- Data is stored in `backend/data/course_atlas.sqlite`. Uploads go to `backend/data/uploads/`.

## Credits

Author: ryzkeos. Published: 2026-11-28.

## Version history

- v0.2: custom date, time and select controls, shared Row layout, global native control reset.
- v0.1: first release with five information levels, sample curriculum, search, accounts, profile photos and admin tools.
