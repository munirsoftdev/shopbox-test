"use server";

import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function GET() {
	try {
		// 1. Basic Security Check (Optional but highly recommended)
		// Checks if an admin cookie exists before running heavy database queries
		const cookieStore = await cookies();
		const adminSession = cookieStore.get("admin_session");

		if (!adminSession || adminSession.value !== "authenticated") {
			return NextResponse.json(
				{ success: false, message: "Unauthorized access denied." },
				{ status: 401 },
			);
		}

		// 2. Fetch Data from Database
		const orders = await prisma.order.findMany({
			orderBy: {
				createdAt: "desc",
			},
		});

		// 3. Return Data
		return NextResponse.json(orders);
	} catch (error) {
		// Log the error internally on your server dashboard
		console.error("Database error fetching orders:", error);

		// Return a clean error message to the frontend instead of crashing
		return NextResponse.json(
			{ success: false, message: "Failed to fetch orders from database." },
			{ status: 500 },
		);
	}
}
