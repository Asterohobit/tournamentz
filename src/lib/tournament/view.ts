import type { TournamentConfig } from './config';
import type { PlannedMatch, Source } from './plan';
import { rank, tally, type Result, type Row } from './standings';

export type Match = PlannedMatch & {
	homeScore: number | null;
	awayScore: number | null;
	finished: boolean;
};

/** The organiser's order for ties, as team indexes, by tie key. */
export type Decisions = Record<string, number[]>;

export type GroupRow = Omit<Row, 'id'> & { rank: number; source: Source; team: number | null };
export type GroupTable = { group: number; phase: number; rows: GroupRow[] };
/** `id` is the team index; `direct` sums up the matches between the tied teams of one group. */
export type TieRow = Row & { group: number; direct: Row | null };
export type Tie = { key: string; teams: number[]; rows: TieRow[] };
export type Participants = { home: number | null; away: number | null };

export type View = {
	/** Team indexes by match number, null while undecided. */
	participants: Record<number, Participants>;
	groups: GroupTable[];
	/** Ties the organiser has to break before the next phase can be filled. */
	ties: Tie[];
	/** Set once all matches are finished; null if the last phase has several groups. */
	winner: number | null;
};

export const STATUSES = ['scheduled', 'live', 'finished'] as const;
export type Status = (typeof STATUSES)[number];

export function matchStatus(match: Match): Status {
	if (match.finished) return 'finished';
	return match.homeScore === null ? 'scheduled' : 'live';
}

