"use server";

import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
	ADMIN_SESSION_COOKIE,
	verifyAdminSessionToken,
} from "@/lib/adminSession";

export async function GET() {
	try {
		// Verify the admin session before querying orders.
		const cookieStore = await cookies();
		const adminSession = cookieStore.get(ADMIN_SESSION_COOKIE);

		if (!verifyAdminSessionToken(adminSession?.value)) {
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
			select: {
				id: true,
				tx_ref: true,
				guestEmail: true,
				fullName: true,
				phone: true,
				address: true,
				city: true,
				items: true,
				subtotal: true,
				deliveryFee: true,
				total: true,
				status: true,
				createdAt: true,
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
