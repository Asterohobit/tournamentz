import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { parseConfigForm } from '#lib/server/form.ts';
import { getOwnTournament, hasResults, replacePlan, saveConfig } from '#lib/server/tournaments.ts';

export const load: PageServerLoad = async (event) => {
	const { config, matches } = await getOwnTournament(event, event.params.id);
	return { config, locked: hasResults(matches) };
};

export const actions: Actions = {
	default: async (event) => {
		const { id, config, matches } = await getOwnTournament(event, event.params.id);
		const parsed = parseConfigForm(await event.request.formData());
		if (parsed.error) return fail(400, { error: parsed.error });
		const { name, teams } = parsed.config;
		if (hasResults(matches)) {
			if (teams.length !== config.teams.length) return fail(400, { error: 'invalid' as const });
			await saveConfig(id, { ...config, name, teams });
		} else replacePlan(id, parsed.config);
		redirect(303, `/tournaments/${id}/results`);
	}
};
