import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const ADMIN_SESSION_COOKIE = "admin_session";
export const ADMIN_SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

const SESSION_SECRET_MIN_BYTES = 32;

interface AdminSessionPayload {
	issuedAt: number;
	expiresAt: number;
	nonce: string;
}

function getSessionSecret() {
	const secret = process.env.ADMIN_SESSION_SECRET;

	if (!secret || Buffer.byteLength(secret) < SESSION_SECRET_MIN_BYTES) {
		throw new Error("ADMIN_SESSION_SECRET must be set to at least 32 bytes.");
	}

	return secret;
}

export function createAdminSessionToken() {
	const now = Math.floor(Date.now() / 1000);
	const payload: AdminSessionPayload = {
		issuedAt: now,
		expiresAt: now + ADMIN_SESSION_MAX_AGE_SECONDS,
		nonce: randomBytes(16).toString("hex"),
	};
	const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
		"base64url",
	);
	const signature = createHmac("sha256", getSessionSecret())
		.update(encodedPayload)
		.digest("base64url");

	return `${encodedPayload}.${signature}`;
}

export function verifyAdminSessionToken(token: string | undefined) {
	if (!token) return false;

	const [encodedPayload, encodedSignature, ...extraParts] = token.split(".");
	if (!encodedPayload || !encodedSignature || extraParts.length > 0) {
		return false;
	}

	const expectedSignature = createHmac("sha256", getSessionSecret())
		.update(encodedPayload)
		.digest();
	const providedSignature = Buffer.from(encodedSignature, "base64url");

	if (
		providedSignature.length !== expectedSignature.length ||
		providedSignature.toString("base64url") !== encodedSignature ||
		!timingSafeEqual(providedSignature, expectedSignature)
	) {
		return false;
	}

	let payload: unknown;
	try {
		payload = JSON.parse(
			Buffer.from(encodedPayload, "base64url").toString("utf8"),
		);
	} catch {
		return false;
	}

	if (
		typeof payload !== "object" ||
		payload === null ||
		!("issuedAt" in payload) ||
		!("expiresAt" in payload) ||
		!("nonce" in payload) ||
		typeof payload.issuedAt !== "number" ||
		typeof payload.expiresAt !== "number" ||
		typeof payload.nonce !== "string"
	) {
		return false;
	}

	const now = Math.floor(Date.now() / 1000);
	return (
		Number.isSafeInteger(payload.issuedAt) &&
		Number.isSafeInteger(payload.expiresAt) &&
		payload.issuedAt <= now &&
		payload.expiresAt > now &&
		payload.expiresAt <=
			payload.issuedAt + ADMIN_SESSION_MAX_AGE_SECONDS &&
		payload.nonce.length === 32
	);
}

export const adminSessionCookieOptions = {
	httpOnly: true,
	secure: process.env.NODE_ENV === "production",
	sameSite: "strict" as const,
	path: "/",
	maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
};
