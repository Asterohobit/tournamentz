import { error, redirect, type RequestEvent } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import type { TournamentConfig } from '#lib/tournament/config.ts';
import { generatePlan } from '#lib/tournament/plan.ts';
import type { Decisions, Match } from '#lib/tournament/view.ts';
import { db } from './db';
import { match, tournament } from './db/schema';

export function requireUser({ locals }: RequestEvent) {
	if (!locals.user) redirect(303, '/login');
	return locals.user;
}

export async function getTournament(id: string) {
	const [found] = await db.select().from(tournament).where(eq(tournament.id, id));
	if (!found) error(404);
	const matches: Match[] = await db
		.select()
		.from(match)
		.where(eq(match.tournamentId, id))
		.orderBy(match.number);
	return { ...found, matches };
}

export async function getOwnTournament(event: RequestEvent, id: string) {
	const user = requireUser(event);
	const found = await getTournament(id);
	if (found.ownerId !== user.id) error(403);
	return found;
}

export const hasResults = (matches: Match[]) => matches.some((m) => m.homeScore !== null);

export function listTournaments(ownerId: string) {
	return db
		.select({ id: tournament.id, config: tournament.config })
		.from(tournament)
		.where(eq(tournament.ownerId, ownerId))
		.orderBy(desc(tournament.createdAt));
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Inserts in chunks because SQLite limits the number of parameters per statement. */
function insertPlan(tx: Transaction, tournamentId: string, config: TournamentConfig) {
	const rows = generatePlan(config).map((planned) => ({ ...planned, tournamentId }));
	for (let i = 0; i < rows.length; i += 500)
		tx.insert(match)
			.values(rows.slice(i, i + 500))
			.run();
}

export function createTournament(ownerId: string, config: TournamentConfig) {
	const id = crypto.randomUUID();
	db.transaction((tx) => {
		tx.insert(tournament).values({ id, ownerId, config }).run();
		insertPlan(tx, id, config);
	});
	return id;
}

/** Replaces the whole plan, so only call this while there are no results. */
export function replacePlan(id: string, config: TournamentConfig) {
	db.transaction((tx) => {
		tx.update(tournament).set({ config, decisions: {} }).where(eq(tournament.id, id)).run();
		tx.delete(match).where(eq(match.tournamentId, id)).run();
		insertPlan(tx, id, config);
	});
}

export async function saveConfig(id: string, config: TournamentConfig) {
	await db.update(tournament).set({ config }).where(eq(tournament.id, id));
}

export async function saveDecisions(id: string, decisions: Decisions) {
	await db.update(tournament).set({ decisions }).where(eq(tournament.id, id));
}

export async function saveScore(
	id: string,
	number: number,
	score: Pick<Match, 'homeScore' | 'awayScore' | 'finished'>
) {
	await db
		.update(match)
		.set(score)
		.where(and(eq(match.tournamentId, id), eq(match.number, number)));
}
