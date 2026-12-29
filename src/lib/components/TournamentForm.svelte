<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import PlanPreview from '#lib/components/PlanPreview.svelte';
	import { configErrorLabel } from '#lib/labels.ts';
	import { m } from '#lib/paraglide/messages.js';
	import {
		CONNECTIONS,
		FORMATS,
		LIMITS,
		PLACEMENTS,
		type ConfigError,
		type Phase,
		type TieBreaker,
		type TournamentConfig
	} from '#lib/tournament/config.ts';

	type Props = {
		initial: TournamentConfig;
		/** Only names can still be changed. */
		locked?: boolean;
		error?: ConfigError;
		submitLabel: string;
		/** Gets the tournament name as it is typed. */
		heading: (name: string) => string;
	};
	let { initial, locked = false, error, submitLabel, heading }: Props = $props();

	const config = $state(untrack(() => structuredClone(initial)));
	let participants = $state(untrack(() => initial.teams.length));

	const tieLabels = {
		points: m.tie_points,
		headToHead: m.tie_headToHead,
		goalDifference: m.tie_goalDifference,
		goalsScored: m.tie_goalsScored
	};
	const connectionLabels = {
		cross: m.connection_cross,
		overall: m.connection_overall,
		samePlace: m.connection_samePlace
	};
	const formatLabels = { bracket: m.format_bracket, finals: m.format_finals };
	const placementLabels = {
		none: m.placement_none,
		third: m.placement_third,
		all: m.placement_all
	};

	function resizeTeams() {
		const [min, max] = LIMITS.teams;
		if (!Number.isInteger(participants) || participants < min || participants > max) return;
		config.teams = Array.from({ length: participants }, (_, i) => config.teams[i] ?? '');
	}

	let list = $state<HTMLOListElement>();
	let dragged = $state<TieBreaker | null>(null);

	function moveTo(item: TieBreaker, index: number) {
		if (index < 0 || index >= config.tieBreakers.length) return;
		const others = config.tieBreakers.filter((other) => other !== item);
		config.tieBreakers = others.toSpliced(index, 0, item);
	}

	// Pointer events instead of the HTML drag and drop API, which does not work on touch screens.
	function startDrag(event: PointerEvent, item: TieBreaker) {
		if (event.button !== 0) return;
		dragged = item;
		// The list captures the pointer because the dragged element itself moves in the DOM.
		list?.setPointerCapture(event.pointerId);
	}

	function drag(event: PointerEvent) {
		if (!dragged || !list) return;
		const target = [...list.children].findIndex((row) => {
			const { top, bottom } = row.getBoundingClientRect();
			return event.clientY >= top && event.clientY <= bottom;
		});
		if (target !== -1 && config.tieBreakers[target] !== dragged) moveTo(dragged, target);
	}

	async function moveByKey(event: KeyboardEvent, item: TieBreaker, index: number) {
		const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
		if (!step) return;
		event.preventDefault();
		const button = event.currentTarget as HTMLButtonElement;
		moveTo(item, index + step);
		// Moving the element in the DOM drops its focus.
		await tick();
		button.focus();
	}

	function addPhase(type: Phase['type']) {
		const previous = config.phases.at(-1);
		const available =
			previous && config.phases.length > 1 ? previous.entrants : config.teams.length;
		const shared = {
			entrants: previous ? Math.max(2, Math.min(4, available)) : config.teams.length,
			connection: 'cross' as const
		};
		config.phases.push(
			type === 'groups'
				? { type, groups: 1, ...shared }
				: { type, format: 'bracket', placement: 'none', ...shared }
		);
	}

	function removePhase(i: number) {
		config.phases.splice(i, 1);
	}

	const canAdd = $derived(
		config.phases.length < LIMITS.phases[1] && config.phases.at(-1)?.type !== 'knockout'
	);
</script>

{#snippet number(
	label: string,
	key: 'pitches' | 'matchMinutes' | 'breakMinutes' | 'phaseBreakMinutes'
)}
	<label>
		{label}
		<input
			type="number"
			required
			min={LIMITS[key][0]}
			max={LIMITS[key][1]}
			bind:value={config[key]}
		/>
	</label>
{/snippet}

