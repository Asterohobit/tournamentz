<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';

	let { value }: { value: number } = $props();

	let column: HTMLElement;
	let previous: number | undefined;
	/** The numbers between the new and the old value, starting next to the new one. */
	let passing = $state.raw<number[]>([]);
	let rising = $state(false);

	// Like a mechanical counter: higher numbers come in from the top, lower ones from the bottom.
	$effect(() => {
		const change = value - (previous ?? value);
		previous = value;
		if (!change || prefersReducedMotion.current) return;
		rising = change > 0;
		passing = Array.from(
			{ length: Math.abs(change) },
			(_, i) => value - Math.sign(change) * (i + 1)
		);
		const roll = column.animate(
			{ transform: [`translateY(${-change * 100}%)`, 'translateY(0)'] },
			{ duration: 500, easing: 'ease-in-out' }
		);
		roll.onfinish = () => (passing = []);
		return () => roll.cancel();
	});
</script>

<span class="window">
	<span class="column" bind:this={column}>
		{value}{#if passing.length}<span class={['passing', { rising }]} aria-hidden="true">
				{#each passing as number (number)}<span>{number}</span>{/each}
			</span>{/if}
	</span>
</span>

<style>
	.window {
		display: inline-block;
		vertical-align: bottom;
		/* Only vertically, as the old number may be wider than the new one. */
		overflow-y: clip;
	}
	.column {
		display: block;
		position: relative;
	}
	.passing {
		position: absolute;
		left: 50%;
		bottom: 100%;
		display: flex;
		flex-direction: column-reverse;
		align-items: center;
		transform: translateX(-50%);
	}
	.rising {
		top: 100%;
		bottom: auto;
		flex-direction: column;
	}
</style>
