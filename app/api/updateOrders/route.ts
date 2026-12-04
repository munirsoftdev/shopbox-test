import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
	ADMIN_SESSION_COOKIE,
	verifyAdminSessionToken,
} from "@/lib/adminSession";

export async function POST(req: Request) {
	try {
		// Secure the update route against non-admin changes
		const cookieStore = await cookies();
		const adminSession = cookieStore.get(ADMIN_SESSION_COOKIE);

		if (!verifyAdminSessionToken(adminSession?.value)) {
			return NextResponse.json(
				{ success: false, message: "Unauthorized" },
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

		if (
			typeof body !== "object" ||
			body === null ||
			!("id" in body) ||
			!("status" in body) ||
			typeof body.id !== "string" ||
			!body.id ||
			(body.status !== "shipped" && body.status !== "cancelled")
		) {
			return NextResponse.json(
				{ success: false, message: "Invalid payload" },
				{ status: 400 },
			);
		}

		const { id, status } = body;
		const result = await prisma.order.updateMany({
			where: { id, status: "pending" },
			data: {
				status,
				cancelledBy: status === "cancelled" ? "admin" : null,
			},
		});
		if (result.count !== 1) {
			const currentOrder = await prisma.order.findUnique({
				where: { id },
				select: { status: true },
			});
			if (!currentOrder) {
				return NextResponse.json(
					{ success: false, message: "Order not found" },
					{ status: 404 },
				);
			}
			return NextResponse.json(
				{ success: false, message: "Only pending orders can be changed." },
				{ status: 409 },
			);
		}

		return NextResponse.json({ success: true });
	} catch (error) {
		console.error("Order update error:", error);
		return NextResponse.json(
			{ success: false, message: "Server error" },
			{ status: 500 },
		);
	}
}
