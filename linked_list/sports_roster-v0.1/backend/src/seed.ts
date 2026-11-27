import { get, insert_row } from './db';
import { config } from './config';
import { hash_password } from './auth';

const SPORTS: Array<{ name: string; roster_limit: number; players_on_field: number; positions: Array<[string, string]> }> = [
  { name: 'Basketball', roster_limit: 15, players_on_field: 5, positions: [['Point Guard', 'PG'], ['Shooting Guard', 'SG'], ['Small Forward', 'SF'], ['Power Forward', 'PF'], ['Center', 'C']] },
  { name: 'Volleyball', roster_limit: 14, players_on_field: 6, positions: [['Setter', 'S'], ['Outside Hitter', 'OH'], ['Opposite Hitter', 'OPP'], ['Middle Blocker', 'MB'], ['Libero', 'L'], ['Defensive Specialist', 'DS']] },
  { name: 'Football', roster_limit: 23, players_on_field: 11, positions: [['Goalkeeper', 'GK'], ['Defender', 'DF'], ['Midfielder', 'MF'], ['Forward', 'FW']] },
  { name: 'Baseball', roster_limit: 25, players_on_field: 9, positions: [['Pitcher', 'P'], ['Catcher', 'C'], ['First Base', '1B'], ['Second Base', '2B'], ['Third Base', '3B'], ['Shortstop', 'SS'], ['Left Field', 'LF'], ['Center Field', 'CF'], ['Right Field', 'RF']] },
];

export const seed = () => {
  if (!get('SELECT 1 FROM sports LIMIT 1')) {
    for (const sport of SPORTS) {
      const id = insert_row('sports', { name: sport.name, roster_limit: sport.roster_limit, players_on_field: sport.players_on_field });
      sport.positions.forEach(([name, abbreviation], index) => insert_row('positions', { sport_id: id, name, abbreviation, sort_order: index }));
    }
  }
  if (!get('SELECT 1 FROM users WHERE role = ? LIMIT 1', 'admin')) {
    if (!config.admin_email || !config.admin_password) {
      console.warn('no admin exists. set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env and restart.');
      return;
    }
    insert_row('users', { email: config.admin_email.toLowerCase(), password_hash: hash_password(config.admin_password), display_name: config.admin_name, role: 'admin' });
    console.log(`admin account created for ${config.admin_email}`);
  }
};
