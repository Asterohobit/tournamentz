import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type { TournamentConfig } from '../../tournament/config';
import type { Source } from '../../tournament/plan';
import type { Decisions } from '../../tournament/view';
import { user } from './auth.schema';

export const tournament = sqliteTable(
	'tournament',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		ownerId: text('owner_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		config: text('config', { mode: 'json' }).$type<TournamentConfig>().notNull(),
		decisions: text('decisions', { mode: 'json' }).$type<Decisions>().notNull().default({}),
		createdAt: integer('created_at', { mode: 'timestamp_ms' })
			.notNull()
			.$defaultFn(() => new Date())
	},
	(table) => [index('tournament_owner_idx').on(table.ownerId)]
);

export const match = sqliteTable(
	'match',
	{
		tournamentId: text('tournament_id')
			.notNull()
			.references(() => tournament.id, { onDelete: 'cascade' }),
		number: integer('number').notNull(),
		phase: integer('phase').notNull(),
		group: integer('group'),
		size: integer('size'),
		place: integer('place'),
		home: text('home', { mode: 'json' }).$type<Source>().notNull(),
		away: text('away', { mode: 'json' }).$type<Source>().notNull(),
		pitch: integer('pitch').notNull(),
		start: text('start').notNull(),
		homeScore: integer('home_score'),
		awayScore: integer('away_score'),
		finished: integer('finished', { mode: 'boolean' }).notNull().default(false)
	},
	(table) => [primaryKey({ columns: [table.tournamentId, table.number] })]
);

export * from './auth.schema';
