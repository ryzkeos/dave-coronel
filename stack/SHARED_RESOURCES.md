# Shared resources

Things other agents should reuse instead of recreating.

## Backend (`backend/src`)

- `types.ts`: Program, YearLevel, Semester, Course, User, PublicUser
- `http_utils.ts`: HttpError, read_json_body, send_json, send_empty, cookies, security headers
- `validate.ts`: req_text, opt_text, opt_int, req_number, opt_url, opt_date, req_date
- `lookup.ts`: get_program_or_404, get_year_level_or_404, get_semester_or_404, get_course_or_404
- `database.ts`: the only place that opens sqlite. Exports db, transaction(), migrations by `PRAGMA user_version` and the `ulower` function. Add schema changes as a new entry in `migrations`, never edit an old one
- `queries.ts`: every sql statement lives here, including `search_all`. Routes never write sql
- `auth.ts`, `passwords.ts`, `users.ts`, `rate_limit.ts`: sessions, scrypt hashing, user helpers, limiters
- `cors.ts`: origin rules (`CORS_ORIGINS`, `CORS_ALLOW_LAN`)
- `router.ts`: route table; `{ admin: true }` marks write routes
- `uploads.ts`: detect_image (magic byte check), save_upload, serve_upload. Svg is never allowed
- `routes/public_routes.ts`: read only programs, year levels, semesters and courses
- `routes/admin_routes.ts`: admin write routes for the four levels
- `routes/search_routes.ts`: GET /api/search with q, type, program_id
- `routes/user_routes.ts`: admin user management

## Frontend (`frontend/src`)

- `lib/api.ts`: the only place that calls fetch
- `lib/forms.ts`: field definitions, initial values and payload builders per entity
- `lib/format.ts`: show, plural, format_date, ordinal, year_label, term_label, format_units
- `lib/text_case.ts`: format_text casing rule
- `context/ui_context.tsx`: use_ui() gives notify (toasts) and confirm. Never use window.alert or window.confirm
- `context/auth_context.tsx`: use_auth() gives user, is_admin, login, register, logout
- `context/stack_context.tsx`, `components/stack_trail.tsx`, `components/browse_layout.tsx`: stack navigation (depth: programs 1, program 2, year level 3, semester 4, course 5)
- `components/form_modal.tsx`, `image_field.tsx`, `modal.tsx`: dialogs and forms
- `components/entity_card.tsx`, `course_row.tsx`: list items
- `components/row.tsx`: Row with `justify` (start, center, end, between, around, evenly) and `wrap`. Use it for every row of same kind children
- `components/popover.tsx`: portal popover, bottom sheet under 40rem, Escape closes only the popover
- `components/date_field.tsx`, `time_field.tsx`, `date_time_field.tsx`, `select_field.tsx`: custom pickers, use these instead of native inputs
- `components/responsive_label.tsx`: long text on desktop, short text on mobile
- `lib/date_utils.ts`: parse and format dates and times
- `components/marquee.tsx`, `avatar.tsx`, `skeleton.tsx`, `empty_state.tsx`, `async_view.tsx`
- `hooks/use_async.ts`, `use_delete.ts`, `use_document_title.ts`
