const DEMO_PASSWORD = 'demo12345';
const DAY = 86400000;

const FIRST_MALE = ['Miguel', 'Joshua', 'Carlo', 'Rafael', 'Gabriel', 'Paolo', 'Andre', 'Lorenzo', 'Marco', 'Daniel', 'Jericho', 'Kevin', 'Nathan', 'Elijah', 'Bryan', 'Adrian', 'Troy', 'Ramon'];
const FIRST_FEMALE = ['Angela', 'Bianca', 'Camille', 'Danica', 'Ericka', 'Francine', 'Gianna', 'Hannah', 'Isabel', 'Jasmine', 'Kristine', 'Lara', 'Mika', 'Nicole', 'Patricia', 'Queenie', 'Rhea', 'Sofia'];
const LAST = ['Santos', 'Reyes', 'Cruz', 'Bautista', 'Garcia', 'Mendoza', 'Torres', 'Flores', 'Ramos', 'Aquino', 'Villanueva', 'Castillo', 'Navarro', 'Domingo', 'Salazar', 'Lim', 'Tan', 'Perez', 'Dizon', 'Mercado', 'Pascual', 'Soriano', 'Valdez', 'Manalo', 'Cabrera', 'Ocampo', 'Fernandez', 'Aguilar', 'Rivera', 'Delos Santos', 'Estrada', 'Gonzales', 'Hernandez', 'Ignacio', 'Javier', 'Lopez'];
const CITIES: Array<[string, string, string]> = [['Quezon City', 'Metro Manila', '1100'], ['Manila', 'Metro Manila', '1000'], ['Makati', 'Metro Manila', '1200'], ['Cebu City', 'Cebu', '6000'], ['Davao City', 'Davao del Sur', '8000'], ['Baguio', 'Benguet', '2600']];
const SCHOOLS = ['University of Santo Tomas', 'Ateneo de Manila University', 'De La Salle University', 'Far Eastern University', 'Adamson University', 'San Beda University'];
const BLOOD = ['O+', 'A+', 'B+', 'AB+', 'O-', 'A-'];

type TeamSpec = { sport: string; name: string; division: 'men' | 'women' | 'mixed'; min_age: number | null; max_age: number | null; coach: number; venue: string; description: string; roster: number; pending: number; rejected: number; withdrawn: number; released: number };

const TEAMS: TeamSpec[] = [
  { sport: 'Basketball', name: 'Metro Hawks', division: 'men', min_age: 16, max_age: 25, coach: 0, venue: 'Rizal Memorial Coliseum', description: 'Competitive men squad training five days a week for the regional league.', roster: 9, pending: 2, rejected: 1, withdrawn: 0, released: 1 },
  { sport: 'Basketball', name: 'Lady Hawks', division: 'women', min_age: 16, max_age: 25, coach: 0, venue: 'Rizal Memorial Coliseum', description: 'Women squad building toward the collegiate qualifiers.', roster: 6, pending: 1, rejected: 0, withdrawn: 1, released: 0 },
  { sport: 'Volleyball', name: 'Manila Spikers', division: 'women', min_age: 15, max_age: null, coach: 1, venue: 'Arena Smart Gym', description: 'Women volleyball club with weekly scrimmages and a monthly friendly.', roster: 8, pending: 2, rejected: 1, withdrawn: 0, released: 0 },
  { sport: 'Football', name: 'City FC', division: 'mixed', min_age: 16, max_age: null, coach: 1, venue: 'Bonifacio Global Field', description: 'Mixed football team for weekend league play and open tryouts.', roster: 8, pending: 1, rejected: 0, withdrawn: 0, released: 0 },
  { sport: 'Baseball', name: 'Diamond Kings', division: 'men', min_age: 16, max_age: 30, coach: 0, venue: 'Rizal Baseball Stadium', description: 'Men baseball club preparing for the summer league.', roster: 8, pending: 1, rejected: 0, withdrawn: 1, released: 0 },
];

const iso = (offset_days: number, hour = 17, minute = 0) => {
  const date = new Date(Date.now() + offset_days * DAY);
  date.setUTCHours(hour, minute, 0, 0);
  return date.toISOString();
};

const birth = (age: number, index: number) => {
  const date = new Date(Date.now() - age * 365.25 * DAY - ((index * 37) % 300) * DAY);
  return date.toISOString().slice(0, 10);
};

