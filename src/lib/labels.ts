import { m } from '#lib/paraglide/messages.js';
import { getLocale } from '#lib/paraglide/runtime.js';
import type { ConfigError } from './tournament/config';
import type { PlannedMatch, Source } from './tournament/plan';

/** A, B, ..., Z, AA, AB, ... */
export function groupName(group: number): string {
	const letter = String.fromCharCode(65 + (group % 26));
	return group < 26 ? letter : groupName(Math.floor(group / 26) - 1) + letter;
}

export function participantLabel(team: number | null, source: Source, teams: string[]): string {
	if (team !== null) return teams[team];
	switch (source.type) {
		case 'team':
			return teams[source.team];
		case 'group':
			return m.source_group({ place: source.place, name: groupName(source.group) });
		case 'nth':
			return m.source_nth({ place: source.place, nth: source.nth });
		case 'winner':
			return m.source_winner({ n: source.match });
		case 'loser':
			return m.source_loser({ n: source.match });
	}
}

export function matchLabel({ group, size, place }: PlannedMatch): string {
	if (group !== null) return m.group({ name: groupName(group) });
	if (size === null || place === null) return '';
	if (size === 2) return place === 1 ? m.round_final() : m.round_place({ place });
	if (place > 1) return m.round_places({ from: place, to: place + size - 1 });
	if (size === 4) return m.round_semi();
	if (size === 8) return m.round_quarter();
	return m.round_of({ n: size });
}

export const configErrorLabel = (error: ConfigError) =>
	({
		invalid: m.error_invalid,
		groupsTooSmall: m.error_groupsTooSmall,
		tooManyEntrants: m.error_tooManyEntrants,
		finalsOdd: m.error_finalsOdd
	})[error]();

// Start times are wall-clock times without a zone; formatting them as UTC leaves them unchanged.
const format = (start: string, options: Intl.DateTimeFormatOptions) =>
	new Intl.DateTimeFormat(getLocale(), { ...options, timeZone: 'UTC' }).format(
		new Date(`${start}Z`)
	);
export const formatDateTime = (start: string) =>
	format(start, { dateStyle: 'full', timeStyle: 'short' });
export const formatDay = (start: string) => format(start, { dateStyle: 'full' });
export const formatTime = (start: string) => format(start, { timeStyle: 'short' });
/** Includes the dates if the times are on different days. */
export const formatTimeRange = (start: string, end: string) =>
	new Intl.DateTimeFormat(getLocale(), {
		hour: 'numeric',
		minute: '2-digit',
		timeZone: 'UTC'
	}).formatRange(new Date(`${start}Z`), new Date(`${end}Z`));
/** A full hour on a time axis; midnight is shown as the day that begins. */
export const formatHour = (time: string) =>
	format(
		time,
		time.endsWith('T00:00') ? { day: 'numeric', month: 'numeric' } : { hour: 'numeric' }
	);
