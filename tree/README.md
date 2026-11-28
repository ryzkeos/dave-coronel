# Exam Tree

Quizzes and examinations, organized by subject.

## About

Exam Tree helps teachers and admins create, organize, and manage quizzes and examination questions in one tree. Students browse the same tree, open a quiz file, and answer it.

The tree always runs 7 levels deep, from the top to a quiz file:

1. All Subjects
2. Subject
3. Subject Category
4. Week Number
5. Topic
6. Assessment Type
7. Quiz File

Pick any quiz file and its questions open in a separate panel beside the tree. Teachers add, edit, and delete questions there. Students start the quiz from the same panel, answer it with a timer, and get a scored review.

Main features:

- Roles: admin, teacher, student, with the backend enforcing every permission.
- Question types: multiple choice, true or false, identification.
- Quiz settings: time limit, passing score, attempts allowed, open and close dates, shuffle, show answers.
- Auto-saved progress, auto-submit when time runs out, and server-side grading.
- Dashboards per role, attempt history, student results per quiz.
- Admin user management and an activity log.
- Custom date and time pickers that look and work the same in every browser, with no native pickers.
- Light and dark themes, fully responsive from phones to desktops.

## Usage

Requirements: Node.js 22 or newer.

```bash
cd tree
npm run install_all
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
npm run seed
npm run dev
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:4000/api
- Other devices on the same network: open http://YOUR_LAN_IP:3000. Both servers listen on all interfaces and CORS allows every origin.

`npm run seed` wipes the database and loads mock data: 9 users, 4 subjects, 16 quiz files, 64 questions, and sample attempts.

Seeded accounts (password for all: `Password123`):

| Role | Email |
| --- | --- |
| Admin | alexis.rivera@school.test |
| Teacher | maria.santos@school.test |
| Teacher | daniel.reyes@school.test |
| Student | ana.cruz@school.test (and 5 more students) |

Roles:

| Role | Can do |
| --- | --- |
| Admin | Everything, including users and the activity log |
| Teacher | Add tree items anywhere, edit and delete their own, manage their own quizzes and questions, see their students' results |
| Student | Browse published quizzes, answer them, review their own results |

Other scripts: `npm run build`, `npm run typecheck`. For production run `npm run build`, then `npm start --prefix backend` and `npm start --prefix frontend`. `BACKEND_URL` is read at build time. Set `COOKIE_SECURE=true` behind HTTPS.

Notes:

- Student accounts can sign up on their own. Teacher and admin accounts are created by an admin.
- The frontend calls `/api` and Next proxies it to the backend, so session cookies stay same-origin and HttpOnly.
- Route files live in `frontend/src/app` because Next uses the App Router.
- Dates are stored as `YYYY-MM-DD`, times as `HH:MM` in 24 hours, and date-times as `YYYY-MM-DDTHH:mm`. Quiz open and close times are sent to the API as UTC.

Structure:

```text
tree/
  backend/    express, typescript, better-sqlite3 (src/routes, services, db, middleware)
  frontend/   next, react, typescript (src/app, components, services, state, shared)
  README.md
```

Shared resources (reuse before building new ones):

- Components: `frontend/src/components/common` (button, icon_button, icon, text_field, select_field, toggle_field, search_field, tabs, modal, confirm_dialog, toast, banner, badge, card, stat_card, link_row, table_wrapper, pagination, skeleton, empty_state, error_state, page_head, section_head, marquee, responsive_label)
- Layout and pickers (new in v0.2): `row` (same-type rows with an explicit justify), `popover` (portal, flips above, bottom sheet on phones), `date_field`, `time_field`, `date_time_field`, `picker_trigger`, `card_grid.module.css`
- Date helpers: `frontend/src/shared/utils/date_utils.ts`
- Design tokens: `frontend/src/styles/tokens.css`, base rules: `frontend/src/styles/base.css`
- Text casing: `frontend/src/shared/utils/format_text.ts`, formatters: `formatters.ts`
- Hooks: `frontend/src/shared/hooks` (use_async_data, use_debounced_value, use_page_title, use_media_query)
- API client and services: `frontend/src/services`
- Backend helpers: `backend/src/utils` (validate, errors, helpers, activity), grading: `backend/src/services/quiz_service.ts`

## Credits

- Author: ryzkeos
- Published: November 28, 2026
- Stack: Next, React, TypeScript, Express, SQLite

## Version History

- v0.2: custom date, time, and date-time pickers replace native inputs, one global block hides native browser controls, and every same-type row (button groups, nav, tabs, stat cards, chips, card grids) now uses the shared `Row` with explicit justify.
- v0.1: first release with the 7 level quiz tree, roles, quiz taking and grading, dashboards, admin tools, and seed data.
