import fs from 'node:fs';
import { config } from '../config';

const main = async () => {
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(`${config.db_path}${suffix}`, { force: true });
  fs.rmSync(config.upload_dir, { recursive: true, force: true });
  console.log('database and uploads wiped.');
  await import('../db.js');
  const { seed } = await import('../seed.js');
  seed();
  console.log(`fresh base data ready. admin login: ${config.admin_email} / ${config.admin_password}`);
};

main();
