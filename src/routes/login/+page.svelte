<script lang="ts">
	import { enhance } from '$app/forms';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
	let registering = $state(false);
	let submitted = $state(false);
</script>

<form
	class="card"
	method="post"
	action={registering ? '?/register' : '?/login'}
	{@attach enhance(() => {
		submitted = true;
		return ({ update }) => update({ reset: false });
	})}
>
	<h1>{registering ? m.register() : m.login()}</h1>
	{#if registering}
		<label>{m.name()}<input name="name" autocomplete="name" required maxlength="100" /></label>
	{/if}
	<label>
		{m.email()}
		<input type="email" name="email" autocomplete="email" required value={form?.email ?? ''} />
	</label>
	<label>
		{m.password()}
		<input
			type="password"
			name="password"
			autocomplete={registering ? 'new-password' : 'current-password'}
			minlength={registering ? 8 : undefined}
			maxlength="128"
			required
		/>
	</label>
	{#if form?.failed && submitted}
		<p class="error" role="alert">{registering ? m.register_failed() : m.login_failed()}</p>
	{/if}
	<button class="primary">{registering ? m.register() : m.login()}</button>
	<button
		type="button"
		onclick={() => {
			registering = !registering;
			submitted = false;
		}}
	>
		{registering ? m.to_login() : m.to_register()}
	</button>
</form>

<style>
	form {
		display: grid;
		gap: 0.75rem;
		max-width: 26rem;
		margin: 0 auto;
	}
</style>
