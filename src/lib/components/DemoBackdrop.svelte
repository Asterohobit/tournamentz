<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';
	import GroupTables from '#lib/components/GroupTables.svelte';
	import LiveBracket from '#lib/components/LiveBracket.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { demoConfig, demoMatchesAfter } from '#lib/tournament/demo.ts';
	import { computeView, matchStatus, splitPhases } from '#lib/tournament/view.ts';

	const { teams } = demoConfig;
	let changes = $state(0);
	const matches = $derived(demoMatchesAfter(changes));
	const { participants, groups } = $derived(computeView(demoConfig, matches, {}));
	const knockout = $derived(splitPhases(matches)[1].matches);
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

<!-- Decoration only: hidden from assistive technology and not focusable. -->
<div class="backdrop" aria-hidden="true" inert>
	<div class="screen">
		<div class="groups">
			<h2>{m.group_phase()}</h2>
			<GroupTables {groups} {teams} {playing} />
		</div>
		<div>
			<h2>{m.knockout_phase()}</h2>
			<LiveBracket matches={knockout} {participants} {teams} />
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
