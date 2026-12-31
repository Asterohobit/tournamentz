<script lang="ts">
	import Bracket from '#lib/components/Bracket.svelte';
	import {
		configErrorLabel,
		formatHour,
		formatTime,
		formatTimeRange,
		groupName,
		matchLabel,
		participantLabel
	} from '#lib/labels.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { groupMembers } from '#lib/tournament/bracket.ts';
	import { parseConfig, type TournamentConfig } from '#lib/tournament/config.ts';
	import {
		generatePlan,
		phaseTimes,
		type PlannedMatch,
		type Source
	} from '#lib/tournament/plan.ts';
	import { splitPhases } from '#lib/tournament/view.ts';

	let { config }: { config: TournamentConfig } = $props();

	// The plan does not depend on name and start, so it can be shown before they are filled in.
	const parsed = $derived(
		parseConfig({ ...config, name: 'preview', start: config.start || '2000-01-01T00:00' })
	);
	const unplayed = { homeScore: null, awayScore: null, finished: false };
	const phases = $derived(
		parsed.error
			? []
			: splitPhases(generatePlan(parsed.config).map((match) => ({ ...match, ...unplayed })))
	);

	const times = $derived(
		parsed.error || !config.start
			? null
			: phaseTimes(
					phases.flatMap(({ matches }) => matches),
					parsed.config.matchMinutes
				)
	);
	const phaseLabel = (index: number) =>
		`${m.phase_n({ n: index + 1 })}: ${phases[index].isGroups ? m.group_phase() : m.knockout_phase()}`;
	const phaseTimeLabel = ({ index, start, end }: { index: number; start: string; end: string }) =>
		`${phaseLabel(index)}, ${formatTimeRange(start, end)}`;

	const label = (source: Source) =>
		participantLabel(null, source, parsed.error ? [] : parsed.config.teams);
	const time = (match: PlannedMatch) => (config.start ? ` · ${formatTime(match.start)}` : '');
</script>

<section class="card" aria-labelledby="preview-title">
	<h2 id="preview-title">{m.preview()}</h2>
	{#if parsed.error}
		<p class="muted">{configErrorLabel(parsed.error)}</p>
	{/if}
	{#if times}
		<div class="times" role="img" aria-label={times.phases.map(phaseTimeLabel).join('; ')}>
			{#each times.ticks as { time, position } (time)}
				<span class="tick" style:left="{position}%"><span>{formatHour(time)}</span></span>
			{/each}
			{#each times.phases as phase (phase.index)}
				<span
					class="bar"
					style:left="{phase.left}%"
					style:width="{phase.width}%"
					title={phaseTimeLabel(phase)}
				>
					{phase.index + 1}
				</span>
			{/each}
		</div>
	{/if}
	{#each phases as { index, isGroups, matches } (index)}
		{#if index > 0 && !parsed.error}
			<p class="advance muted">
				<span aria-hidden="true">↓</span>
				{m.preview_advance({ n: parsed.config.phases[index].entrants })}
			</p>
		{/if}
		<h3>
			{phaseLabel(index)}
			{#if times}
				{const { start, end } = $derived(times.phases[index])}
				<span class="muted">· {formatTimeRange(start, end)}</span>
			{/if}
		</h3>
		{#if isGroups}
			<div class="groups">
				{#each groupMembers(matches) as { group, members } (group)}
					<div class="box">
						<strong>{m.group({ name: groupName(group) })}</strong>
						<ul>
							{#each members as member (JSON.stringify(member))}
								<li title={label(member)}>{label(member)}</li>
							{/each}
						</ul>
					</div>
				{/each}
			</div>
		{:else}
			<Bracket {matches}>
				{#snippet children(match: PlannedMatch)}
					<div class="muted" title={matchLabel(match)}>
						{match.number}{time(match)} · {matchLabel(match)}
					</div>
					<div title={label(match.home)}>{label(match.home)}</div>
					<div title={label(match.away)}>{label(match.away)}</div>
				{/snippet}
			</Bracket>
		{/if}
	{/each}
</section>

<style>
	h3 {
		font-size: 1rem;
		margin: 0 0 0.5rem;
	}
	.times {
		position: relative;
		height: 4rem;
		/* Room for the outermost hour labels, which are centred on their ticks. */
		margin: 0 1.5rem 1rem;
	}
	.tick {
		position: absolute;
		top: 0;
		height: 2.75rem;
		border-left: 1px solid var(--border);
	}
	.tick span {
		position: absolute;
		top: 100%;
		transform: translateX(-50%);
		color: var(--muted);
		font-size: 0.75rem;
		white-space: nowrap;
	}
	.bar {
		position: absolute;
		top: 0.5rem;
		height: 1.75rem;
		min-width: 3px;
		overflow: hidden;
		/* Keeps phases without a break between them apart. */
		border-right: 2px solid var(--surface);
		border-radius: 4px;
		background: var(--accent);
		background-clip: padding-box;
		color: var(--on-accent);
		font-size: 0.85rem;
		font-weight: 700;
		line-height: 1.75rem;
		text-align: center;
	}
	.advance {
		text-align: center;
		margin: 0.75rem 0;
	}
	.groups {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 9rem), 1fr));
		gap: 0.75rem;
	}
	.box {
		background: var(--bg);
		border: 1px solid var(--border);
		border-radius: 0.5rem;
		padding: 0.4rem 0.6rem;
		font-size: 0.85rem;
		min-width: 0;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
