<script lang="ts">
	import type { Snippet } from 'svelte';
	import { layoutBracket } from '#lib/tournament/bracket.ts';
	import type { PlannedMatch } from '#lib/tournament/plan.ts';

	type Props = {
		matches: PlannedMatch[];
		/** The content of one match: three lines, each a `div`. */
		children: Snippet<[PlannedMatch]>;
	};
	let { matches, children }: Props = $props();

	// Measurements in rem
	const WIDTH = 11;
	const HEIGHT = 4.5;
	const COLUMN = WIDTH + 2;
	const ROW = HEIGHT + 0.75;

	const nodes = $derived(layoutBracket(matches));
	const width = $derived(Math.max(...nodes.map((n) => n.column)) * COLUMN + WIDTH);
	const height = $derived(Math.max(...nodes.map((n) => n.row)) * ROW + HEIGHT);
</script>

<div class="scroll">
	<div class="bracket" style:width="{width}rem" style:height="{height}rem">
		<svg viewBox="0 0 {width} {height}" aria-hidden="true">
			{#each nodes as { match, column, row, feeders } (match.number)}
				{#each feeders as feeder (feeder.match.number)}
					<path
						d="M{feeder.column * COLUMN + WIDTH} {feeder.row * ROW + HEIGHT / 2}H{column * COLUMN -
							1}V{row * ROW + HEIGHT / 2}H{column * COLUMN}"
					/>
				{/each}
			{/each}
		</svg>
		{#each nodes as { match, column, row } (match.number)}
			<div
				class="match"
				style:left="{column * COLUMN}rem"
				style:top="{row * ROW}rem"
				style:width="{WIDTH}rem"
				style:height="{HEIGHT}rem"
			>
				{@render children(match)}
			</div>
		{/each}
	</div>
</div>

<style>
	.scroll {
		overflow-x: auto;
	}
	.bracket {
		position: relative;
	}
	.match {
		position: absolute;
		background: var(--bg);
		border: 1px solid var(--border);
		border-radius: 0.5rem;
		padding: 0.4rem 0.6rem;
		font-size: 0.85rem;
	}
	.match > :global(div) {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.match > :global(.muted) {
		font-size: 0.75rem;
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	path {
		fill: none;
		stroke: var(--muted);
		stroke-width: 0.1;
	}
</style>
