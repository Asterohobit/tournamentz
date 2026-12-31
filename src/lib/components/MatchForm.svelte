<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { formatTime, matchLabel, participantLabel } from '#lib/labels.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { matchStatus, type Match, type Participants } from '#lib/tournament/view.ts';

	type Props = { match: Match; participants: Participants; teams: string[]; error?: string };
	let { match, participants, teams, error }: Props = $props();

	const saved = $derived({
		home: match.homeScore,
		away: match.awayScore,
		live: matchStatus(match) === 'live'
	});
	// Only reset after saving this match, so that saving another one keeps unsaved input.
	let edited = $state(untrack(() => ({ ...saved })));

	// Emptied number inputs are bound as null or undefined.
	const unsaved = $derived(
		(edited.home ?? null) !== saved.home ||
			(edited.away ?? null) !== saved.away ||
			edited.live !== saved.live
	);
	const status = $derived(matchStatus(match));
	const home = $derived(participantLabel(participants.home, match.home, teams));
	const away = $derived(participantLabel(participants.away, match.away, teams));
	const known = $derived(participants.home !== null && participants.away !== null);
</script>

<form
	class={['card', { unsaved }]}
	method="post"
	action="?/score"
	autocomplete="off"
	{@attach enhance(() => async ({ result, update }) => {
		await update({ reset: false });
		// Not from `saved`: it is still outdated if saving another match superseded this refresh.
		if (result.type === 'success') edited = result.data!.saved as typeof edited;
	})}
>
	<input type="hidden" name="number" value={match.number} />
	<p class="muted wide">
		{match.number} · {formatTime(match.start)} · {m.pitch({ n: match.pitch })} · {matchLabel(match)}
		{#if status === 'live'}<strong class="live-note">{m.live()}</strong>{/if}
		{#if status === 'finished'}<strong>{m.finished()}</strong>{/if}
	</p>
	<span class="home">{home}</span>
	<div class="controls">
		<input
			name="home"
			type="number"
			min="0"
			max="999"
			aria-label={m.score_for({ team: home })}
			bind:value={edited.home}
			disabled={!known}
		/>
		<input
			name="away"
			type="number"
			min="0"
			max="999"
			aria-label={m.score_for({ team: away })}
			bind:value={edited.away}
			disabled={!known}
		/>
	</div>
	<span class="away">{away}</span>
	<div class="controls save">
		<label>
			<input name="live" type="checkbox" bind:checked={edited.live} disabled={!known} />
			{m.live()}
		</label>
		<button class="primary" aria-label={m.save()} title={m.save()} disabled={!known}>
			<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
				<path d="M4 4h13l3 3v13H4zM8 4v5h7V4M7 20v-7h10v7" />
			</svg>
		</button>
	</div>
	{#if error}<p class="error wide" role="alert">{error}</p>{/if}
</form>

<style>
	form {
		display: grid;
		grid-template-columns: 1fr auto 1fr auto;
		gap: 0.5rem;
		align-items: center;
		overflow-wrap: anywhere;
	}
	.unsaved {
		border-color: var(--unsaved);
		box-shadow: 0 0 0 1px var(--unsaved);
	}
	.wide {
		grid-column: 1 / -1;
		margin: 0;
		text-align: center;
	}
	.home {
		text-align: right;
	}
	.controls {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	input[type='number'] {
		width: 4.5rem;
		text-align: center;
		padding-inline: 0.25rem;
	}
	label {
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}
	input[type='checkbox'] {
		width: 1.15rem;
		height: 1.15rem;
		accent-color: var(--accent);
	}
	button {
		display: flex;
		padding: 0.6rem;
	}
	path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linejoin: round;
	}
	/* Phones: names above, all controls next to each other below. */
	@media (max-width: 40rem) {
		form {
			grid-template-columns: 1fr 1fr;
		}
		.away {
			order: 1;
		}
		.controls {
			order: 2;
			justify-content: end;
		}
		.save {
			justify-content: start;
		}
		.wide:last-child {
			order: 3;
		}
		input[type='number'] {
			width: 3.75rem;
		}
	}
</style>
