import { describe, expect, it } from 'vitest';
import { groupMembers, layoutBracket } from './bracket';
import { parseConfig, type Phase, type TournamentConfig } from './config';
import { demoConfig, demoMatches, demoMatchesAfter } from './demo';
import { bracketOrder, generatePlan, phaseTimes, type Source } from './plan';
import { rank, tally } from './standings';
import {
	changesPlayedMatches,
	computeView,
	emptyFilter,
	isSelected,
	isShown,
	matchStatus,
	splitPhases,
	type Filter,
	type Match
} from './view';

const groups = (n: number, extra: Partial<Phase> = {}) =>
	({ type: 'groups', groups: n, entrants: 2, connection: 'cross', ...extra }) as Phase;
const knockout = (entrants: number, extra: Partial<Phase> = {}) =>
	({
		type: 'knockout',
		format: 'bracket',
		placement: 'none',
		entrants,
		connection: 'cross',
		...extra
	}) as Phase;

function config(teams: number, phases: Phase[], extra: Partial<TournamentConfig> = {}) {
	const result = parseConfig({
		name: 'Cup',
		start: '2027-06-05T10:00',
		teams: Array.from({ length: teams }, (_, i) => `T${i}`),
		pitches: 2,
		matchMinutes: 10,
		breakMinutes: 2,
		phaseBreakMinutes: 30,
		tieBreakers: ['points', 'goalDifference', 'goalsScored', 'headToHead'],
		phases,
		...extra
	});
	if (result.error) throw new Error(result.error);
	return result.config;
}

/** Plays every match; by default the team with the lower index wins 1:0. */
function play(
	cfg: TournamentConfig,
	score: (home: number, away: number, match: Match) => [number, number] = (h, a) =>
		h < a ? [1, 0] : [0, 1],
	until: (match: Match) => boolean = () => true
) {
	const matches: Match[] = generatePlan(cfg).map((m) => ({
		...m,
		homeScore: null,
		awayScore: null,
		finished: false
	}));
	for (const match of matches) {
		if (!until(match)) continue;
		const { home, away } = computeView(cfg, matches, {}).participants[match.number];
		if (home === null || away === null) continue;
		[match.homeScore, match.awayScore] = score(home, away, match);
		match.finished = true;
	}
	return matches;
}

const label = (s: Source) =>
	s.type === 'group' ? 'ABCDEFGHIJKLMNOP'[s.group] + s.place : JSON.stringify(s);

describe('phaseTimes', () => {
	it('places the phases on an axis of full hours', () => {
		// 4 teams on 2 pitches: 3 slots, then 30 minutes break, then 2 slots.
		const cfg = config(4, [groups(1), knockout(4)], { start: '2027-06-05T10:15' });
		const { phases, ticks } = phaseTimes(generatePlan(cfg), cfg.matchMinutes);
		expect(phases.map(({ start, end }) => [start.slice(11), end.slice(11)])).toEqual([
			['10:15', '10:49'],
			['11:19', '11:41']
		]);
		expect(phases[0].left).toBeCloseTo(12.5);
		expect(phases[0].width).toBeCloseTo((34 / 120) * 100);
		expect(ticks.map(({ time, position }) => [time.slice(11), position])).toEqual([
			['10:00', 0],
			['11:00', 50],
			['12:00', 100]
		]);
	});

	it('limits the number of ticks for any duration', () => {
		for (const matchMinutes of [1, 10, 60, 240])
			for (const teams of [2, 9, 40]) {
				const cfg = config(teams, [groups(1)], { matchMinutes, pitches: 1 });
				const { ticks } = phaseTimes(generatePlan(cfg), matchMinutes);
				expect(ticks.length).toBeGreaterThan(0);
				expect(ticks.length).toBeLessThanOrEqual(7);
			}
	});
});

