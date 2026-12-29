<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';
	import Bracket from '#lib/components/Bracket.svelte';
	import GroupTables from '#lib/components/GroupTables.svelte';
	import RollingNumber from '#lib/components/RollingNumber.svelte';
	import { matchLabel, participantLabel } from '#lib/labels.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { demoConfig, demoMatches, demoMatchesAfter } from '#lib/tournament/demo.ts';
	import type { PlannedMatch, Source } from '#lib/tournament/plan.ts';
	import { computeView, matchStatus, splitPhases } from '#lib/tournament/view.ts';

	const { teams } = demoConfig;
	let changes = $state(0);
	const matches = $derived(demoMatchesAfter(changes));
	const { participants, groups } = $derived(computeView(demoConfig, matches, {}));
	const knockout = splitPhases(demoMatches)[1].matches;
	const playing = $derived(
		matches
			.filter((match) => matchStatus(match) === 'live')
			.flatMap(({ number }) => [participants[number].home, participants[number].away])
	);

	$effect(() => {
		if (prefersReducedMotion.current) return;
		const timer = setInterval(() => {
			if (!document.hidden) changes++;
		}, 3000);
		return () => clearInterval(timer);
	});
</script>

{#snippet side(team: number | null, source: Source, score: number | null, live: boolean)}
	<div class={['side', { live }]}>
		<span>{participantLabel(team, source, teams)}</span>
		{#if score !== null}<RollingNumber value={score} />{/if}
	</div>
{/snippet}

<!-- Decoration only: hidden from assistive technology and not focusable. -->
<div class="backdrop" aria-hidden="true" inert>
	<div class="screen">
		<div class="groups">
			<h2>{m.group_phase()}</h2>
			<GroupTables {groups} {teams} {playing} />
		</div>
		<div>
			<h2>{m.knockout_phase()}</h2>
			<Bracket matches={knockout}>
				{#snippet children({ number }: PlannedMatch)}
					{const match = $derived(matches[number - 1])}
					{const { home, away } = $derived(participants[number])}
					{const live = $derived(matchStatus(match) === 'live')}
					<div class="muted">
						{matchLabel(match)}
						{#if live}<strong class="live-note">{m.live()}</strong>{/if}
					</div>
					{@render side(home, match.home, match.homeScore, live)}
					{@render side(away, match.away, match.awayScore, live)}
				{/snippet}
			</Bracket>
		</div>
	</div>
</div>

<style>
	.backdrop {
		position: fixed;
		inset: 0;
		z-index: -1;
		overflow: hidden;
		perspective: 100rem;
	}
	.screen {
		position: absolute;
		top: 16rem;
		left: 3vw;
		display: flex;
		gap: 2rem;
		width: 98rem;
		padding: 1.5rem;
		background: var(--bg);
		border: 0.6rem solid var(--border);
		border-radius: 1.5rem;
		box-shadow: 2rem 3rem 5rem rgb(0 0 0 / 0.35);
		transform-origin: top left;
		/* tan(atan2()) divides two lengths: the screen always spans the viewport. */
		--fit: 90rem;
		transform: rotateY(24deg) rotateX(6deg) rotateZ(-1deg) scale(tan(atan2(100vw, var(--fit))));
	}
	.groups {
		flex: 1;
	}
	.side {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.live {
		color: var(--danger);
	}
	/* Too narrow for both phases side by side: the knockout phase with the live matches comes first. */
	@media (max-width: 48rem) {
		.screen {
			flex-direction: column-reverse;
			top: 18rem;
			width: 42rem;
			--fit: 42rem;
		}
	}
</style>
