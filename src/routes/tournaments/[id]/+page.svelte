<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import GroupTables from '#lib/components/GroupTables.svelte';
	import LiveBracket from '#lib/components/LiveBracket.svelte';
	import MatchFilter from '#lib/components/MatchFilter.svelte';
	import RollingNumber from '#lib/components/RollingNumber.svelte';
	import {
		formatDateTime,
		formatDay,
		formatTime,
		matchLabel,
		participantLabel
	} from '#lib/labels.ts';
	import { m } from '#lib/paraglide/messages.js';
	import {
		emptyFilter,
		isSelected,
		isShown,
		matchStatus,
		splitPhases,
		type Match
	} from '#lib/tournament/view.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let filter = $state(emptyFilter());
	const shown = $derived(
		data.matches.filter((match) => isShown(filter, match, data.participants[match.number]))
	);
	const tables = $derived(
		data.groups.filter(({ group, rows }) =>
			isSelected(
				filter,
				group,
				rows.map(({ team }) => team)
			)
		)
	);
	const live = $derived(shown.filter((match) => matchStatus(match) === 'live'));

	// Independent of the filter, which only decides which matches and tables are listed.
	const playing = $derived(
		data.matches
			.filter((match) => matchStatus(match) === 'live')
			.flatMap(({ number }) => [data.participants[number].home, data.participants[number].away])
	);

	$effect(() => {
		const timer = setInterval(() => {
			// A failed refresh keeps the last known state; the next one tries again.
			if (!document.hidden && navigator.onLine) refreshAll().catch(() => {});
		}, 5000);
		return () => clearInterval(timer);
	});
</script>

<svelte:head><title>{data.name} – Tournamentz</title></svelte:head>

{#snippet row(match: Match)}
	{const who = $derived(data.participants[match.number])}
	{const status = $derived(matchStatus(match))}
	<li>
		<span class="muted meta">
			{match.number} · {formatTime(match.start)} · {m.pitch({ n: match.pitch })} · {matchLabel(
				match
			)}
			{#if status === 'live'}<strong class="live-note">{m.live()}</strong>{/if}
		</span>
		<span class="home">{participantLabel(who.home, match.home, data.teams)}</span>
		<span class={['score', { live: status === 'live' }]}>
			{#if match.homeScore === null || match.awayScore === null}{m.versus()}{:else}<RollingNumber
					value={match.homeScore}
				/>:<RollingNumber value={match.awayScore} />{/if}
		</span>
		<span>{participantLabel(who.away, match.away, data.teams)}</span>
	</li>
{/snippet}

<h1>{data.name}</h1>
<p class="muted">{formatDateTime(data.start)}</p>
{#if data.isOwner}
	<div class="actions">
		<a class="button" href={resolve('/tournaments/[id]/results', { id: data.id })}>{m.results()}</a>
		<a class="button" href={resolve('/tournaments/[id]/edit', { id: data.id })}>{m.edit()}</a>
	</div>
{/if}

<MatchFilter matches={data.matches} teams={data.teams} bind:filter />

{#if live.length}
	<section class="card">
		<h2 class="live-note">{m.live()}</h2>
		<ul>
			{#each live as match (match.number)}{@render row(match)}{/each}
		</ul>
	</section>
{/if}

{#each splitPhases(shown) as { index, isGroups, matches } (index)}
	<section class="phase">
		<h2>
			{m.phase_n({ n: index + 1 })}: {isGroups ? m.group_phase() : m.knockout_phase()}
		</h2>
		{#if isGroups}
			<GroupTables
				groups={tables.filter(({ phase }) => phase === index)}
				teams={data.teams}
				{playing}
			/>
		{:else}
			<!-- Always the whole tree: the filter only narrows down the schedule below. -->
			<div class="card">
				<LiveBracket
					matches={data.matches.filter(({ phase }) => phase === index)}
					participants={data.participants}
					teams={data.teams}
				/>
			</div>
		{/if}
		<details class="card">
			<summary>{m.schedule()}</summary>
			<ul>
				{#each matches as match, i (match.number)}
					{const previous = $derived(matches[i - 1]?.start ?? data.start)}
					{#if match.start.slice(0, 10) !== previous.slice(0, 10)}
						<li class="day">{formatDay(match.start)}</li>
					{/if}
					{@render row(match)}
				{/each}
			</ul>
		</details>
	</section>
{:else}
	<p>{m.filter_empty()}</p>
{/each}

{#if data.winner !== null}
	<p class="card winner">
		<span aria-hidden="true">🏆</span>
		{m.winner({ team: data.teams[data.winner] })}
	</p>
{/if}

<style>
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li {
		display: grid;
		grid-template-columns: 1fr 4rem 1fr;
		align-items: center;
		padding: 0.6rem 0;
		border-bottom: 1px solid var(--border);
		overflow-wrap: anywhere;
	}
	li:last-child {
		border-bottom: 0;
	}
	.winner {
		margin-top: 1.5rem;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 700;
		overflow-wrap: anywhere;
	}
	.day {
		display: block;
		font-weight: 700;
	}
	.meta {
		grid-column: 1 / -1;
		text-align: center;
	}
	.home {
		text-align: right;
	}
	.score {
		text-align: center;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.live {
		color: var(--danger);
	}
</style>