describe('parseConfig', () => {
	it('rejects malformed input', () => {
		const valid = config(4, [groups(1)]);
		for (const broken of [
			null,
			{},
			{ ...valid, name: ' ' },
			{ ...valid, start: '2027-02-31T10:00' },
			{ ...valid, start: 'soon' },
			{ ...valid, pitches: 1.5 },
			{ ...valid, tieBreakers: ['points', 'points', 'points', 'points'] },
			{ ...valid, phases: [] },
			{ ...valid, phases: [{ type: 'other', connection: 'cross' }] },
			{ ...valid, phases: [knockout(4), groups(1)] },
			{ ...valid, phases: [groups(1), knockout(2, { connection: 'samePlace' })] }
		])
			expect(parseConfig(broken).error).toBe('invalid');
	});

	it('explains impossible phases', () => {
		const valid = config(5, [groups(1)]);
		const error = (phases: Phase[]) => parseConfig({ ...valid, phases }).error;
		expect(error([groups(3)])).toBe('groupsTooSmall');
		expect(error([groups(1), knockout(6)])).toBe('tooManyEntrants');
		expect(error([knockout(5, { format: 'finals' })])).toBe('finalsOdd');
	});

	it('names unnamed teams', () => {
		const result = parseConfig({ ...config(2, [groups(1)]), teams: ['', ' B '] });
		expect(result).toMatchObject({ config: { teams: ['Team 1', 'B'] } });
	});
});

