import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { parseConfigForm } from '#lib/server/form.ts';
import { createTournament, requireUser } from '#lib/server/tournaments.ts';

export const load: PageServerLoad = (event) => {
	requireUser(event);
};

export const actions: Actions = {
	default: async (event) => {
		const user = requireUser(event);
		const parsed = parseConfigForm(await event.request.formData());
		if (parsed.error) return fail(400, { error: parsed.error });
		const id = createTournament(user.id, parsed.config);
		redirect(303, `/tournaments/${id}/results`);
	}
};
