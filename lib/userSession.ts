import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const USER_SESSION_COOKIE = "user_session";
export const USER_SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

const SESSION_SECRET_MIN_BYTES = 32;

interface UserSessionPayload {
	userId: string;
	issuedAt: number;
	expiresAt: number;
	nonce: string;
}

function getSessionSecret() {
	const secret = process.env.USER_SESSION_SECRET;

	if (!secret || Buffer.byteLength(secret) < SESSION_SECRET_MIN_BYTES) {
		throw new Error("USER_SESSION_SECRET must be set to at least 32 bytes.");
	}

	return secret;
}

export function createUserSessionToken(userId: string) {
	const now = Math.floor(Date.now() / 1000);
	const payload: UserSessionPayload = {
		userId,
		issuedAt: now,
		expiresAt: now + USER_SESSION_MAX_AGE_SECONDS,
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

export function verifyUserSessionToken(token: string | undefined) {
	if (!token) return null;

	const [encodedPayload, encodedSignature, ...extraParts] = token.split(".");
	if (!encodedPayload || !encodedSignature || extraParts.length > 0) {
		return null;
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
		return null;
	}

	let payload: unknown;
	try {
		payload = JSON.parse(
			Buffer.from(encodedPayload, "base64url").toString("utf8"),
		);
	} catch {
		return null;
	}

	if (
		typeof payload !== "object" ||
		payload === null ||
		!("userId" in payload) ||
		!("issuedAt" in payload) ||
		!("expiresAt" in payload) ||
		!("nonce" in payload) ||
		typeof payload.userId !== "string" ||
		!payload.userId ||
		typeof payload.issuedAt !== "number" ||
		typeof payload.expiresAt !== "number" ||
		typeof payload.nonce !== "string"
	) {
		return null;
	}

	const now = Math.floor(Date.now() / 1000);
	if (
		!Number.isSafeInteger(payload.issuedAt) ||
		!Number.isSafeInteger(payload.expiresAt) ||
		payload.issuedAt > now ||
		payload.expiresAt <= now ||
		payload.expiresAt > payload.issuedAt + USER_SESSION_MAX_AGE_SECONDS ||
		payload.nonce.length !== 32
	) {
		return null;
	}

	return payload.userId;
}

export const userSessionCookieOptions = {
	httpOnly: true,
	secure: process.env.NODE_ENV === "production",
	sameSite: "strict" as const,
	path: "/",
	maxAge: USER_SESSION_MAX_AGE_SECONDS,
};
