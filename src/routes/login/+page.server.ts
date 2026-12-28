import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import type { Actions, PageServerLoad } from './$types';
import { auth } from '#lib/server/auth.ts';

const text = (data: FormData, key: string) => {
	const value = data.get(key);
	return typeof value === 'string' ? value : '';
};

export const load: PageServerLoad = ({ locals }) => {
	if (locals.user) redirect(303, '/');
};

export const actions: Actions = {
	login: async ({ request }) => {
		const data = await request.formData();
		const email = text(data, 'email');
		try {
			await auth.api.signInEmail({
				body: { email, password: text(data, 'password') },
				headers: request.headers
			});
		} catch (error) {
			if (error instanceof APIError) return fail(400, { email, failed: true });
			throw error;
		}
		redirect(303, '/');
	},
	register: async ({ request }) => {
		const data = await request.formData();
		const email = text(data, 'email');
		const name = text(data, 'name').trim();
		if (!name) return fail(400, { email, failed: true });
		try {
			await auth.api.signUpEmail({
				body: { email, name, password: text(data, 'password') },
				headers: request.headers
			});
		} catch (error) {
			if (error instanceof APIError) return fail(400, { email, failed: true });
			throw error;
		}
		redirect(303, '/');
	},
	logout: async ({ request }) => {
		await auth.api.signOut({ headers: request.headers });
		redirect(303, '/');
	}
};