/** Derives tables and participants from the scores. Nothing of this is stored. */
export function computeView(
	{ tieBreakers }: Pick<TournamentConfig, 'tieBreakers'>,
	matches: Match[],
	decisions: Decisions
): View {
	const byNumber = new Map(matches.map((match) => [match.number, match]));
	const ties = new Map<string, Tie>();
	const groupCache = new Map<number, ReturnType<typeof computeGroup>>();
	const nthCache = new Map<string, (number | null)[]>();

	const group = (g: number) => {
		if (!groupCache.has(g)) groupCache.set(g, computeGroup(g));
		return groupCache.get(g)!;
	};

	/** Best first; unresolved ties are reported and stay null. */
	const settle = (key: string, buckets: Row[][], describe: (tied: Row[]) => TieRow[]) =>
		buckets.flatMap((bucket) => {
			if (bucket.length === 1) return [bucket[0]];
			ties.set(`${key}:${bucket[0].id}`, {
				key,
				teams: bucket.map(({ id }) => id),
				rows: describe(bucket)
			});
			return bucket.map(() => null);
		});

	function computeGroup(g: number) {
		const groupMatches = matches.filter((match) => match.group === g);
		const sources = new Map(
			groupMatches.flatMap(({ home, away }) => [home, away]).map((s) => [JSON.stringify(s), s])
		);
		const members = [...sources.values()].map((source) => ({ source, team: resolve(source) }));
		// Teams that are not known yet get negative ids, so they can be listed too.
		const ids = members.map(({ team }, i) => team ?? -1 - i);
		const results = groupMatches.flatMap((match): Result[] => {
			const [home, away] = [resolve(match.home), resolve(match.away)];
			if (home === null || away === null || match.homeScore === null || match.awayScore === null)
				return [];
			return [{ home, away, homeScore: match.homeScore, awayScore: match.awayScore }];
		});

		const key = `group-${g}`;
		const buckets = rank(tally(ids, results), tieBreakers, decisions[key] ?? [], results);
		let next = 1;
		const rows = buckets.flatMap((bucket) => {
			const position = next;
			next += bucket.length;
			return bucket
				.toSorted((a, b) => Math.abs(a.id) - Math.abs(b.id))
				.map(({ id, ...row }): GroupRow => ({
					...row,
					rank: position,
					...members[ids.indexOf(id)]
				}));
		});
		const complete =
			groupMatches.every(({ finished }) => finished) && members.every(({ team }) => team !== null);
		const describe = (tied: Row[]) => {
			const direct = tally(
				tied.map(({ id }) => id),
				results
			);
			return tied.map((row, i) => ({ ...row, group: g, direct: direct[i] }));
		};
		return {
			table: { group: g, phase: groupMatches[0].phase, rows },
			size: members.length,
			placed: complete ? settle(key, buckets, describe) : null
		};
	}

	function nthPlaced(phase: number, place: number) {
		const key = `phase-${phase}-place-${place}`;
		if (!nthCache.has(key)) {
			const groups = [
				...new Set(
					matches.filter((m) => m.phase === phase && m.group !== null).map((m) => m.group!)
				)
			]
				.map(group)
				.filter(({ size }) => size >= place);
			const rows = groups.map(({ placed }) => placed?.[place - 1] ?? null);
			const groupOf = new Map(rows.map((row, i) => [row?.id, groups[i].table.group]));
			const describe = (tied: Row[]) =>
				tied.map((row) => ({ ...row, group: groupOf.get(row.id)!, direct: null }));
			const settled = rows.every((row) => row !== null)
				? settle(key, rank(rows, tieBreakers, decisions[key] ?? []), describe)
				: [];
			nthCache.set(
				key,
				settled.map((row) => row?.id ?? null)
			);
		}
		return nthCache.get(key)!;
	}

	function resolve(source: Source): number | null {
		switch (source.type) {
			case 'team':
				return source.team;
			case 'group':
				return group(source.group).placed?.[source.place - 1]?.id ?? null;
			case 'nth':
				return nthPlaced(source.phase, source.place)[source.nth - 1] ?? null;
			default: {
				const { home, away, homeScore, awayScore, finished } = byNumber.get(source.match)!;
				if (!finished || homeScore === null || awayScore === null || homeScore === awayScore)
					return null;
				return resolve(homeScore > awayScore === (source.type === 'winner') ? home : away);
			}
		}
	}

	const participants = Object.fromEntries(
		matches.map((m) => [m.number, { home: resolve(m.home), away: resolve(m.away) }])
	);
	const groups = [...new Set(matches.flatMap((m) => (m.group === null ? [] : [m.group])))]
		.sort((a, b) => a - b)
		.map((g) => group(g).table);

	const last = matches.at(-1)!;
	const final = matches.find(({ size, place }) => size === 2 && place === 1);
	const lastGroups = groups.filter(({ phase }) => phase === last.phase);
	let winner: number | null = null;
	if (matches.every(({ finished }) => finished)) {
		if (final) winner = resolve({ type: 'winner', match: final.number });
		else if (lastGroups.length === 1)
			winner = resolve({ type: 'group', group: lastGroups[0].group, place: 1 });
	}
	return { participants, groups, ties: [...ties.values()], winner };
}

/** True if a match that already has a score would get different participants. */
export function changesPlayedMatches(matches: Match[], before: View, after: View) {
	return matches.some(({ number, homeScore }) => {
		const [a, b] = [before.participants[number], after.participants[number]];
		return homeScore !== null && (a.home !== b.home || a.away !== b.away);
	});
}

/** Selected groups, team indexes and match states. An empty selection does not restrict anything. */
export type Filter = { groups: number[]; teams: number[]; statuses: Status[] };

export const emptyFilter = (): Filter => ({ groups: [], teams: [], statuses: [] });

/** True if the group or at least one of the teams is selected. */
export function isSelected(filter: Filter, group: number | null, teams: (number | null)[]) {
	if (!filter.groups.length && !filter.teams.length) return true;
	return (
		(group !== null && filter.groups.includes(group)) ||
		teams.some((team) => team !== null && filter.teams.includes(team))
	);
}

export function isShown(filter: Filter, match: Match, { home, away }: Participants) {
	return (
		isSelected(filter, match.group, [home, away]) &&
		(!filter.statuses.length || filter.statuses.includes(matchStatus(match)))
	);
}

export function splitPhases(matches: Match[]) {
	return [...new Set(matches.map(({ phase }) => phase))].map((index) => {
		const own = matches.filter(({ phase }) => phase === index);
		return { index, isGroups: own[0].group !== null, matches: own };
	});
}
