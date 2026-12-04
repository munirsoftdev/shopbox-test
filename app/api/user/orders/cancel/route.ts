import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
	USER_SESSION_COOKIE,
	verifyUserSessionToken,
} from "@/lib/userSession";

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(req: Request) {
	try {
		const cookieStore = await cookies();
		const userId = verifyUserSessionToken(
			cookieStore.get(USER_SESSION_COOKIE)?.value,
		);
		if (!userId) {
			return NextResponse.json(
				{ success: false, message: "Please sign in to cancel an order." },
				{ status: 401 },
			);
		}

		let body: unknown;
		try {
			body = await req.json();
		} catch {
			return NextResponse.json(
				{ success: false, message: "Invalid request data." },
				{ status: 400 },
			);
		}

		if (!isRecord(body) || typeof body.orderId !== "string" || !body.orderId) {
			return NextResponse.json(
				{ success: false, message: "A valid order ID is required." },
				{ status: 400 },
			);
		}

		const order = await prisma.order.findFirst({
			where: { id: body.orderId, userId },
			select: { status: true },
		});
		if (!order) {
			return NextResponse.json(
				{ success: false, message: "Order not found." },
				{ status: 404 },
			);
		}
		if (order.status !== "pending") {
			return NextResponse.json(
				{ success: false, message: "Only pending orders can be cancelled." },
				{ status: 409 },
			);
		}

		const result = await prisma.order.updateMany({
			where: { id: body.orderId, userId, status: "pending" },
			data: { status: "cancelled", cancelledBy: "user" },
		});
		if (result.count !== 1) {
			return NextResponse.json(
				{ success: false, message: "Order status changed; refresh and try again." },
				{ status: 409 },
			);
		}

		return NextResponse.json({ success: true });
	} catch (error) {
		console.error("Customer order cancellation failed:", error);
		return NextResponse.json(
			{ success: false, message: "Could not cancel the order." },
			{ status: 500 },
		);
	}
}
