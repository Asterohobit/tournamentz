import type { Connection, KnockoutPhase, TournamentConfig } from './config';

/** Where a participant of a match comes from. Groups are numbered across the whole tournament. */
export type Source =
	| { type: 'team'; team: number }
	| { type: 'group'; group: number; place: number }
	/** The nth best among all teams that finished on `place` in the groups of `phase`. */
	| { type: 'nth'; phase: number; place: number; nth: number }
	| { type: 'winner' | 'loser'; match: number };

export type PlannedMatch = {
	number: number;
	phase: number;
	/** Set for group matches. */
	group: number | null;
	/** Knockout only: teams still competing in this part of the bracket, 2 = decides `place`. */
	size: number | null;
	/** Knockout only: the best place still reachable. */
	place: number | null;
	home: Source;
	away: Source;
	pitch: number;
	start: string;
};

type Draft = Pick<PlannedMatch, 'phase' | 'group' | 'size' | 'place' | 'home' | 'away'> & {
	round: number;
};

/** Until scheduling is done, winner/loser sources refer to indexes in the draft list. */
export function generatePlan(config: TournamentConfig): PlannedMatch[] {
	const drafts: Draft[] = [];
	const slots: { slot: number; pitch: number; start: string }[] = [];
	let firstGroup = 0;
	let previousGroups: Source[][] = [];
	let phaseStart = 0;

	for (const [phaseIndex, phase] of config.phases.entries()) {
		const firstDraft = drafts.length;
		// 1v2, 3v4 already pairs equal places when there are at most two groups.
		const finals = phase.type === 'knockout' && phase.format === 'finals';
		const connection = !finals
			? phase.connection
			: previousGroups.length <= 2
				? 'samePlace'
				: 'overall';
		const entries: Source[] =
			phaseIndex === 0
				? config.teams.map((_, team) => ({ type: 'team', team }))
				: qualifiers(previousGroups, firstGroup, phaseIndex - 1, phase.entrants, connection);
		if (phaseIndex > 0) firstGroup += previousGroups.length;

		if (phase.type === 'groups') {
			const groupOf = groupAssignment(entries.length, phase.groups, phaseIndex, connection);
			if (connection === 'cross')
				keepGroupsApart(entries, (i, j) => (groupOf[i] === groupOf[j] ? 1 : 0));
			const groups = Array.from({ length: phase.groups }, (_, g) =>
				entries.filter((_, i) => groupOf[i] === g)
			);
			for (const [g, members] of groups.entries())
				for (const pairing of roundRobin(members))
					drafts.push({
						...pairing,
						phase: phaseIndex,
						group: firstGroup + g,
						size: null,
						place: null
					});
			previousGroups = groups;
		} else {
			addKnockout(drafts, entries, phase, phaseIndex, connection);
		}

		const scheduled = schedule(drafts, firstDraft, config.pitches);
		const slotMinutes = config.matchMinutes + config.breakMinutes;
		for (const { slot, pitch } of scheduled)
			slots.push({ slot, pitch, start: addMinutes(config.start, phaseStart + slot * slotMinutes) });
		const lastSlot = Math.max(...scheduled.map(({ slot }) => slot));
		phaseStart += lastSlot * slotMinutes + config.matchMinutes + config.phaseBreakMinutes;
	}

	const order = drafts
		.map((_, i) => i)
		.sort(
			(a, b) =>
				drafts[a].phase - drafts[b].phase ||
				slots[a].slot - slots[b].slot ||
				slots[a].pitch - slots[b].pitch
		);
	const numberOf = new Map(order.map((draft, i) => [draft, i + 1]));
	const renumber = (source: Source): Source =>
		source.type === 'winner' || source.type === 'loser'
			? { type: source.type, match: numberOf.get(source.match)! }
			: source;

	return order.map((i) => {
		const { phase, group, size, place, home, away } = drafts[i];
		return {
			number: numberOf.get(i)!,
			phase,
			group,
			size,
			place,
			home: renumber(home),
			away: renumber(away),
			pitch: slots[i].pitch,
			start: slots[i].start
		};
	});
}

