//app/api/admin/login/route.ts

"use sever";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
	try {
		const { email, password } = await req.json();

		const correctEmail = process.env.ADMIN_EMAIL;
		const correctPassword = process.env.ADMIN_PASSWORD;

		if (email === correctEmail && password === correctPassword) {
			return NextResponse.json({ success: true });
		}

		return NextResponse.json(
			{ success: false, message: "Invalid email or password. Access denied." },
			{ status: 401 },
		);
	} catch (error) {
		console.log(error);

		return NextResponse.json(
			{ success: false, message: "Invalid request data." },
			{ status: 400 },
		);
	}
}
