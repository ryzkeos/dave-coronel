# Team Roster

Manage players, applications and official team rosters in one place.

## About

Team Roster helps a coach or admin run a sports program. Players register with complete details, apply to a team, and wait for review. Staff approve or reject each application. An approved player joins the official roster with a position and a jersey number. Every sport has its own roster size, positions and jersey range, and every team can set its own limit.

Main features:

- Four roles: admin, coach, player and viewer. Access is enforced by the backend.
- Full player profile: personal, contact, physical, medical, emergency contact, guardian (required under 18), school, sports profile, photo and waiver.
- Application flow: apply, approve with position and jersey, reject with a reason, withdraw, release.
- Roster rules: roster limit per sport or team, unique jersey numbers per team, positions that belong to the sport, age and division checks, one active team per sport for a player.
- Events: practices, games, tryouts and meetings with replies, attendance and scores.
- Sports setup: roster limit, players on field, jersey range and positions per sport.
- Audit log of approvals, rejections, releases and role changes.
- Light and dark themes, responsive layouts and keyboard friendly dialogs.

Stack: Next.js, React, TypeScript, SQLite (`node:sqlite`).

## Usage

Requirements: Node 22.13 or newer.

```
cd backend
cp .env.example .env
npm install
npm run dev
```

```
cd frontend
cp .env.example .env
npm install
npm run dev
```

1. Edit `backend/.env` and set `ADMIN_EMAIL` and `ADMIN_PASSWORD` before the first start. The admin account and four starter sports (Basketball, Volleyball, Football, Baseball) are created once.
2. Open `http://localhost:6011` and sign in as the admin.
3. Open Users and create coaches. Open Teams and create a team for each coach.
4. Players open Create Account, fill in their profile and apply to a team.
5. Coaches open Applications, then approve with a position and jersey number, or reject with a reason.

Ports and devices:

- Backend listens on `0.0.0.0:4011`. Frontend listens on `0.0.0.0:6011`.
- The frontend forwards `/api` to the backend, so cookies stay on one origin. Open `http://<device_ip>:6011` from any device on the network.
- Backend CORS allows all origins by default (`CORS_ORIGINS=*`). To restrict it, list origins separated by commas. Session cookies only work through the frontend proxy.
- If the backend runs elsewhere, set `BACKEND_URL` in `frontend/.env`.

Roles:

| Role | Can do |
| --- | --- |
| admin | Everything, including sports, users, teams and the audit log |
| coach | Review applications, manage roster and events for their own teams |
| player | Edit own profile, apply to teams, reply to events, view own history |
| viewer | Read teams, public roster details and events |

Scripts: `npm run typecheck` in both folders, `npm run build` to build.

## Shared Resources

Reusable frontend pieces live in `frontend/src/components/common` and `frontend/src/shared`.

- `Row`: one wrapper for same-type children (buttons, tags, stat cards, nav items, cards) with `justify` and `wrap`. Children keep their size and the wrapper distributes them.
- `Popover`: portal popup placed from the trigger, flips above when needed, bottom sheet under 40rem, closes on outside click or Escape.
- `DateField`, `TimeField`, `DateTimeField`: custom pickers that replace native date and time inputs. Stored values are `YYYY-MM-DD`, `HH:MM` and `YYYY-MM-DDTHH:mm`.
- `shared/utils/date_parts.ts`: date and time parsing and display helpers.
- Native browser icons (date, select, number, search, password reveal) are hidden globally in `styles/base.css` and replaced by the `Icon` component.

## Credits

Author: ryzkeos
Published: 2026-11-27

## Version History

- v0.1: first release with roles, player profiles, applications, rosters, events, sports setup and audit log.
- v0.2: custom date and time pickers, `Row` layout component, "(Optional)" labels, hidden native browser icons and larger spacing.