/** Best placed teams first. If a place only partly qualifies, the best teams on it are taken. */
function qualifiers(
	groups: Source[][],
	firstGroup: number,
	phase: number,
	count: number,
	connection: Connection
): Source[] {
	const entries: Source[] = [];
	for (let place = 1; entries.length < count; place++) {
		const having = groups.flatMap((members, g) =>
			members.length >= place ? [firstGroup + g] : []
		);
		const missing = count - entries.length;
		if (connection === 'overall' || missing < having.length)
			for (let nth = 1; nth <= Math.min(missing, having.length); nth++)
				entries.push({ type: 'nth', phase, place, nth });
		else for (const group of having) entries.push({ type: 'group', group, place });
	}
	return entries;
}

function groupAssignment(count: number, groups: number, phase: number, connection: Connection) {
	return Array.from({ length: count }, (_, i) => {
		if (phase === 0 || connection === 'samePlace') {
			// Consecutive blocks; the first groups take the surplus.
			const base = Math.floor(count / groups);
			const surplus = count % groups;
			const inLarger = surplus * (base + 1);
			return i < inLarger
				? Math.floor(i / (base + 1))
				: surplus + Math.floor((i - inLarger) / base);
		}
		const column = i % groups;
		return Math.floor(i / groups) % 2 ? groups - 1 - column : column;
	});
}

/** Swaps equally placed teams while that lowers the total cost of teams from the same group. */
function keepGroupsApart(entries: Source[], cost: (i: number, j: number) => number) {
	const total = () => {
		let sum = 0;
		for (let i = 0; i < entries.length; i++)
			for (let j = i + 1; j < entries.length; j++) {
				const [a, b] = [entries[i], entries[j]];
				if (a.type === 'group' && b.type === 'group' && a.group === b.group) sum += cost(i, j);
			}
		return sum;
	};
	// ponytail: hill climbing, may stop at a local optimum; use a real matching if draws look unfair
	let best = total();
	for (let improved = true; improved;) {
		improved = false;
		for (let i = 0; i < entries.length; i++)
			for (let j = i + 1; j < entries.length; j++) {
				const [a, b] = [entries[i], entries[j]];
				if (a.type !== 'group' || b.type !== 'group' || a.place !== b.place) continue;
				[entries[i], entries[j]] = [b, a];
				const next = total();
				if (next < best) {
					best = next;
					improved = true;
				} else [entries[i], entries[j]] = [a, b];
			}
	}
}

/** Circle method: everyone plays everyone once. */
function roundRobin(members: Source[]) {
	const circle: (Source | null)[] = members.length % 2 ? [...members, null] : [...members];
	const pairings: { round: number; home: Source; away: Source }[] = [];
	for (let round = 0; round < circle.length - 1; round++) {
		for (let i = 0; i < circle.length / 2; i++) {
			const pair = [circle[i], circle[circle.length - 1 - i]];
			// The first team never moves, so alternate its side.
			const [home, away] = i === 0 && round % 2 ? [pair[1], pair[0]] : pair;
			if (home && away) pairings.push({ round, home, away });
		}
		circle.splice(1, 0, circle.pop()!);
	}
	return pairings;
}

/** Seeds in bracket order, so the best two can only meet in the final: 1 8 4 5 2 7 3 6. */
export function bracketOrder(size: number): number[] {
	let order = [1];
	while (order.length < size) {
		const sum = order.length * 2 + 1;
		order = order.flatMap((seed) => [seed, sum - seed]);
	}
	return order;
}

function addKnockout(
	drafts: Draft[],
	entries: Source[],
	{ format, placement }: KnockoutPhase,
	phase: number,
	connection: Connection
) {
	/** `null` slots are byes: the opponent advances without a match. */
	const play = (slots: (Source | null)[], place: number, round: number) => {
		const size = slots.length;
		if (size < 2 || slots.filter(Boolean).length < 2) return;
		const winners: (Source | null)[] = [];
		const losers: (Source | null)[] = [];
		for (let i = 0; i < size; i += 2) {
			const [home, away] = [slots[i], slots[i + 1]];
			if (home && away) {
				const match = drafts.push({ phase, group: null, size, place, home, away, round }) - 1;
				winners.push({ type: 'winner', match });
				losers.push({ type: 'loser', match });
			} else {
				winners.push(home ?? away);
				losers.push(null);
			}
		}
		play(winners, place, round + 1);
		if (placement === 'all' || (placement === 'third' && size === 4 && place === 1))
			play(losers, place + size / 2, round + 1);
	};

	if (format === 'finals') {
		for (let i = 0; i < entries.length; i += 2) play(entries.slice(i, i + 2), i + 1, 0);
		return;
	}
	const order = bracketOrder(2 ** Math.ceil(Math.log2(entries.length)));
	if (connection === 'cross') {
		const position = new Map(order.map((seed, i) => [seed - 1, i]));
		// The number of differing bits is the round in which two bracket positions can meet.
		keepGroupsApart(
			entries,
			(i, j) => 16 ** -(32 - Math.clz32(position.get(i)! ^ position.get(j)!))
		);
	}
	play(
		order.map((seed) => entries[seed - 1] ?? null),
		1,
		0
	);
}

