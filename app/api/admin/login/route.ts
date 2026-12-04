//app/api/admin/login/route.ts

"use server";
import { NextResponse } from "next/server";
import {
	ADMIN_SESSION_COOKIE,
	adminSessionCookieOptions,
	createAdminSessionToken,
} from "@/lib/adminSession";

export async function POST(req: Request) {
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
		!body.password
	) {
		return NextResponse.json(
			{ success: false, message: "Please provide an email and password." },
			{ status: 400 },
		);
	}

	const correctEmail = process.env.ADMIN_EMAIL;
	const correctPassword = process.env.ADMIN_PASSWORD;

	if (!correctEmail || !correctPassword) {
		console.error("Admin login is not configured.");
		return NextResponse.json(
			{ success: false, message: "Admin login is not configured." },
			{ status: 500 },
		);
	}

	if (
		body.email.trim().toLowerCase() !== correctEmail.trim().toLowerCase() ||
		body.password !== correctPassword
	) {
		return NextResponse.json(
			{ success: false, message: "Invalid email or password. Access denied." },
			{ status: 401 },
		);
	}

	try {
		const response = NextResponse.json({ success: true });
		response.cookies.set(
			ADMIN_SESSION_COOKIE,
			createAdminSessionToken(),
			adminSessionCookieOptions,
		);
		return response;
	} catch (error) {
		console.error("Admin session creation failed:", error);
		return NextResponse.json(
			{
				success: false,
				message: "Admin session is not configured. Contact the site owner.",
			},
			{ status: 500 },
		);
	}
}
