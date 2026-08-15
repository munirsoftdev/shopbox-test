// app/user/orders/page.tsx

import { prisma } from "@/lib/prisma";
import { FaShoppingBag } from "react-icons/fa";
import CancelButton from "./orders/CancelButton"; // 🟢 Fixed path from ./orders/CancelButton to ./CancelButton

// In Next.js 15+, searchParams must be treated as a Promise
export default async function UserPage({
	searchParams,
}: {
	searchParams: Promise<{ email?: string }>;
}) {
	const resolvedParams = await searchParams;
	const email = resolvedParams.email;

	if (!email) {
		return (
			<div className="p-6 text-red-500">
				Please provide an email address to view orders.
			</div>
		);
	}

	// Fetch data directly from the DB on the server
	const orders = await prisma.order.findMany({
		where: { guestEmail: email },
		orderBy: { createdAt: "desc" },
	});

	return (
		<div className="p-6 max-w-3xl mx-auto text-zinc-100 bg-zinc-950 min-h-screen">
			<h1 className="text-2xl font-bold text-pink-600 flex items-center gap-2 mb-6">
				<FaShoppingBag /> My Orders
			</h1>

			{orders.length === 0 ?
				<p className="text-zinc-500">No orders found for this email.</p>
			:	<div className="space-y-4">
					{orders.map(
						(
							order, // 🟢 Removed ': Order' so TypeScript auto-detects it
						) => (
							<div
								key={order.id}
								className="border border-zinc-800 bg-zinc-900 p-4 rounded-lg"
							>
								<p className="mb-1">
									<b>Order #:</b> {String(order.id).slice(-6)}
								</p>
								<p className="mb-1">
									<b>Status:</b>{" "}
									<span
										className={`capitalize ${
											order.status === "shipped" ? "text-green-400"
											: order.status === "cancelled" ? "text-red-400"
											: "text-yellow-400"
										}`}
									>
										{order.status}
									</span>
								</p>
								<p className="mb-2">
									<b>Total:</b> ${order.total}
								</p>

								{order.status === "pending" && (
									<CancelButton orderId={order.id} />
								)}

								{order.status === "shipped" && (
									<p className="text-green-500 text-xs italic mt-2">
										This order is shipped. You cannot cancel.
									</p>
								)}
							</div>
						),
					)}
				</div>
			}
		</div>
	);
}
