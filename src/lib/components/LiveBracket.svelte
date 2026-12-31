<script lang="ts">
	import Bracket from '#lib/components/Bracket.svelte';
	import RollingNumber from '#lib/components/RollingNumber.svelte';
	import { matchLabel, participantLabel } from '#lib/labels.ts';
	import { m } from '#lib/paraglide/messages.js';
	import type { PlannedMatch, Source } from '#lib/tournament/plan.ts';
	import { matchStatus, type Match, type View } from '#lib/tournament/view.ts';

	type Props = {
		/** All matches of one knockout phase. */
		matches: Match[];
		participants: View['participants'];
		teams: string[];
	};
	let { matches, participants, teams }: Props = $props();

	const byNumber = $derived(new Map(matches.map((match) => [match.number, match])));
</script>

{#snippet side(team: number | null, source: Source, score: number | null, live: boolean)}
	{const label = $derived(participantLabel(team, source, teams))}
	<div class={['side', { live }]}>
		<span class="name" title={label}>{label}</span>
		{#if score !== null}<RollingNumber value={score} />{/if}
	</div>
{/snippet}

<Bracket {matches}>
	{#snippet children({ number }: PlannedMatch)}
		{const match = $derived(byNumber.get(number)!)}
		{const { home, away } = $derived(participants[number])}
		{const live = $derived(matchStatus(match) === 'live')}
		<div class="muted">
			{number} · {matchLabel(match)}
			{#if live}<strong class="live-note">{m.live()}</strong>{/if}
		</div>
		{@render side(home, match.home, match.homeScore, live)}
		{@render side(away, match.away, match.awayScore, live)}
	{/snippet}
</Bracket>

<style>
	.side {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		font-variant-numeric: tabular-nums;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.live {
		color: var(--danger);
	}
</style>
