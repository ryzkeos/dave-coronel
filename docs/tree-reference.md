# Exam Tree reference

The detailed notes for the Exam Tree system: the setup commands, the seeded accounts, the roles, the folder layout and the shared resources. The project readme keeps only the About, the Credits and the Version history.

## Requirements

Node.js 22 or newer.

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

## Seeded accounts

Password for all: `Password123`.

| Role | Email |
| --- | --- |
| Admin | alexis.rivera@school.test |
| Teacher | maria.santos@school.test |
| Teacher | daniel.reyes@school.test |
| Student | ana.cruz@school.test (and 5 more students) |

## Roles

| Role | Can do |
| --- | --- |
| Admin | Everything, including users and the activity log |
| Teacher | Add tree items anywhere, edit and delete their own, manage their own quizzes and questions, see their students' results |
| Student | Browse published quizzes, answer them, review their own results |

## Other scripts

`npm run build`, `npm run typecheck`. For production run `npm run build`, then `npm start --prefix backend` and `npm start --prefix frontend`. `BACKEND_URL` is read at build time. Set `COOKIE_SECURE=true` behind HTTPS.

## Notes

- Student accounts can sign up on their own. Teacher and admin accounts are created by an admin.
- The frontend calls `/api` and Next proxies it to the backend, so session cookies stay same-origin and HttpOnly.
- Profile photos are JPEG, PNG or WebP up to 2 MB. The server checks the file signature, keeps the image in the SQLite file and serves it only to its owner and to admins.
- Route files live in `frontend/src/app` because Next uses the App Router.
- Dates are stored as `YYYY-MM-DD`, times as `HH:MM` in 24 hours, and date-times as `YYYY-MM-DDTHH:mm`. Quiz open and close times are sent to the API as UTC.

## Structure

```text
tree/
  backend/    express, typescript, better-sqlite3 (src/routes, services, db, middleware)
  frontend/   next, react, typescript (src/app, components, services, state, shared)
  README.md
```

## Shared resources

Reuse before building new ones.

- Components: `frontend/src/components/common` (button, icon_button, icon, text_field, select_field, toggle_field, search_field, tabs, modal, confirm_dialog, toast, banner, badge, card, stat_card, link_row, table_wrapper, pagination, skeleton, empty_state, error_state, page_head, section_head, marquee, responsive_label)
- Layout and pickers: `row` (same-type rows that span the parent, with `cols` for balanced rows), `card_grid` (equal width and height card pairs), `popover` (portal, flips above, bottom sheet on phones), `date_field`, `time_field`, `date_time_field`, `picker_trigger`
- Photos: `avatar`, `person_cell`, `photo_section`
- Date helpers: `frontend/src/shared/utils/date_utils.ts`
- Design tokens: `frontend/src/styles/tokens.css`, base rules: `frontend/src/styles/base.css`
- Text casing: `frontend/src/shared/utils/format_text.ts`, formatters: `formatters.ts`
- Hooks: `frontend/src/shared/hooks` (use_async_data, use_debounced_value, use_page_title, use_media_query)
- API client and services: `frontend/src/services`
- Backend helpers: `backend/src/utils` (validate, errors, helpers, activity), grading: `backend/src/services/quiz_service.ts`
