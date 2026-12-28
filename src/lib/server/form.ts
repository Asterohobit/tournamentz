import { parseConfig } from '#lib/tournament/config.ts';

export function parseConfigForm(data: FormData) {
	const raw = data.get('config');
	try {
		return parseConfig(typeof raw === 'string' ? JSON.parse(raw) : null);
	} catch {
		return { error: 'invalid' as const };
	}
}