/**
 * Fills time slots pitch by pitch in round order, preferring matches whose teams rested.
 * ponytail: greedy, so awkward group/pitch combinations may take a slot longer than the optimum
 */
function schedule(drafts: Draft[], first: number, pitches: number) {
	const result = new Map<number, { slot: number; pitch: number }>();
	const lastSlot = new Map<string, number>();
	const remaining = drafts
		.slice(first)
		.map((_, i) => first + i)
		// The deciding matches come last within a round.
		.sort(
			(a, b) =>
				drafts[a].round - drafts[b].round ||
				(drafts[b].place ?? 0) - (drafts[a].place ?? 0) ||
				a - b
		);

	/** The slot in which this participant last played, Infinity if not known yet. */
	const lastPlayed = (source: Source) =>
		source.type === 'winner' || source.type === 'loser'
			? (result.get(source.match)?.slot ?? Infinity)
			: (lastSlot.get(JSON.stringify(source)) ?? -Infinity);

	for (let slot = 0; remaining.length; slot++) {
		let pitch = 1;
		for (const latest of [slot - 2, slot - 1])
			for (let i = 0; i < remaining.length && pitch <= pitches;) {
				const { home, away } = drafts[remaining[i]];
				if (Math.max(lastPlayed(home), lastPlayed(away)) > latest) {
					i++;
					continue;
				}
				result.set(remaining[i], { slot, pitch: pitch++ });
				lastSlot.set(JSON.stringify(home), slot);
				lastSlot.set(JSON.stringify(away), slot);
				remaining.splice(i, 1);
			}
	}
	return drafts.slice(first).map((_, i) => result.get(first + i)!);
}

// ponytail: plain wall-clock arithmetic, wrong if a clock change happens during the tournament
function addMinutes(start: string, minutes: number) {
	return new Date(Date.parse(`${start}Z`) + minutes * 60_000).toISOString().slice(0, 16);
}

/** When each phase takes place, with positions in percent on an axis of full hours. */
export function phaseTimes(matches: PlannedMatch[], matchMinutes: number) {
	const hour = 60;
	const minutes = (time: string) => Date.parse(`${time}Z`) / 60_000;
	const phases = [...new Set(matches.map(({ phase }) => phase))].map((index) => {
		const starts = matches.filter(({ phase }) => phase === index).map(({ start }) => start);
		// ISO times sort chronologically.
		starts.sort();
		return { index, start: starts[0], end: addMinutes(starts.at(-1)!, matchMinutes) };
	});
	const from = Math.floor(minutes(phases[0].start) / hour) * hour;
	const to = Math.ceil(minutes(phases.at(-1)!.end) / hour) * hour;
	const position = (time: number) => ((time - from) / (to - from)) * 100;

	// At most 7 labels, so that they fit on phones; whole days for very long tournaments.
	const hours = (to - from) / hour;
	const step =
		hour * ([1, 2, 3, 6, 12].find((s) => hours / s <= 6) ?? Math.ceil(hours / 24 / 6) * 24);
	const ticks: { time: string; position: number }[] = [];
	for (let t = Math.ceil(from / step) * step; t <= to; t += step)
		ticks.push({ time: addMinutes('1970-01-01T00:00', t), position: position(t) });

	return {
		phases: phases.map((phase) => {
			const left = position(minutes(phase.start));
			return { ...phase, left, width: position(minutes(phase.end)) - left };
		}),
		ticks
	};
}
