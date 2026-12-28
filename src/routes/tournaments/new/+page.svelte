<script lang="ts">
	import TournamentForm from '#lib/components/TournamentForm.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import type { TournamentConfig } from '#lib/tournament/config.ts';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();

	const initial: TournamentConfig = {
		name: '',
		start: '',
		teams: Array.from({ length: 8 }, () => ''),
		pitches: 2,
		matchMinutes: 10,
		breakMinutes: 2,
		phaseBreakMinutes: 10,
		tieBreakers: ['points', 'goalDifference', 'goalsScored', 'headToHead'],
		phases: [
			{ type: 'groups', groups: 2, entrants: 8, connection: 'cross' },
			{
				type: 'knockout',
				format: 'bracket',
				placement: 'third',
				entrants: 4,
				connection: 'cross'
			}
		]
	};
</script>

<svelte:head><title>{m.new_tournament()}</title></svelte:head>

<TournamentForm
	{initial}
	error={form?.error}
	submitLabel={m.create()}
	heading={(name) => (name ? `${m.new_tournament()} - ${name}` : m.new_tournament())}
/>
