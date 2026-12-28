<script lang="ts">
	import { groupName, participantLabel } from '#lib/labels.ts';
	import { m } from '#lib/paraglide/messages.js';
	import type { GroupTable } from '#lib/tournament/view.ts';

	let { groups, teams }: { groups: GroupTable[]; teams: string[] } = $props();
</script>

<div class="tables">
	{#each groups as { group, rows } (group)}
		<section class="card">
			<h3>{m.group({ name: groupName(group) })}</h3>
			<div class="scroll">
				<table>
					<thead>
						<tr>
							<th scope="col">#</th>
							<th scope="col" class="team">{m.col_team()}</th>
							<th scope="col"><abbr title={m.played_long()}>{m.col_played()}</abbr></th>
							<th scope="col"><abbr title={m.won_long()}>{m.col_won()}</abbr></th>
							<th scope="col"><abbr title={m.drawn_long()}>{m.col_drawn()}</abbr></th>
							<th scope="col"><abbr title={m.lost_long()}>{m.col_lost()}</abbr></th>
							<th scope="col">{m.col_goals()}</th>
							<th scope="col"><abbr title={m.difference_long()}>{m.col_difference()}</abbr></th>
							<th scope="col"><abbr title={m.tie_points()}>{m.col_points()}</abbr></th>
						</tr>
					</thead>
					<tbody>
						{#each rows as row (JSON.stringify(row.source))}
							<tr>
								<td>{row.rank}</td>
								<th scope="row" class="team">{participantLabel(row.team, row.source, teams)}</th>
								<td>{row.played}</td>
								<td>{row.won}</td>
								<td>{row.drawn}</td>
								<td>{row.lost}</td>
								<td>{row.goalsFor}:{row.goalsAgainst}</td>
								<td>{row.goalsFor - row.goalsAgainst}</td>
								<td><strong>{row.points}</strong></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	{/each}
</div>

<style>
	h3 {
		margin: 0 0 0.75rem;
	}
	.tables {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 26rem), 1fr));
		gap: 0 1rem;
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-variant-numeric: tabular-nums;
	}
	th,
	td {
		padding: 0.35rem;
		text-align: center;
		border-bottom: 1px solid var(--border);
	}
	thead th {
		color: var(--muted);
		font-size: 0.85rem;
	}
	.team {
		text-align: left;
		width: 100%;
		overflow-wrap: anywhere;
		min-width: 7rem;
	}
	tbody .team {
		font-weight: 500;
	}
	abbr {
		text-decoration: none;
	}
</style>
