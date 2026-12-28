import type { LayoutServerLoad } from './$types';
import { parseTheme } from '#lib/theme.ts';

export const load: LayoutServerLoad = ({ locals, cookies }) => ({
	userName: locals.user?.name ?? null,
	theme: parseTheme(cookies.get('theme'))
});