<h1>{heading(config.name.trim())}</h1>
<div class="planner">
	<form
		method="post"
		{@attach enhance(
			() =>
				({ update }) =>
					update({ reset: false })
		)}
	>
		<input type="hidden" name="config" value={JSON.stringify(config)} />
		{#if locked}<p class="muted">{m.locked()}</p>{/if}

		<section class="card">
			<h2>{m.general()}</h2>
			<label>
				{m.tournament_name()}<input required maxlength="100" bind:value={config.name} />
			</label>
			<fieldset class="plain fields" disabled={locked}>
				<label>
					{m.start()}<input type="datetime-local" required bind:value={config.start} />
				</label>
				{@render number(m.pitches(), 'pitches')}
				{@render number(m.match_minutes(), 'matchMinutes')}
				{@render number(m.break_minutes(), 'breakMinutes')}
				{@render number(m.phase_break_minutes(), 'phaseBreakMinutes')}
			</fieldset>
		</section>

		<section class="card">
			<h2>{m.teams()}</h2>
			<label class="narrow">
				{m.participants()}
				<input
					type="number"
					required
					disabled={locked}
					min={LIMITS.teams[0]}
					max={LIMITS.teams[1]}
					bind:value={participants}
					oninput={resizeTeams}
				/>
			</label>
			<div class="fields">
				{#each config.teams, i (i)}
					<input
						aria-label={m.team_n({ n: i + 1 })}
						placeholder="Team {i + 1}"
						maxlength="100"
						bind:value={config.teams[i]}
					/>
				{/each}
			</div>
		</section>

		<fieldset class="plain" disabled={locked}>
			<section class="card">
				<h2>{m.phases()}</h2>
				{#each config.phases as phase, i (i)}
					<div class="phase">
						<h3>
							{m.phase_n({ n: i + 1 })}: {phase.type === 'groups'
								? m.group_phase()
								: m.knockout_phase()}
						</h3>
						<div class="fields">
							{#if phase.type === 'groups'}
								<label>
									{m.number_of_groups()}
									<input
										type="number"
										required
										min={LIMITS.groups[0]}
										max={LIMITS.groups[1]}
										bind:value={phase.groups}
									/>
								</label>
							{:else}
								<label>
									{m.format()}
									<select bind:value={phase.format}>
										{#each FORMATS as format (format)}
											<option value={format}>{formatLabels[format]()}</option>
										{/each}
									</select>
								</label>
								{#if phase.format === 'bracket'}
									<label>
										{m.placement()}
										<select bind:value={phase.placement}>
											{#each PLACEMENTS as placement (placement)}
												<option value={placement}>{placementLabels[placement]()}</option>
											{/each}
										</select>
									</label>
								{/if}
							{/if}
							{#if i > 0}
								<label>
									{m.entrants()}
									<input
										type="number"
										required
										min={LIMITS.teams[0]}
										max={LIMITS.teams[1]}
										bind:value={phase.entrants}
									/>
								</label>
								{#if phase.type === 'groups' || phase.format === 'bracket'}
									<label>
										{m.connection()}
										<select bind:value={phase.connection}>
											{#each CONNECTIONS as connection (connection)}
												{#if connection !== 'samePlace' || phase.type === 'groups'}
													<option value={connection}>{connectionLabels[connection]()}</option>
												{/if}
											{/each}
										</select>
									</label>
								{/if}
							{/if}
						</div>
						{#if i > 0}<p class="muted">{m.entrants_hint()}</p>{/if}
						<button type="button" onclick={() => removePhase(i)}>{m.remove_phase()}</button>
					</div>
				{/each}
				<div class="actions">
					<button type="button" disabled={!canAdd} onclick={() => addPhase('groups')}>
						{m.add_group_phase()}
					</button>
					<button type="button" disabled={!canAdd} onclick={() => addPhase('knockout')}>
						{m.add_knockout_phase()}
					</button>
				</div>
			</section>

			<section class="card">
				<h2>{m.tie_breakers()}</h2>
				<p class="muted">{m.tie_breakers_hint()}</p>
				<ol
					bind:this={list}
					onpointermove={drag}
					onpointerup={() => (dragged = null)}
					onpointercancel={() => (dragged = null)}
				>
					{#each config.tieBreakers as tieBreaker, i (tieBreaker)}
						<li>
							<button
								type="button"
								class={{ dragged: dragged === tieBreaker }}
								onpointerdown={(event) => startDrag(event, tieBreaker)}
								onkeydown={(event) => moveByKey(event, tieBreaker, i)}
							>
								<span class="muted" aria-hidden="true">⠿</span>
								{i + 1}. {tieLabels[tieBreaker]()}
							</button>
						</li>
					{/each}
				</ol>
			</section>
		</fieldset>

		{#if error}<p class="error" role="alert">{configErrorLabel(error)}</p>{/if}
		<button class="primary">{submitLabel}</button>
	</form>
	<aside><PlanPreview {config} /></aside>
</div>

<style>
	.planner > * {
		min-width: 0;
	}
	aside {
		margin-top: 1rem;
	}
	@media (min-width: 64rem) {
		:global(main:has(.planner)) {
			max-width: 96rem;
		}
		.planner {
			display: grid;
			grid-template-columns: 1fr 1fr;
			gap: 1rem;
			align-items: start;
		}
		aside {
			position: sticky;
			top: 1rem;
			max-height: calc(100vh - 2rem);
			margin-top: 0;
			overflow-y: auto;
		}
	}
	.plain {
		border: 0;
		margin: 0;
		padding: 0;
		min-width: 0;
	}
	.plain.fields {
		margin-top: 0.75rem;
	}
	.narrow {
		max-width: 14rem;
	}
	.phase {
		border-bottom: 1px solid var(--border);
		margin-bottom: 1rem;
		padding-bottom: 1rem;
	}
	h3 {
		margin: 0 0 0.5rem;
	}
	ol {
		list-style: none;
		margin: 0;
		padding: 0;
		max-width: 24rem;
	}
	li {
		padding: 0.2rem 0;
	}
	li button {
		width: 100%;
		text-align: left;
		cursor: grab;
		touch-action: none;
		user-select: none;
	}
	li .dragged {
		cursor: grabbing;
		border-color: var(--accent);
		box-shadow: 0 2px 8px rgb(0 0 0 / 0.25);
	}
</style>
