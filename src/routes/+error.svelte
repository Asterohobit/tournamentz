<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
</script>

<h1>{page.status}</h1>
<p>{page.status === 404 ? m.not_found() : m.error_generic()}</p>
<a href={resolve('/')}>{m.home()}</a>
