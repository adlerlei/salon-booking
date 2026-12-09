export type AuthProvider = 'line' | 'guest' | 'admin_password' | 'superadmin';

export type BookingSource = 'line' | 'guest';

export type AuthIdentity = {
	provider: AuthProvider;
	subject: string;
	name?: string | null;
	email?: string | null;
	phone?: string | null;
	shopId?: string | null;
};

export type CustomerAuthIdentity = AuthIdentity & {
	provider: BookingSource;
};
