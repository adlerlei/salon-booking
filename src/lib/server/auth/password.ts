const PBKDF2_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const HASH_BITS = 256;

const encoder = new TextEncoder();

const toHex = (bytes: Uint8Array) =>
	Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

const fromHex = (hex: string): Uint8Array | null => {
	if (!hex || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
	const out = new Uint8Array(hex.length / 2);
	for (let i = 0; i < out.length; i++) {
		out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
	}
	return out;
};

const constantTimeBytesEqual = (left: Uint8Array, right: Uint8Array) => {
	if (left.length !== right.length) return false;
	let diff = 0;
	for (let i = 0; i < left.length; i++) {
		diff |= left[i] ^ right[i];
	}
	return diff === 0;
};

export const constantTimeTextEqual = (left: string, right: string) => {
	const leftBytes = encoder.encode(left);
	const rightBytes = encoder.encode(right);
	return constantTimeBytesEqual(leftBytes, rightBytes);
};

const deriveKey = async (password: string, salt: Uint8Array, iterations: number) => {
	const keyMaterial = await crypto.subtle.importKey(
		'raw',
		encoder.encode(password),
		{ name: 'PBKDF2' },
		false,
		['deriveBits']
	);
	const derived = await crypto.subtle.deriveBits(
		{
			name: 'PBKDF2',
			salt: salt as BufferSource,
			iterations,
			hash: 'SHA-256'
		},
		keyMaterial,
		HASH_BITS
	);
	return new Uint8Array(derived);
};

export const hashPassword = async (password: string): Promise<string> => {
	const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
	const hash = await deriveKey(password, salt, PBKDF2_ITERATIONS);
	return `pbkdf2$${PBKDF2_ITERATIONS}$${toHex(salt)}$${toHex(hash)}`;
};

export const verifyPassword = async (password: string, storedHash: string): Promise<boolean> => {
	const parts = storedHash.split('$');
	if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;

	const iterations = parseInt(parts[1], 10);
	if (!Number.isFinite(iterations) || iterations < 10_000 || iterations > 1_000_000) {
		return false;
	}

	const salt = fromHex(parts[2]);
	const expectedHash = fromHex(parts[3]);
	if (!salt || !expectedHash) return false;

	const derived = await deriveKey(password, salt, iterations);
	return constantTimeBytesEqual(derived, expectedHash);
};
