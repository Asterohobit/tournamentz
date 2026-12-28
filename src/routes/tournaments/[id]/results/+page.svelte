<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import MatchFilter from '#lib/components/MatchFilter.svelte';
	import MatchForm from '#lib/components/MatchForm.svelte';
	import { emptyFilter, isShown, splitPhases, type Match } from '#lib/tournament/view.ts';
	import { groupName } from '#lib/labels.ts';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let filter = $state(emptyFilter());
	const shown = (match: Match) => isShown(filter, match, data.participants[match.number]);

	const errors = {
		score: m.error_score,
		draw: m.error_draw,
		unknown_teams: m.error_unknown_teams,
		conflict: m.error_conflict,
		tie: m.error_tie
	};
	const link = $derived(resolve('/tournaments/[id]', { id: data.id }));
</script>

<svelte:head><title>{data.name} – Tournamentz</title></svelte:head>

<h1>{data.name}</h1>
<p>{m.share_hint()} <a href={link}>{page.url.origin}{link}</a></p>
<div class="actions">
	<a class="button" href={resolve('/tournaments/[id]/edit', { id: data.id })}>{m.edit()}</a>
</div>

{#each data.ties as tie (tie.key + tie.teams.join())}
	<form class="card" method="post" action="?/tie" {@attach enhance()}>
		<h2>{m.tie_title()}</h2>
		<p>{m.tie_text()}</p>
		<input type="hidden" name="key" value={tie.key} />
		<div class="scroll">
			<table>
				<thead>
					<tr>
						<th scope="col">{m.tie_position_short()}</th>
						<th scope="col" class="team">{m.col_team()}</th>
						<th scope="col">{m.tie_group()}</th>
						<th scope="col">{m.played_long()}</th>
						<th scope="col">{m.tie_points()}</th>
						<th scope="col">{m.col_goals()}</th>
						<th scope="col">{m.difference_long()}</th>
						<th scope="col">{m.tie_headToHead()}</th>
					</tr>
				</thead>
				<tbody>
					{#each tie.rows as { id, group, played, points, goalsFor, goalsAgainst, direct }, i (id)}
						<tr>
							<td>
								<select name="team-{id}" aria-label={m.tie_position({ team: data.teams[id] })}>
									{#each tie.rows, position (position)}
										<option value={position + 1} selected={position === i}>{position + 1}</option>
									{/each}
								</select>
							</td>
							<th scope="row" class="team">{data.teams[id]}</th>
							<td>{groupName(group)}</td>
							<td>{played}</td>
							<td>{points}</td>
							<td>{goalsFor}:{goalsAgainst}</td>
							<td>{goalsFor - goalsAgainst}</td>
							<td>
								{#if direct}
									{m.tie_direct({
										points: direct.points,
										goals: `${direct.goalsFor}:${direct.goalsAgainst}`
									})}
								{:else}–{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if form?.error === 'tie'}<p class="error" role="alert">{m.error_tie()}</p>{/if}
		<button class="primary">{m.tie_save()}</button>
	</form>
{/each}

<MatchFilter matches={data.matches} teams={data.teams} bind:filter />

{#if !data.matches.some(shown)}<p>{m.filter_empty()}</p>{/if}

<!-- Filtered matches are hidden instead of removed, so that their unsaved input survives. -->
{#each splitPhases(data.matches) as { index, isGroups, matches } (index)}
	<section class="phase" hidden={!matches.some(shown)}>
		<h2>
			{m.phase_n({ n: index + 1 })}: {isGroups ? m.group_phase() : m.knockout_phase()}
		</h2>
		{#each matches as match (match.number)}
			<div hidden={!shown(match)}>
				<MatchForm
					{match}
					participants={data.participants[match.number]}
					teams={data.teams}
					error={form && 'number' in form && form.number === match.number
						? errors[form.error]()
						: undefined}
				/>
			</div>
		{/each}
	</section>
{/each}

<style>
	.scroll {
		overflow-x: auto;
		margin-bottom: 1rem;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-variant-numeric: tabular-nums;
	}
	th,
	td {
		padding: 0.35rem 0.5rem;
		text-align: center;
		border-bottom: 1px solid var(--border);
	}
	thead th {
		color: var(--muted);
		font-size: 0.85rem;
	}
	.team {
		text-align: left;
		min-width: 7rem;
		overflow-wrap: anywhere;
	}
	select {
		width: auto;
	}
</style>