describe('generatePlan', () => {
	it('lets everyone in a group meet exactly once', () => {
		for (const teams of [2, 3, 5, 8]) {
			const pairs = generatePlan(config(teams, [groups(1)])).map((m) =>
				[label(m.home), label(m.away)].sort().join()
			);
			expect(pairs).toHaveLength((teams * (teams - 1)) / 2);
			expect(new Set(pairs).size).toBe(pairs.length);
		}
	});

	it('never double-books pitches or teams and respects dependencies', () => {
		for (const [teams, pitches, phases] of [
			[9, 3, [groups(2), knockout(8, { placement: 'all' })]],
			[16, 3, [groups(4), groups(2, { entrants: 8 }), knockout(4, { placement: 'third' })]],
			[7, 20, [knockout(7)]],
			[5, 1, [groups(1)]]
		] as [number, number, Phase[]][]) {
			const plan = generatePlan(config(teams, phases, { pitches }));
			const used = new Set<string>();
			for (const match of plan) {
				for (const who of [`p${match.pitch}`, label(match.home), label(match.away)]) {
					const key = `${match.start} ${who}`;
					expect(used.has(key)).toBe(false);
					used.add(key);
				}
				expect(match.pitch).toBeLessThanOrEqual(pitches);
				for (const source of [match.home, match.away])
					if (source.type === 'winner' || source.type === 'loser')
						expect(plan[source.match - 1].start < match.start).toBe(true);
			}
		}
	});

	it('fills the groups of the first phase one after the other', () => {
		const members = (teams: number, n: number) => {
			const plan = generatePlan(config(teams, [groups(n)]));
			return Array.from({ length: n }, (_, g) => {
				const sources = plan.filter((m) => m.group === g).flatMap((m) => [m.home, m.away]);
				return [...new Set(sources.map((s) => (s.type === 'team' ? s.team : -1)))].sort().join();
			});
		};
		expect(members(8, 2)).toEqual(['0,1,2,3', '4,5,6,7']);
		expect(members(8, 3)).toEqual(['0,1,2', '3,4,5', '6,7']);
	});

	it('applies match time and both kinds of break', () => {
		const plan = generatePlan(config(4, [groups(1), knockout(2)]));
		expect([...new Set(plan.map((m) => m.start.slice(11)))]).toEqual([
			'10:00',
			'10:12',
			'10:24',
			'11:04'
		]);
	});

	it('seeds brackets so that the best meet last', () => {
		expect(bracketOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
	});

	it('crosses over two groups', () => {
		const plan = generatePlan(config(8, [groups(2), knockout(4)])).filter((m) => m.phase === 1);
		expect(plan.slice(0, 2).map((m) => label(m.home) + label(m.away))).toEqual(['A1B2', 'B1A2']);
	});

	it('keeps teams of a group apart until the final when the top two advance', () => {
		for (const n of [2, 4, 8]) {
			const plan = generatePlan(config(n * 3, [groups(n), knockout(n * 2)]));
			const reach = (s: Source): string[] =>
				s.type === 'winner'
					? [plan[s.match - 1].home, plan[s.match - 1].away].flatMap(reach)
					: [label(s)[0]];
			for (const side of [plan.at(-1)!.home, plan.at(-1)!.away])
				expect(new Set(reach(side)).size).toBe(n);
		}
	});

	it('fills up with the best teams of the next place', () => {
		const plan = generatePlan(config(12, [groups(3), knockout(8)]));
		const sources = plan.flatMap((m) => [m.home, m.away]);
		expect(sources.filter((s) => s.type === 'nth')).toHaveLength(2);
		expect(sources).toContainEqual({ type: 'nth', phase: 0, place: 3, nth: 2 });
	});

	it('gives byes to the best seeds', () => {
		const plan = generatePlan(config(6, [knockout(6)]));
		expect(plan.map((m) => m.size)).toEqual([8, 8, 4, 4, 2]);
		expect(plan[2].home).toEqual({ type: 'team', team: 0 });
	});

	it('plays the requested placement matches', () => {
		const places = (placement: string, teams = 8) =>
			generatePlan(config(teams, [knockout(teams, { placement } as Partial<Phase>)]))
				.filter((m) => m.size === 2)
				.map((m) => m.place)
				.sort();
		expect(places('none')).toEqual([1]);
		expect(places('third')).toEqual([1, 3]);
		expect(places('all')).toEqual([1, 3, 5, 7]);
		expect(places('all', 6)).toEqual([1, 3, 5]);
	});

	it('pairs equal places for placement finals', () => {
		const finals = { format: 'finals' } as Partial<Phase>;
		const plan = generatePlan(config(8, [groups(2), knockout(8, finals)]));
		const last = plan.filter((m) => m.phase === 1);
		expect(last.map((m) => label(m.home) + label(m.away)).sort()).toEqual([
			'A1B1',
			'A2B2',
			'A3B3',
			'A4B4'
		]);
		expect(last.at(-1)!.place).toBe(1);
	});

	it('can put equal places into the same group', () => {
		const plan = generatePlan(
			config(8, [groups(2), groups(2, { entrants: 8, connection: 'samePlace' })])
		);
		const members = (g: number) =>
			[...new Set(plan.filter((m) => m.group === g).flatMap((m) => [label(m.home), label(m.away)]))]
				.sort()
				.join();
		expect(members(2)).toBe('A1,A2,B1,B2');
		expect(members(3)).toBe('A3,A4,B3,B4');
	});
});

describe('rank', () => {
	// 0 and 1 are level on points; 1 has the better goal difference, 0 won the direct match.
	const results = [
		{ home: 0, away: 1, homeScore: 1, awayScore: 0 },
		{ home: 0, away: 2, homeScore: 0, awayScore: 1 },
		{ home: 1, away: 2, homeScore: 5, awayScore: 0 }
	];
	const ids = (buckets: { id: number }[][]) => buckets.map((b) => b.map((r) => r.id));

	it('applies tie-breakers in the configured order', () => {
		const rows = tally([0, 1, 2], results);
		expect(rows.map((r) => r.points)).toEqual([3, 3, 3]);
		expect(ids(rank(rows, ['points', 'goalDifference'], [], results))).toEqual([[1], [0], [2]]);
		expect(ids(rank(rows, ['goalsScored', 'headToHead'], [], results))).toEqual([[1], [2], [0]]);
	});

	it('reports ties unless they were decided manually', () => {
		const rows = tally([0, 1, 2], results);
		expect(ids(rank(rows, ['points'], [], results))).toEqual([[0, 1, 2]]);
		expect(ids(rank(rows, ['points'], [2, 0, 1], results))).toEqual([[2], [0], [1]]);
	});

	it('compares groups of different size per match', () => {
		const row = { won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0 };
		const rows = [
			{ ...row, id: 0, played: 3, points: 6 },
			{ ...row, id: 1, played: 2, points: 6 }
		];
		expect(ids(rank(rows, ['points', 'headToHead'], []))).toEqual([[1], [0]]);
	});
});

describe('computeView', () => {
	it('carries teams through all phases to the final', () => {
		for (const connection of ['cross', 'overall'] as const) {
			const cfg = config(16, [
				groups(4),
				groups(2, { entrants: 8, connection }),
				knockout(4, { placement: 'third', connection })
			]);
			// Goals depend on strength, so that no manual tie-break is needed.
			const matches = play(cfg, (h, a) => (h < a ? [40 - h, 0] : [0, 40 - a]));
			const view = computeView(cfg, matches, {});
			expect(matches.every((m) => m.finished)).toBe(true);
			expect(view.ties).toEqual([]);
			const { home, away } = view.participants[matches.length];
			expect([home, away].sort()).toEqual([0, 1]);
		}
	});

	it('counts live scores in tables but only advances finished groups', () => {
		const cfg = config(3, [groups(1), knockout(2)]);
		const matches = play(cfg, undefined, (m) => m.phase === 0);
		matches[2].finished = false;
		expect(matchStatus(matches[2])).toBe('live');
		const view = computeView(cfg, matches, {});
		expect(view.groups[0].rows.map((r) => r.played)).toEqual([2, 2, 2]);
		expect(view.participants[4]).toEqual({ home: null, away: null });
	});

	it('waits for the organiser when teams are level', () => {
		const cfg = config(3, [groups(1), knockout(2)]);
		const matches = play(
			cfg,
			() => [1, 1],
			(m) => m.phase === 0
		);
		const view = computeView(cfg, matches, {});
		expect(view.ties).toHaveLength(1);
		expect(view.ties[0].key).toBe('group-0');
		expect(view.ties[0].teams.toSorted()).toEqual([0, 1, 2]);
		expect(view.ties[0].rows[0]).toMatchObject({
			group: 0,
			points: 2,
			goalsFor: 2,
			direct: { points: 2, goalsFor: 2, goalsAgainst: 2 }
		});
		expect(view.groups[0].rows.map((r) => r.rank)).toEqual([1, 1, 1]);
		const decided = computeView(cfg, matches, { 'group-0': [2, 0, 1] });
		expect(decided.ties).toEqual([]);
		expect(decided.participants[4]).toEqual({ home: 2, away: 0 });
	});

	it('reports the groups of level teams from different groups', () => {
		const cfg = config(4, [groups(2), knockout(3)]);
		const matches = play(cfg, undefined, (m) => m.phase === 0);
		const { ties } = computeView(cfg, matches, {});
		expect(ties).toHaveLength(1);
		expect(ties[0].key).toBe('phase-0-place-2');
		expect(ties[0].rows.map(({ id, group, direct }) => [id, group, direct])).toEqual([
			[1, 0, null],
			[3, 1, null]
		]);
	});

	it('names the winner once every match is finished', () => {
		const strongest = (h: number, a: number): [number, number] =>
			h < a ? [40 - h, 0] : [0, 40 - a];
		const winner = (phases: Phase[], until?: (match: Match) => boolean) => {
			const cfg = config(8, phases);
			return computeView(cfg, play(cfg, strongest, until), {}).winner;
		};
		const third = [groups(2), knockout(4, { placement: 'third' })];
		expect(winner(third)).toBe(0);
		expect(winner(third, (m) => m.place !== 3)).toBe(null);
		expect(winner([groups(2), knockout(8, { format: 'finals' })])).toBe(0);
		expect(winner([groups(1)])).toBe(0);
		expect(winner([groups(2)])).toBe(null);
	});

	it('names no winner of a group while the top teams are level', () => {
		const cfg = config(3, [groups(1)]);
		const matches = play(cfg, () => [1, 1]);
		expect(computeView(cfg, matches, {}).winner).toBe(null);
		expect(computeView(cfg, matches, { 'group-0': [2, 0, 1] }).winner).toBe(2);
	});

	it('detects corrections that would change matches already played', () => {
		const cfg = config(4, [groups(1), knockout(2)]);
		const matches = play(cfg, (h, a) => (h < a ? [9 - h, 0] : [0, 9 - a]));
		const before = computeView(cfg, matches, {});
		const correct = (homeScore: number, awayScore: number) => {
			const { home } = matches.find((m) => {
				const p = before.participants[m.number];
				return (
					m.group === 0 && Math.min(p.home!, p.away!) === 1 && Math.max(p.home!, p.away!) === 2
				);
			})!;
			const edited = matches.map((m) =>
				m.home === home && m.group === 0 ? { ...m, homeScore, awayScore } : m
			);
			return changesPlayedMatches(edited, before, computeView(cfg, edited, {}));
		};
		expect(changesPlayedMatches(matches, before, before)).toBe(false);
		expect(correct(0, 30) || correct(30, 0)).toBe(true);
	});
});

describe('filter', () => {
	it('shows everything without a selection, otherwise selected groups and teams', () => {
		expect(isSelected(emptyFilter(), null, [null, null])).toBe(true);
		const filter = { groups: [1], teams: [0], statuses: [] };
		expect(isSelected(filter, 1, [5, 6])).toBe(true);
		expect(isSelected(filter, null, [4, 0])).toBe(true);
		expect(isSelected(filter, 0, [2, 3])).toBe(false);
		expect(isSelected(filter, null, [null, null])).toBe(false);
	});

	it('combines the match state with the selected groups', () => {
		const cfg = config(6, [groups(2)]);
		const matches = play(cfg, undefined, (m) => m.number <= 3);
		matches[0].finished = false;
		const { participants } = computeView(cfg, matches, {});
		const numbers = (filter: Partial<Filter>) =>
			matches
				.filter((m) => isShown({ ...emptyFilter(), ...filter }, m, participants[m.number]))
				.map((m) => m.number);
		expect(numbers({ statuses: ['live'] })).toEqual([1]);
		expect(numbers({ statuses: ['finished'] })).toEqual([2, 3]);
		expect(numbers({ statuses: ['live', 'scheduled'] })).toEqual([1, 4, 5, 6]);
		expect(numbers({ statuses: ['finished'], groups: [1] })).toEqual(
			matches.filter((m) => m.finished && m.group === 1).map((m) => m.number)
		);
	});
});

describe('splitPhases', () => {
	it('keeps the matches of each phase together', () => {
		const phases = splitPhases(play(config(4, [groups(1), knockout(2)])));
		expect(phases.map((p) => [p.index, p.isGroups, p.matches.length])).toEqual([
			[0, true, 6],
			[1, false, 1]
		]);
	});
});

describe('preview layout', () => {
	it('places every knockout match once, without overlaps, right of its feeders', () => {
		for (const placement of ['none', 'third', 'all'] as const)
			for (let teams = 2; teams <= 64; teams++) {
				const plan = generatePlan(config(teams, [knockout(teams, { placement })]));
				const nodes = layoutBracket(plan);
				expect(new Set(nodes.map(({ match }) => match.number)).size).toBe(plan.length);
				expect(nodes).toHaveLength(plan.length);
				for (const a of nodes) {
					expect(a.feeders.every((feeder) => feeder.column < a.column)).toBe(true);
					expect(
						nodes.some((b) => a !== b && a.column === b.column && Math.abs(a.row - b.row) < 1)
					).toBe(false);
				}
			}
	});

	it('puts the final between the semi-finals and third place below', () => {
		const nodes = layoutBracket(generatePlan(config(4, [knockout(4, { placement: 'third' })])));
		const at = (size: number, place: number) =>
			nodes.filter(({ match }) => match.size === size && match.place === place);
		expect(at(4, 1).map(({ row }) => row)).toEqual([0, 1]);
		expect(at(2, 1)).toMatchObject([{ column: 1, row: 0.5 }]);
		expect(at(2, 3)).toMatchObject([{ column: 1, row: 2 }]);
	});

	it('lists group members in seeding order', () => {
		const plan = generatePlan(config(5, [groups(2)]));
		expect(groupMembers(plan)).toEqual([
			{ group: 0, members: [0, 1, 2].map((team) => ({ type: 'team', team })) },
			{ group: 1, members: [3, 4].map((team) => ({ type: 'team', team })) }
		]);
	});
});

describe('demo tournament', () => {
	const live = (matches: Match[]) => matches.filter((match) => matchStatus(match) === 'live');

	it('plays two groups and a quarter-final whose teams are known', () => {
		const { participants, ties } = computeView(demoConfig, demoMatches, {});
		expect(ties).toEqual([]);
		const playing = live(demoMatches);
		expect(playing.map(({ group, size }) => group ?? `last ${size}`)).toEqual([0, 2, 'last 8']);
		for (const { number } of playing)
			expect(Object.values(participants[number])).not.toContain(null);
		expect(participants[demoMatches.length]).toEqual({ home: null, away: null });
	});

	it('changes the live matches in turn, then back again', () => {
		const added = (changes: number) =>
			live(demoMatchesAfter(changes)).map(
				({ homeScore }, i) => homeScore! - live(demoMatches)[i].homeScore!
			);
		expect([0, 1, 2, 3, 4, 5, 6, 7].map(added)).toEqual([
			[0, 0, 0],
			[1, 0, 0],
			[1, 1, 0],
			[1, 1, 1],
			[0, 1, 1],
			[0, 0, 1],
			[0, 0, 0],
			[1, 0, 0]
		]);
	});
});