const main = async () => {
  const { all, get, insert_row, update_row, tx } = await import('../db.js');
  const { seed } = await import('../seed.js');
  const { hash_password } = await import('../auth.js');
  const { audit } = await import('../util.js');
  const { lineup_append } = await import('../lineup.js');
  seed();

  if (get('SELECT 1 FROM users WHERE email = ?', 'coach.reyes@local.com')) {
    console.log('mock data already exists. run "npm run seed:reset" first to start clean.');
    return;
  }

  const admin = get('SELECT id FROM users WHERE role = ? ORDER BY id LIMIT 1', 'admin')!;
  const actor = { id: admin.id } as any;
  const password_hash = hash_password(DEMO_PASSWORD);
  const sports = Object.fromEntries(all('SELECT id, name, roster_limit FROM sports').map((row) => [row.name, row]));
  const positions: Record<string, number[]> = {};
  for (const row of all('SELECT id, sport_id FROM positions ORDER BY sport_id, sort_order')) (positions[row.sport_id] ??= []).push(row.id);

  tx(() => {
    const coaches = [
      insert_row('users', { email: 'coach.reyes@local.com', password_hash, display_name: 'Coach Ramon Reyes', role: 'coach' }),
      insert_row('users', { email: 'coach.santos@local.com', password_hash, display_name: 'Coach Liza Santos', role: 'coach' }),
    ];
    insert_row('users', { email: 'viewer@local.com', password_hash, display_name: 'Guest Viewer', role: 'viewer' });

    let counter = 0;
    const make_player = (sex: 'male' | 'female', sport_id: number, age: number) => {
      counter += 1;
      const first = (sex === 'male' ? FIRST_MALE : FIRST_FEMALE)[counter % 18];
      const last = LAST[counter % LAST.length];
      const city = CITIES[counter % CITIES.length];
      const minor = age < 18;
      const user_id = insert_row('users', { email: `player${String(counter).padStart(2, '0')}@local.com`, password_hash, display_name: `${first} ${last}`, role: 'player', last_login_at: iso(-(counter % 9)) });
      const guardian = minor ? `${LAST[(counter + 3) % LAST.length]} ${last}` : null;
      return insert_row('players', {
        user_id, first_name: first, middle_name: LAST[(counter + 5) % LAST.length], last_name: last, birth_date: birth(age, counter), sex, nationality: 'Filipino',
        phone: `+63 917 ${String(1000000 + counter * 7919).slice(0, 3)} ${String(1000 + counter * 37).slice(0, 4)}`,
        address_line: `${10 + counter} ${LAST[(counter + 7) % LAST.length]} Street`, city: city[0], province: city[1], postal_code: city[2], country: 'Philippines',
        height_cm: (sex === 'male' ? 168 : 158) + (counter % 22), weight_kg: (sex === 'male' ? 60 : 50) + (counter % 20), dominant_hand: counter % 7 === 0 ? 'left' : 'right', blood_type: BLOOD[counter % BLOOD.length],
        medical_conditions: counter % 9 === 0 ? 'Mild asthma' : null, allergies: counter % 11 === 0 ? 'Peanuts' : null,
        emergency_contact_name: `${LAST[(counter + 2) % LAST.length]} ${last}`, emergency_contact_relationship: minor ? 'Parent' : 'Sibling', emergency_contact_phone: `+63 918 ${String(2000000 + counter * 6151).slice(0, 3)} ${String(2000 + counter * 41).slice(0, 4)}`,
        guardian_name: guardian, guardian_phone: minor ? `+63 919 555 ${String(1000 + counter).slice(0, 4)}` : null,
        school: SCHOOLS[counter % SCHOOLS.length], year_level: minor ? `Grade ${10 + (counter % 3)}` : `${1 + (counter % 4)}st Year College`,
        experience: `${1 + (counter % 6)} years of league and school play.`, achievements: counter % 4 === 0 ? 'Regional tournament finalist.' : null,
        preferred_sport_id: sport_id, preferred_position_id: positions[sport_id][counter % positions[sport_id].length], preferred_jersey_number: 1 + (counter % 40),
        waiver_accepted_at: iso(-30 - counter),
      });
    };

    const rosters: Array<{ team_id: number; players: Array<{ player_id: number; entry_id: number }> }> = [];

    for (const spec of TEAMS) {
      const sport = sports[spec.sport];
      const sex: 'male' | 'female' = spec.division === 'women' ? 'female' : 'male';
      const team_id = insert_row('teams', { sport_id: sport.id, name: spec.name, season: '2026', division: spec.division, min_age: spec.min_age, max_age: spec.max_age, coach_id: coaches[spec.coach], home_venue: spec.venue, description: spec.description });
      audit(actor, 'create', 'team', team_id, { name: spec.name });
      const taken: Array<{ player_id: number; entry_id: number }> = [];
      const sex_for = (index: number): 'male' | 'female' => (spec.division === 'mixed' ? (index % 2 === 0 ? 'male' : 'female') : sex);
      const age_for = (index: number) => 17 + ((index * 3) % 8);

      for (let index = 0; index < spec.roster + spec.released; index += 1) {
        const player_id = make_player(sex_for(index), sport.id, age_for(index));
        const position_id = positions[sport.id][index % positions[sport.id].length];
        const jersey = 4 + index * 3;
        const released = index >= spec.roster;
        const app_id = insert_row('applications', { player_id, team_id, preferred_position_id: position_id, message: 'I would like to join the team this season.', status: released ? 'released' : 'approved', reviewed_by: coaches[spec.coach], reviewed_at: iso(-40 + index), review_note: released ? 'Released at the end of the preseason.' : 'Welcome to the team.', created_at: iso(-45 + index) });
        const entry_id = insert_row('roster_entries', { player_id, team_id, application_id: app_id, position_id, jersey_number: jersey, status: index === 3 ? 'injured' : 'active', is_captain: index === 0, joined_at: iso(-40 + index), left_at: released ? iso(-5) : null, left_reason: released ? 'Moved to another city.' : null });
        if (!released) lineup_append(team_id, entry_id);
        audit(actor, 'approve', 'application', app_id, { roster_entry_id: entry_id, jersey_number: jersey });
        if (released) audit(actor, 'release', 'roster_entry', entry_id, { reason: 'Moved to another city.' });
        else taken.push({ player_id, entry_id });
      }
      rosters.push({ team_id, players: taken });

      const extra = (status: string, count: number, note: string | null) => {
        for (let index = 0; index < count; index += 1) {
          const player_id = make_player(sex_for(index + 1), sport.id, age_for(index + 2));
          const app_id = insert_row('applications', { player_id, team_id, preferred_position_id: positions[sport.id][(index + 1) % positions[sport.id].length], message: 'Please consider my application.', status, reviewed_by: status === 'pending' ? null : coaches[spec.coach], reviewed_at: status === 'pending' ? null : iso(-3), review_note: note, created_at: iso(-6 + index) });
          if (status === 'rejected') audit(actor, 'reject', 'application', app_id, { reason: note });
          if (status === 'withdrawn') audit(actor, 'withdraw', 'application', app_id);
        }
      };
      extra('pending', spec.pending, null);
      extra('rejected', spec.rejected, 'The roster is set for this season.');
      extra('withdrawn', spec.withdrawn, null);

      const plan: Array<[string, string, number, number, string | null, string | null, number | null, number | null, string]> = [
        ['practice', 'Weekly Practice', -14, 1, spec.venue, null, null, null, 'completed'],
        ['game', 'League Game', -7, 2, spec.venue, 'Quezon Titans', 62, 55, 'completed'],
        ['game', 'Friendly Match', -2, 2, 'Away Gym', 'Cebu Rangers', 48, 51, 'completed'],
        ['practice', 'Team Practice', 2, 2, spec.venue, null, null, null, 'scheduled'],
        ['meeting', 'Season Planning Meeting', 4, 1, 'Club Room', null, null, null, 'scheduled'],
        ['game', 'League Game', 9, 2, spec.venue, 'Makati Blazers', null, null, 'scheduled'],
        ['tryout', 'Open Tryouts', 16, 3, spec.venue, null, null, null, 'scheduled'],
      ];
      for (const [type, title, offset, hours, location, opponent, score_for, score_against, status] of plan) {
        const start_at = iso(offset, 9);
        const end_at = new Date(new Date(start_at).getTime() + hours * 3600000).toISOString();
        const event_id = insert_row('events', { team_id, type, title: `${spec.name} ${title}`, description: `${title} for the ${spec.name} squad.`, location, opponent, home_away: opponent ? (location === 'Away Gym' ? 'away' : 'home') : null, start_at, end_at, status, score_for, score_against, created_by: coaches[spec.coach] });
        audit({ id: coaches[spec.coach] } as any, 'create', 'event', event_id, { title });
        taken.forEach((member, index) => {
          const past = status === 'completed';
          insert_row('event_attendance', {
            event_id, player_id: member.player_id,
            rsvp: ['going', 'going', 'maybe', 'not_going'][(index + offset + 20) % 4],
            attendance: past ? ['present', 'present', 'present', 'late', 'excused', 'absent'][(index + offset + 20) % 6] : null,
            note: past && (index + offset + 20) % 6 === 4 ? 'Excused for an exam.' : null,
          });
        });
      }
    }
    void update_row;
  });

  const counts = ['users', 'players', 'teams', 'applications', 'roster_entries', 'events', 'event_attendance', 'audit_log'].map((table) => `${table}: ${get(`SELECT COUNT(*) AS n FROM ${table}`)!.n}`);
  console.log('mock data added.');
  console.log(counts.join(', '));
  console.log('');
  console.log('logins:');
  console.log(`  admin   admin@local.com / admin777`);
  console.log(`  coach   coach.reyes@local.com / ${DEMO_PASSWORD}`);
  console.log(`  coach   coach.santos@local.com / ${DEMO_PASSWORD}`);
  console.log(`  viewer  viewer@local.com / ${DEMO_PASSWORD}`);
  console.log(`  player  player01@local.com to player${String(get('SELECT COUNT(*) AS n FROM players')!.n).padStart(2, '0')}@local.com / ${DEMO_PASSWORD}`);
};

main();
