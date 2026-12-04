// app/api/user/login/route.ts
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
// 1. Import the correct function names from your utility file
import {
	isRateLimited,
	registerFailedAttempt,
	resetRateLimit,
} from "@/lib/simpleRateLimit";
import {
	USER_SESSION_COOKIE,
	createUserSessionToken,
	userSessionCookieOptions,
} from "@/lib/userSession";

export async function POST(req: Request) {
	const ip = req.headers.get("x-forwarded-for") ?? "127.0.0.1";

	if (isRateLimited(ip)) {
		return NextResponse.json(
			{ success: false, message: "Too many tries. Wait 30 minutes." },
			{ status: 429 },
		);
	}

	try {
		let body: unknown;
		try {
			body = await req.json();
		} catch {
			return NextResponse.json(
				{ success: false, message: "Invalid request data." },
				{ status: 400 },
			);
		}

		if (
			typeof body !== "object" ||
			body === null ||
			!("email" in body) ||
			!("password" in body) ||
			typeof body.email !== "string" ||
			typeof body.password !== "string" ||
			!body.email.trim() ||
			!body.password.trim()
		) {
			return NextResponse.json(
				{
					success: false,
					message: "Please provide both an email and a password.",
				},
				{ status: 400 },
			);
		}

		const email = body.email.trim().toLowerCase();
		const password = body.password.trim();
		const user = await prisma.user.findUnique({
			where: { email },
		});

		if (!user) {
			registerFailedAttempt(ip);
			return NextResponse.json(
				{
					success: false,
					message: "No account found with that email address.",
				},
				{ status: 401 },
			);
		}

		const cleanPhone = user.phone.replace(/[^0-9]/g, "");
		const correctPassword = cleanPhone.slice(-6);

		if (password !== correctPassword) {
			registerFailedAttempt(ip);
			return NextResponse.json(
				{
					success: false,
					message:
						"Invalid password. Use the last 6 digits of your phone number.",
				},
				{ status: 401 },
			);
		}

		resetRateLimit(ip);

		const response = NextResponse.json({
			success: true,
			user: {
				id: user.id,
				name: user.name,
				email: user.email,
			},
		});
		response.cookies.set(
			USER_SESSION_COOKIE,
			createUserSessionToken(user.id),
			userSessionCookieOptions,
		);

		return response;
	} catch (error) {
		console.error("User login error:", error);
		return NextResponse.json(
			{ success: false, message: "Could not complete login." },
			{ status: 500 },
		);
	}
}
