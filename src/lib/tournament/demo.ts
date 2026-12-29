import type { TournamentConfig } from './config';
import { generatePlan } from './plan';
import type { Match } from './view';

/** A made-up tournament for the landing page. */
export const demoConfig: TournamentConfig = {
	name: 'Demo',
	start: '2027-06-05T10:00',
	teams: [
		'FC Nordstern',
		'Blue Sharks',
		'Real Fiasco',
		'Rovers 04',
		'Red Foxes',
		'Dynamo Tresen',
		'Harbour Kings',
		'SV Abseits',
		'Night Owls',
		'Inter Mezzo',
		'Turbo Turtles',
		'Borussia Bolzplatz',
		'Golden Goats',
		'Union Eck',
		'Lucky Losers',
		'Atletico Pancake'
	],
	pitches: 4,
	matchMinutes: 10,
	breakMinutes: 2,
	phaseBreakMinutes: 30,
	tieBreakers: ['points', 'goalDifference', 'goalsScored', 'headToHead'],
	phases: [
		{ type: 'groups', groups: 4, entrants: 16, connection: 'cross' },
		{
			type: 'knockout',
			format: 'bracket',
			placement: 'third',
			entrants: 8,
			connection: 'cross'
		}
	]
};

/** One match each in groups A and C, and the quarter-final fed by the finished groups B and D. */
const LIVE = [18, 22, 25];

export const demoMatches = generatePlan(demoConfig).map((match): Match => {
	const { number, group } = match;
	const live = LIVE.includes(number);
	const started = live || group !== null;
	return {
		...match,
		// Arbitrary but fixed scores, chosen so that groups B and D have no ties left to decide.
		homeScore: started ? ((number * 2) % 23) % 4 : null,
		awayScore: started ? ((number * 7) % 29) % 4 : null,
		finished: started && !live
	};
});

/**
 * The matches after a number of score changes. The live matches take turns: each one gains a goal
 * for the home team, then each one goes back, and so on.
 */
export function demoMatchesAfter(changes: number): Match[] {
	return demoMatches.map((match) => {
		const turn = LIVE.indexOf(match.number);
		const own = Math.ceil((changes - turn) / LIVE.length);
		return turn >= 0 && own % 2 === 1 ? { ...match, homeScore: match.homeScore! + 1 } : match;
	});
}
