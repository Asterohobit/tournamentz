import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getOwnTournament, saveDecisions, saveScore } from '#lib/server/tournaments.ts';
import { changesPlayedMatches, computeView } from '#lib/tournament/view.ts';

export const load: PageServerLoad = async (event) => {
	// Going back must not show old scores from the browser cache, they would look like unsaved edits.
	event.setHeaders({ 'cache-control': 'no-store' });
	const { id, config, decisions, matches } = await getOwnTournament(event, event.params.id);
	const { participants, ties } = computeView(config, matches, decisions);
	return { id, name: config.name, teams: config.teams, matches, participants, ties };
};

/** undefined = not a valid score, null = left empty */
function parseScore(value: FormDataEntryValue | null) {
	if (value === '') return null;
	return typeof value === 'string' && /^\d{1,3}$/.test(value) ? Number(value) : undefined;
}

export const actions: Actions = {
	score: async (event) => {
		const { id, config, decisions, matches } = await getOwnTournament(event, event.params.id);
		const data = await event.request.formData();
		const number = Number(data.get('number'));
		const match = matches.find((m) => m.number === number);
		if (!match) return fail(400, { number, error: 'score' as const });

		let homeScore = parseScore(data.get('home'));
		let awayScore = parseScore(data.get('away'));
		if (homeScore === undefined || awayScore === undefined)
			return fail(400, { number, error: 'score' as const });
		// One empty field counts as 0. Two empty fields mean that there is no result.
		if (homeScore !== null || awayScore !== null) {
			homeScore ??= 0;
			awayScore ??= 0;
		}
		const finished = homeScore !== null && !data.has('live');
		if (finished && match.group === null && homeScore === awayScore)
			return fail(400, { number, error: 'draw' as const });

		const before = computeView(config, matches, decisions);
		const { home, away } = before.participants[number];
		if (homeScore !== null && (home === null || away === null))
			return fail(400, { number, error: 'unknown_teams' as const });

		const score = { homeScore, awayScore, finished };
		const updated = matches.map((m) => (m === match ? { ...m, ...score } : m));
		if (changesPlayedMatches(updated, before, computeView(config, updated, decisions)))
			return fail(400, { number, error: 'conflict' as const });
		await saveScore(id, number, score);
		return { saved: { home: homeScore, away: awayScore, live: homeScore !== null && !finished } };
	},

	tie: async (event) => {
		const { id, config, decisions, matches } = await getOwnTournament(event, event.params.id);
		const data = await event.request.formData();
		const key = data.get('key');
		const before = computeView(config, matches, decisions);
		const tie = before.ties.find((t) => t.key === key && data.has(`team-${t.teams[0]}`));
		if (!tie) return fail(400, { error: 'tie' as const });

		const positions = new Map(tie.teams.map((team) => [team, Number(data.get(`team-${team}`))]));
		const expected = tie.teams.map((_, i) => i + 1);
		if (!expected.every((position) => [...positions.values()].includes(position)))
			return fail(400, { error: 'tie' as const });

		const order = tie.teams.toSorted((a, b) => positions.get(a)! - positions.get(b)!);
		// A group can contain several ties, so keep decisions about its other teams.
		const others = (decisions[tie.key] ?? []).filter((team) => !order.includes(team));
		await saveDecisions(id, { ...decisions, [tie.key]: [...others, ...order] });
	}
};
