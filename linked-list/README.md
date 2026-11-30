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
- Custom date, time and select pickers, and the shared Row layout for buttons, tags, nav items and cards.
- Light and dark themes, responsive layouts and keyboard friendly dialogs.

The backend runs on port 4011 and the frontend on 6011. The frontend forwards the api to the backend, so the cookies stay on one origin, and the backend CORS accepts every origin by default. The admin account and four starter sports, Basketball, Volleyball, Football and Baseball, are created once on the first start from the admin email and the admin password.

## Credits

- Author: ryzkeos
- Published: November 28, 2026
- Built with: Next.js, React, TypeScript, Node.js, SQLite

## Version history

### v0.1 (2026-11-27)

- Added the four roles and the backend access checks.
- Added the player profiles, the applications, the rosters and the roster rules.
- Added the events with replies, attendance and scores.
- Added the sports setup and the audit log.

### v0.2 (2026-11-28)

- Added the custom date and time pickers and the shared Row layout component.
- Added the optional labels, hid the native browser icons, and increased the spacing.
- Made the rows span the full width of their parent.
