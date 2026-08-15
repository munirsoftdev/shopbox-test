import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function POST(req: Request) {
	try {
		// Secure the update route against non-admin changes
		const cookieStore = await cookies();
		const adminSession = cookieStore.get("admin_session");

		if (!adminSession || adminSession.value !== "authenticated") {
			return NextResponse.json(
				{ success: false, message: "Unauthorized" },
				{ status: 401 },
			);
		}

		const { id, status } = await req.json();

		if (!id || !["shipped", "cancelled"].includes(status)) {
			return NextResponse.json(
				{ success: false, message: "Invalid payload" },
				{ status: 400 },
			);
		}

		// Protect shipped orders from being tampered with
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
		if (currentOrder.status === "shipped") {
			return NextResponse.json(
				{ success: false, message: "Shipped orders cannot be changed" },
				{ status: 400 },
			);
		}

		await prisma.order.update({
			where: { id },
			data: { status },
		});

		return NextResponse.json({ success: true });
	} catch (error) {
		console.error("Order update error:", error);
		return NextResponse.json(
			{ success: false, message: "Server error" },
			{ status: 500 },
		);
	}
}
