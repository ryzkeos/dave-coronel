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
- Profile photos with upload, change, and remove.
- Light and dark themes, fully responsive from phones to desktops.

The backend runs on port 4020 and the frontend on 6020. The frontend calls `/api` and Next proxies it to the backend, so session cookies stay same-origin and HttpOnly. Both servers listen on all interfaces and CORS allows every origin, so another device on the same network opens the app at the host address.

Students can sign up on their own. Teacher and admin accounts are created by an admin. The seed script loads the sample users, subjects, quiz files, questions and attempts. The shared parts live in `frontend/src` and are reused by every page: the common components, the Row that spaces same-type rows with an explicit justify, the popover, the date field, the time field, the date and time field and the picker trigger, the date helpers, the design tokens, the text helpers, the hooks, the api client and the backend helpers.

## Credits

- Author: ryzkeos
- Published: November 28, 2026
- Built with: Next.js, React, TypeScript, Node.js, Express, SQLite

## Version history

### v0.1 (2026-11-28)

- Added the 7 level quiz tree, the roles, the quiz taking and the grading.
- Added the dashboards, the admin tools and the seed data.

### v0.2 (2026-11-28)

- Replaced the native date, time and date-time inputs with custom pickers and added one global block that hides the native browser controls.
- Added the shared Row layout and moved the button groups, the navigation, the tabs, the stat cards, the chips and the card grids to it.

### v0.3 (2026-11-29)

- Reworked the log in and sign up screens into a clean two panel layout with a preview of the seven tree levels.
- Rows now span their parent: buttons, tabs and navigation share the width evenly, a lone item fills the row on every screen size, stat cards sit on one or two balanced rows, and card pairs are equal in width and height.
- Added profile photos with upload, change and remove. The server checks the file signature and size, stores the image privately and serves it only to its owner and to admins.
- Tables now use fixed columns with an Actions column, the app fits the screen so only the page area scrolls, and the header profile block shows the photo.

### v0.4 (2026-11-29)

- Added the seed commands: `npm run seed` creates only the admin John Ruenz, `npm run seed:info` adds all the mock information and `npm run seed:reset` wipes the database again.
- Changed the default ports to 6020 for the frontend and 4020 for the backend.
- The header now shows only the title Exam Tree.
- Redesigned the profile photo section with a drag and drop zone, a camera badge and inline messages. Any photo is cropped and resized in the browser, so large phone photos upload without errors.

### v0.4.1 (2026-11-29)

- New logo: a leafy tree with a check mark on a solid brand colored square, used in the header, on the log in screen and as the browser tab icon.
- The tab icon now has the same logo with the brand background, with matching icon files for browsers and iPhones.
