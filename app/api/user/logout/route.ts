import { NextResponse } from "next/server";
import {
	USER_SESSION_COOKIE,
	userSessionCookieOptions,
} from "@/lib/userSession";

export async function POST() {
	const response = NextResponse.json({ success: true });
	response.cookies.set(USER_SESSION_COOKIE, "", {
		...userSessionCookieOptions,
		maxAge: 0,
	});

	return response;
}
