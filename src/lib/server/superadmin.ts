import { json } from '@sveltejs/kit';
import { constantTimeTextEqual, verifyPassword } from '$lib/server/auth/password';
import { getPlatformAdminByUsername } from '$lib/server/db/sqlite';

export const getEnvSuperAdminCredentials = (env: Env | undefined) => {
	const username = (env?.SUPER_ADMIN_USERNAME || process.env.SUPER_ADMIN_USERNAME || '').trim();
	const password = env?.SUPER_ADMIN_PASSWORD || process.env.SUPER_ADMIN_PASSWORD || '';
	if (!username || !password) return null;
	return { username, password };
};

export const verifySuperAdminLogin = async (
	usernameRaw: string,
	password: string,
	env: Env | undefined
) => {
	const username = usernameRaw.trim().toLowerCase();
	if (!username || !password) return null;

	const dbAdmin = getPlatformAdminByUsername(username);
	if (dbAdmin) {
		if (!dbAdmin.isActive) return null;
		const ok = await verifyPassword(password, dbAdmin.passwordHash);
		if (!ok) return null;
		return {
			subject: dbAdmin.username,
			displayName: dbAdmin.displayName
		};
	}

	const envCreds = getEnvSuperAdminCredentials(env);
	if (
		envCreds &&
		constantTimeTextEqual(username, envCreds.username.toLowerCase()) &&
		constantTimeTextEqual(password, envCreds.password)
	) {
		return {
			subject: `env:${envCreds.username}`,
			displayName: envCreds.username
		};
	}

	return null;
};

export const requireSuperAdmin = (
	locals: App.Locals,
	env: Env | undefined
):
	| { actor: { username: string; displayName: string } }
	| { error: Response } => {
	if (locals.superAdminAuth?.provider !== 'superadmin') {
		return { error: json({ success: false, message: '請先登入平台超級管理員帳號' }, { status: 401 }) };
	}

	const subject = locals.superAdminAuth.subject;
	if (subject.startsWith('env:')) {
		const envCreds = getEnvSuperAdminCredentials(env);
		if (!envCreds || subject !== `env:${envCreds.username}`) {
			return { error: json({ success: false, message: '超級管理員憑證已變更' }, { status: 403 }) };
		}
		return {
			actor: {
				username: envCreds.username,
				displayName: locals.superAdminAuth.name || envCreds.username
			}
		};
	}

	const dbAdmin = getPlatformAdminByUsername(subject);
	if (!dbAdmin || !dbAdmin.isActive) {
		return { error: json({ success: false, message: '沒有超級管理員權限' }, { status: 403 }) };
	}

	return {
		actor: {
			username: dbAdmin.username,
			displayName: dbAdmin.displayName
		}
	};
};
