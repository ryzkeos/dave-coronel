import { config } from '../config';

const main = async () => {
  await import('../db.js');
  const { seed } = await import('../seed.js');
  seed();
  console.log(`base data ready. admin login: ${config.admin_email} / ${config.admin_password}`);
};

main();
