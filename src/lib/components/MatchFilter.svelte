<script lang="ts">
	import { groupName } from '#lib/labels.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { emptyFilter, STATUSES, type Filter, type Match } from '#lib/tournament/view.ts';

	type Props = { matches: Match[]; teams: string[]; filter: Filter };
	let { matches, teams, filter = $bindable() }: Props = $props();

	const groups = $derived(
		[...new Set(matches.flatMap(({ group }) => (group === null ? [] : [group])))].sort(
			(a, b) => a - b
		)
	);
	const count = $derived(filter.groups.length + filter.teams.length + filter.statuses.length);
	const statusLabels = { scheduled: m.not_played, live: m.live, finished: m.finished };
</script>

<div class="filter">
	<details class="card">
		<summary>
			{m.filter()}{#if count}&nbsp;({count}){/if}
		</summary>
		{#if groups.length}
			<fieldset>
				<legend>{m.filter_groups()}</legend>
				{#each groups as group (group)}
					<label>
						<input type="checkbox" value={group} bind:group={filter.groups} />
						{groupName(group)}
					</label>
				{/each}
			</fieldset>
		{/if}
		<fieldset>
			<legend>{m.filter_teams()}</legend>
			{#each teams as team, i (i)}
				<label><input type="checkbox" value={i} bind:group={filter.teams} />{team}</label>
			{/each}
		</fieldset>
		<fieldset>
			<legend>{m.filter_statuses()}</legend>
			{#each STATUSES as status (status)}
				<label>
					<input type="checkbox" value={status} bind:group={filter.statuses} />
					{statusLabels[status]()}
				</label>
			{/each}
		</fieldset>
	</details>
	{#if count}
		<button type="button" onclick={() => (filter = emptyFilter())}>{m.filter_reset()}</button>
	{/if}
</div>

<style>
	.filter {
		position: relative;
	}
	.filter > button {
		position: absolute;
		top: 1rem;
		left: 8.25rem;
		padding: 0.1rem 0.6rem;
		font-size: 0.9rem;
	}
	fieldset {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		border: 0;
		margin: 0 0 0.75rem;
		padding: 0;
		min-width: 0;
	}
	legend {
		padding: 0 0 0.35rem;
		font-weight: 600;
	}
	label {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.35rem 0.6rem;
		border: 1px solid var(--border);
		border-radius: 0.5rem;
		cursor: pointer;
		overflow-wrap: anywhere;
	}
	label:has(:checked) {
		border-color: var(--accent);
	}
	input {
		flex: none;
		width: 1.1rem;
		height: 1.1rem;
		accent-color: var(--accent);
	}
</style>
