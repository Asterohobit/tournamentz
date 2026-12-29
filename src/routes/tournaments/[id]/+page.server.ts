import type { PageServerLoad } from './$types';
import { getTournament } from '#lib/server/tournaments.ts';
import { computeView } from '#lib/tournament/view.ts';

/** Public: everyone with the link can watch. */
export const load: PageServerLoad = async ({ params, locals }) => {
	const { config, decisions, matches, ownerId } = await getTournament(params.id);
	const { participants, groups, winner } = computeView(config, matches, decisions);
	return {
		id: params.id,
		name: config.name,
		start: config.start,
		teams: config.teams,
		isOwner: locals.user?.id === ownerId,
		matches,
		participants,
		groups,
		winner
	};
};
