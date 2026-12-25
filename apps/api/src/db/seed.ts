import { store } from './store';
import { log } from '../utils/logger';

async function main() {
  store.resetAndSeed();
  log('info', 'seed_completed', {
    organizations: store.organizations.length,
    teams: store.teams.length,
    users: store.users.length,
    companies: store.companies.length,
    contacts: store.contacts.length,
    contactCompanyLinks: store.contactCompanies.length,
    leads: store.leads.length,
    opportunities: store.opportunities.length,
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
