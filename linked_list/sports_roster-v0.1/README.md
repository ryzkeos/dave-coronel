# Team Roster

Manage players, applications and official team rosters in one place.

## About

Team Roster helps a coach or admin run a sports program. Players register with complete details, apply to a team and wait for review. Staff approve or reject each application, and an approved player joins the official roster with a position and a jersey number. Every sport has its own roster size, positions and jersey range, and every team can set its own limit.

The roles are admin, coach, player and viewer, and access is enforced by the backend. The admin can do everything, including the sports, the users, the teams and the audit log. The coach reviews the applications and manages the roster and the events of their own teams. The player edits their own profile, applies to teams, replies to events and views their own history. The viewer reads the teams, the public roster details and the events.

The player profile holds the personal, contact, physical, medical and emergency contact details, the guardian for a player under 18, the school, the sports profile, the photo and the waiver. The application flow is apply, approve with a position and a jersey, reject with a reason, withdraw and release. The roster rules check the limit per sport or team, the unique jersey numbers per team, the positions that belong to the sport, the age and the division, and one active team per sport for a player.

The events cover practices, games, tryouts and meetings, with replies, attendance and scores. The sports setup holds the roster limit, the players on field, the jersey range and the positions per sport. The audit log keeps the approvals, the rejections, the releases and the role changes. The light and dark themes are both there, the layouts are responsive, and the dialogs work from the keyboard.

The backend listens on 0.0.0.0:4000 and the frontend on 0.0.0.0:3000, and the frontend forwards the api to the backend so the cookies stay on one origin. The admin account and four starter sports, Basketball, Volleyball, Football and Baseball, are created once on the first start from the admin email and the admin password.

## Credits

- Author: ryzkeos
- Published: November 27, 2026
- Built with: Next.js, React, TypeScript, SQLite

## Version history

### v0.1 (2026-11-27)

- Added the four roles and the backend access checks.
- Added the player profiles, the applications, the rosters and the roster rules.
- Added the events with replies, attendance and scores.
- Added the sports setup and the audit log.
