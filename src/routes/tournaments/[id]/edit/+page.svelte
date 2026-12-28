<script lang="ts">
	import TournamentForm from '#lib/components/TournamentForm.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<TournamentForm
	initial={data.config}
	locked={data.locked}
	error={form?.error}
	submitLabel={m.save()}
	heading={() => m.edit()}
/>
