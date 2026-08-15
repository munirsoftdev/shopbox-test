import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
	try {
		const body = await req.json();
		const { guestEmail, total, items } = body; // Explicitly destructure what you allow

		if (!guestEmail || !total) {
			return NextResponse.json(
				{ success: false, message: "Missing fields" },
				{ status: 400 },
			);
		}

		const order = await prisma.order.create({
			data: {
				guestEmail,
				total: parseFloat(total),
				items, // Assumes JSON or relation setup in Prisma
				status: "pending", // Forces status to safely start as pending
			},
		});

		return NextResponse.json({ success: true, orderId: order.id });
	} catch (error) {
		console.error("Order creation error:", error);
		return NextResponse.json(
			{ success: false, message: "Server error" },
			{ status: 500 },
		);
	}
}
