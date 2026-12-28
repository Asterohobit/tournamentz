export const TIE_BREAKERS = ['points', 'headToHead', 'goalDifference', 'goalsScored'] as const;
export type TieBreaker = (typeof TIE_BREAKERS)[number];

/**
 * How the placements of one phase become the participants of the next:
 * - cross: teams from the same group are kept apart for as long as possible
 * - overall: seeded by the ranking across all groups
 * - samePlace: group winners play each other, runners-up play each other, ... (group phases only)
 */
export const CONNECTIONS = ['cross', 'overall', 'samePlace'] as const;
export type Connection = (typeof CONNECTIONS)[number];

/** bracket: classic knockout; finals: one match per pair of placements (1st v 2nd, 3rd v 4th, ...) */
export const FORMATS = ['bracket', 'finals'] as const;
/** Which places a bracket plays out besides the final. */
export const PLACEMENTS = ['none', 'third', 'all'] as const;

/** `entrants` is the number of teams taken from the previous phase; the first phase takes everyone. */
export type GroupPhase = {
	type: 'groups';
	groups: number;
	entrants: number;
	connection: Connection;
};
export type KnockoutPhase = {
	type: 'knockout';
	format: (typeof FORMATS)[number];
	placement: (typeof PLACEMENTS)[number];
	entrants: number;
	connection: Connection;
};
export type Phase = GroupPhase | KnockoutPhase;

export type TournamentConfig = {
	name: string;
	/** Wall-clock time at the venue, `YYYY-MM-DDTHH:mm`, deliberately without a time zone. */
	start: string;
	teams: string[];
	pitches: number;
	matchMinutes: number;
	breakMinutes: number;
	phaseBreakMinutes: number;
	tieBreakers: TieBreaker[];
	phases: Phase[];
};

export const LIMITS = {
	teams: [2, 64],
	pitches: [1, 20],
	matchMinutes: [1, 240],
	breakMinutes: [0, 240],
	phaseBreakMinutes: [0, 1440],
	groups: [1, 16],
	phases: [1, 4]
} as const;

export type ConfigError = 'invalid' | 'groupsTooSmall' | 'tooManyEntrants' | 'finalsOdd';
type Parsed = { config: TournamentConfig; error?: undefined } | { error: ConfigError };

const isObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null;
const inRange = (value: unknown, [min, max]: readonly [number, number]): value is number =>
	Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
const oneOf = <T>(value: unknown, options: readonly T[]): value is T =>
	options.includes(value as T);

function parseName(value: unknown, fallback = '') {
	const name = typeof value === 'string' ? value.trim() || fallback : '';
	return name.length > 0 && name.length <= 100 ? name : null;
}

function isStart(value: unknown): value is string {
	if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return false;
	const date = new Date(`${value}Z`);
	// The round trip rejects dates such as 31 February.
	return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Validates untrusted input and returns a config holding only known fields. */
export function parseConfig(input: unknown): Parsed {
	if (!isObject(input) || !Array.isArray(input.teams) || !Array.isArray(input.phases))
		return { error: 'invalid' };

	const name = parseName(input.name);
	const teams = input.teams.map((team, i) => parseName(team, `Team ${i + 1}`));
	const { start, pitches, matchMinutes, breakMinutes, phaseBreakMinutes, tieBreakers } = input;
	if (
		name === null ||
		!teams.every((team) => team !== null) ||
		!inRange(teams.length, LIMITS.teams) ||
		!isStart(start) ||
		!inRange(pitches, LIMITS.pitches) ||
		!inRange(matchMinutes, LIMITS.matchMinutes) ||
		!inRange(breakMinutes, LIMITS.breakMinutes) ||
		!inRange(phaseBreakMinutes, LIMITS.phaseBreakMinutes) ||
		!Array.isArray(tieBreakers) ||
		tieBreakers.length !== TIE_BREAKERS.length ||
		!TIE_BREAKERS.every((t) => tieBreakers.includes(t)) ||
		!inRange(input.phases.length, LIMITS.phases)
	)
		return { error: 'invalid' };

	const phases: Phase[] = [];
	let available = teams.length;
	for (const [i, phase] of (input.phases as unknown[]).entries()) {
		if (!isObject(phase) || !oneOf(phase.connection, CONNECTIONS)) return { error: 'invalid' };
		const entrants = i === 0 ? teams.length : phase.entrants;
		if (!inRange(entrants, LIMITS.teams)) return { error: 'invalid' };
		if (entrants > available) return { error: 'tooManyEntrants' };

		if (phase.type === 'groups') {
			if (!inRange(phase.groups, LIMITS.groups)) return { error: 'invalid' };
			if (entrants < phase.groups * 2) return { error: 'groupsTooSmall' };
			phases.push({
				type: 'groups',
				groups: phase.groups,
				entrants,
				connection: phase.connection
			});
		} else if (phase.type === 'knockout') {
			if (
				i !== input.phases.length - 1 ||
				!oneOf(phase.format, FORMATS) ||
				!oneOf(phase.placement, PLACEMENTS) ||
				phase.connection === 'samePlace'
			)
				return { error: 'invalid' };
			if (phase.format === 'finals' && entrants % 2) return { error: 'finalsOdd' };
			phases.push({
				type: 'knockout',
				format: phase.format,
				placement: phase.placement,
				entrants,
				connection: phase.connection
			});
		} else return { error: 'invalid' };
		available = entrants;
	}

	return {
		config: {
			name,
			start,
			teams,
			pitches,
			matchMinutes,
			breakMinutes,
			phaseBreakMinutes,
			tieBreakers: tieBreakers as TieBreaker[],
			phases
		}
	};
}
