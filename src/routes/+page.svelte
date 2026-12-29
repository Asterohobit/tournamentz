<script lang="ts">
	import { resolve } from '$app/paths';
	import DemoBackdrop from '#lib/components/DemoBackdrop.svelte';
	import { formatDateTime } from '#lib/labels.ts';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

{#if data.tournaments}
	<h1>{m.my_tournaments()}</h1>
	<div class="actions">
		<a class="button primary" href={resolve('/tournaments/new')}>{m.new_tournament()}</a>
	</div>
	{#each data.tournaments as { id, name, start } (id)}
		<article class="card">
			<h2>{name}</h2>
			<p class="muted">{formatDateTime(start)}</p>
			<div class="actions">
				<a class="button" href={resolve('/tournaments/[id]/edit', { id })}>{m.edit()}</a>
				<a class="button" href={resolve('/tournaments/[id]/results', { id })}>{m.results()}</a>
				<a class="button" href={resolve('/tournaments/[id]', { id })}>{m.live_view()}</a>
			</div>
		</article>
	{:else}
		<p>{m.no_tournaments()}</p>
	{/each}
{:else}
	<DemoBackdrop />
	<h1>Tournamentz</h1>
	<p>{m.tagline()}</p>
	<a class="button primary" href={resolve('/login')}>{m.login()}</a>
{/if}
