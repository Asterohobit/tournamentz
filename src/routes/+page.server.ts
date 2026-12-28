import type { PageServerLoad } from './$types';
import { listTournaments } from '#lib/server/tournaments.ts';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) return { tournaments: null };
	const tournaments = await listTournaments(locals.user.id);
	return {
		tournaments: tournaments.map(({ id, config }) => ({
			id,
			name: config.name,
			start: config.start
		}))
	};
};
