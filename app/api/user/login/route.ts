// app/api/user/login/route.ts
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
// 1. Import the correct function names from your utility file
import {
	isRateLimited,
	registerFailedAttempt,
	resetRateLimit,
} from "@/lib/simpleRateLimit";

export async function POST(req: Request) {
	// 2. Fetch client IP address
	const ip = req.headers.get("x-forwarded-for") ?? "127.0.0.1";

	// 3. Use isRateLimited (Returns true if they are blocked)
	if (isRateLimited(ip)) {
		return NextResponse.json(
			{ success: false, message: "Too many tries. Wait 30 minutes." },
			{ status: 429 },
		);
	}

	try {
		const { email, password } = await req.json();

		if (!email || !password) {
			return NextResponse.json(
				{
					success: false,
					message: "Please provide both an email and a password.",
				},
				{ status: 400 },
			);
		}

		const user = await prisma.user.findUnique({
			where: {
				email: email.toLowerCase().trim(),
			},
		});

		// 4. Register a failed attempt if the user email doesn't exist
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

		// 5. Register a failed attempt if the password is wrong
		if (password.trim() !== correctPassword) {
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

		// 6. Reset rate limit records on successful login
		resetRateLimit(ip);

		const ordersCount = await prisma.order.count({
			where: {
				userId: user.id,
			},
		});

		return NextResponse.json({
			success: true,
			ordersCount,
			user: {
				id: user.id,
				name: user.name,
				email: user.email,
			},
		});
	} catch (error) {
		console.error("User login error:", error);
		return NextResponse.json(
			{ success: false, message: "An unexpected server error occurred." },
			{ status: 500 },
		);
	}
}
