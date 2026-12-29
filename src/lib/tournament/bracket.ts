import type { PlannedMatch, Source } from './plan';

export type BracketNode = {
	match: PlannedMatch;
	column: number;
	/** In match heights; halves occur because a match is centred on the ones that feed it. */
	row: number;
	/** The matches whose winners play here. */
	feeders: BracketNode[];
};

/** Positions the matches of one knockout phase as trees, the final first, placement matches below. */
export function layoutBracket(matches: PlannedMatch[]): BracketNode[] {
	const byNumber = new Map(matches.map((match) => [match.number, match]));
	const feedersOf = ({ home, away }: PlannedMatch) =>
		[home, away].flatMap((source) =>
			source.type === 'winner' ? [byNumber.get(source.match)!] : []
		);
	const advancing = new Set(matches.flatMap(feedersOf));
	const largest = Math.max(...matches.map(({ size }) => size!));

	const nodes: BracketNode[] = [];
	let nextRow = 0;
	const add = (match: PlannedMatch): BracketNode => {
		const feeders = feedersOf(match).map(add);
		const row = feeders.length
			? feeders.reduce((sum, feeder) => sum + feeder.row, 0) / feeders.length
			: nextRow++;
		const node = { match, column: Math.log2(largest / match.size!), row, feeders };
		nodes.push(node);
		return node;
	};
	matches
		.filter((match) => !advancing.has(match))
		.sort((a, b) => a.place! - b.place!)
		.forEach(add);
	return nodes;
}

/** The members of each group of one group phase, best seeded first. */
export function groupMembers(matches: PlannedMatch[]): { group: number; members: Source[] }[] {
	const groups = new Map<number, Map<string, Source>>();
	for (const { group, home, away } of matches) {
		if (!groups.has(group!)) groups.set(group!, new Map());
		for (const source of [home, away]) groups.get(group!)!.set(JSON.stringify(source), source);
	}
	const order = (source: Source) => {
		if (source.type === 'team') return [source.team, 0];
		if (source.type === 'group') return [source.place, source.group];
		if (source.type === 'nth') return [source.place, source.nth];
		return [source.match, 0];
	};
	return [...groups]
		.sort(([a], [b]) => a - b)
		.map(([group, members]) => ({
			group,
			members: [...members.values()].sort((a, b) => {
				const [x, y] = [order(a), order(b)];
				return x[0] - y[0] || x[1] - y[1];
			})
		}));
}
