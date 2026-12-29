<script lang="ts">
	import '../app.css';
	import { browser } from '$app/env';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import favicon from '#lib/assets/favicon.svg';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale, locales, overwriteGetLocale, setLocale } from '#lib/paraglide/runtime.js';
	import { THEMES } from '#lib/theme.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const themeLabels = { system: m.theme_system, light: m.theme_light, dark: m.theme_dark };
	const languageNames = { en: 'English', de: 'Deutsch' };

	// Messages ask Paraglide for the locale, so reading it from state re-renders them on a change
	// without a reload, which would discard unsaved input. The server keeps its locale per request.
	let locale = $state(getLocale());
	if (browser) overwriteGetLocale(() => locale);

	function changeLocale(next: typeof locale) {
		void setLocale(next, { reload: false });
		locale = next;
		document.documentElement.lang = next;
	}

	function setTheme(theme: string) {
		document.documentElement.dataset.theme = theme;
		document.cookie = `theme=${theme}; path=/; max-age=31536000; samesite=lax`;
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Tournamentz</title>
</svelte:head>

<header>
	<a class="brand" href={resolve('/')}>
		<img src={favicon} alt="" width="32" height="32" />Tournamentz
	</a>
	<div class="controls">
		<select
			aria-label={m.language()}
			value={locale}
			onchange={(e) => changeLocale(e.currentTarget.value as typeof locale)}
		>
			{#each locales as option (option)}<option value={option}>
					{languageNames[option]}
				</option>{/each}
		</select>
		<select
			aria-label={m.theme()}
			value={data.theme}
			onchange={(e) => setTheme(e.currentTarget.value)}
		>
			{#each THEMES as theme (theme)}<option value={theme}>{themeLabels[theme]()}</option>{/each}
		</select>
		{#if data.userName !== null}
			<form method="post" action="{resolve('/login')}?/logout" {@attach enhance()}>
				<button title={data.userName}>{m.logout()}</button>
			</form>
		{:else}
			<a class="button" href={resolve('/login')}>{m.login()}</a>
		{/if}
	</div>
</header>

<main>{@render children()}</main>

<style>
	header {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		padding: 0.75rem 1rem;
		background: var(--surface);
		border-bottom: 1px solid var(--border);
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-weight: 700;
		font-size: 1.15rem;
		color: var(--text);
		text-decoration: none;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.controls select {
		width: auto;
	}
	main {
		max-width: 64rem;
		margin: 0 auto;
		padding: 1.5rem 1rem;
	}
</style>
