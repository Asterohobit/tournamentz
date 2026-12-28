import type { TieBreaker } from './config';

export type Result = { home: number; away: number; homeScore: number; awayScore: number };
export type Row = {
	id: number;
	played: number;
	won: number;
	drawn: number;
	lost: number;
	goalsFor: number;
	goalsAgainst: number;
	points: number;
};

const POINTS = { won: 3, drawn: 1, lost: 0 };

/** Sums up all results between the given participants. */
export function tally(ids: number[], results: Result[]): Row[] {
	return ids.map((id) => {
		const row = {
			id,
			played: 0,
			won: 0,
			drawn: 0,
			lost: 0,
			goalsFor: 0,
			goalsAgainst: 0,
			points: 0
		};
		for (const { home, away, homeScore, awayScore } of results) {
			if (!ids.includes(home) || !ids.includes(away) || (home !== id && away !== id)) continue;
			const [scored, conceded] = home === id ? [homeScore, awayScore] : [awayScore, homeScore];
			const outcome = scored > conceded ? 'won' : scored < conceded ? 'lost' : 'drawn';
			row.played++;
			row[outcome]++;
			row.goalsFor += scored;
			row.goalsAgainst += conceded;
			row.points += POINTS[outcome];
		}
		return row;
	});
}

/**
 * Ranks rows into buckets, best first. A bucket with several rows is a tie that neither the
 * tie-breakers nor `decision` (ids in the order chosen by the organiser) could resolve.
 *
 * Omit `results` to compare teams from different groups: values are then averaged per match,
 * because groups can differ in size, and head-to-head is skipped.
 */
export function rank(
	rows: Row[],
	tieBreakers: TieBreaker[],
	decision: number[],
	results?: Result[]
): Row[][] {
	if (rows.length < 2) return rows.length ? [rows] : [];
	const [criterion, ...rest] = tieBreakers;
	if (!criterion) {
		if (!rows.every(({ id }) => decision.includes(id))) return [rows];
		return rows.toSorted((a, b) => decision.indexOf(a.id) - decision.indexOf(b.id)).map((r) => [r]);
	}

	const ids = rows.map(({ id }) => id);
	const direct = criterion === 'headToHead' && results ? tally(ids, results) : [];
	const values = new Map(
		rows.map((row, i) => [row.id, criterionValues(row, criterion, direct[i], !results)])
	);
	const compare = (a: Row, b: Row) => {
		const [x, y] = [values.get(a.id)!, values.get(b.id)!];
		return y.map((value, i) => value - x[i]).find((difference) => difference !== 0) ?? 0;
	};
	const buckets: Row[][] = [];
	for (const row of rows.toSorted(compare)) {
		const last = buckets.at(-1);
		if (last && compare(last[0], row) === 0) last.push(row);
		else buckets.push([row]);
	}
	return buckets.flatMap((bucket) => rank(bucket, rest, decision, results));
}

function criterionValues(
	row: Row,
	criterion: TieBreaker,
	direct: Row | undefined,
	perMatch: boolean
) {
	const matches = perMatch ? row.played || 1 : 1;
	switch (criterion) {
		case 'points':
			return [row.points / matches];
		case 'goalDifference':
			return [(row.goalsFor - row.goalsAgainst) / matches];
		case 'goalsScored':
			return [row.goalsFor / matches];
		case 'headToHead':
			return direct ? [direct.points, direct.goalsFor - direct.goalsAgainst, direct.goalsFor] : [0];
	}
}
