import { HttpError, send_json } from '../http_utils.js';
import { get_program, search_all } from '../queries.js';
import type { Router } from '../router.js';

const max_query_length = 100;
const max_results_per_type = 20;
const search_types = ['programs', 'courses'];

export function register_search_routes(router: Router): void {
  router.add('GET', '/api/search', async ({ req, res }) => {
    const params = new URL(req.url ?? '/', 'http://localhost').searchParams;
    const query = (params.get('q') ?? '').trim().toLowerCase();
    if (query.length < 2) throw new HttpError(400, 'search text must be at least 2 characters');
    if (query.length > max_query_length) throw new HttpError(400, `search text must be at most ${max_query_length} characters`);

    const type = params.get('type');
    if (type && !search_types.includes(type)) throw new HttpError(400, 'type must be programs or courses');
    const program_id = params.get('program_id');
    if (program_id && !get_program(program_id)) throw new HttpError(404, 'program not found');

    send_json(res, 200, { query, ...search_all({ query, type, program_id, limit: max_results_per_type }) });
  });
}
