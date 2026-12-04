import { Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
	USER_SESSION_COOKIE,
	verifyUserSessionToken,
} from "@/lib/userSession";
import { FaShoppingBag } from "react-icons/fa";
import CancelButton from "./orders/CancelButton";
import LogoutButton from "./LogoutButton";
import { formatOrderId } from "@/lib/orderId";

interface OrderItemSnapshot {
	title: string;
	quantity: number;
	unitPrice: number;
	lineTotal: number;
}

function isJsonRecord(value: Prisma.JsonValue): value is Prisma.JsonObject {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseOrderItems(value: Prisma.JsonValue): OrderItemSnapshot[] | null {
	if (!Array.isArray(value)) return null;

	const items: OrderItemSnapshot[] = [];
	for (const item of value) {
		if (
			!isJsonRecord(item) ||
			typeof item.title !== "string" ||
			typeof item.quantity !== "number" ||
			typeof item.unitPrice !== "number" ||
			typeof item.lineTotal !== "number"
		) {
			return null;
		}
		items.push({
			title: item.title,
			quantity: item.quantity,
			unitPrice: item.unitPrice,
			lineTotal: item.lineTotal,
		});
	}

	return items;
}

export default async function UserPage() {
	const cookieStore = await cookies();
	const userId = verifyUserSessionToken(
		cookieStore.get(USER_SESSION_COOKIE)?.value,
	);
	if (!userId) redirect("/pages/user/login");

	const [user, orders] = await Promise.all([
		prisma.user.findUnique({
			where: { id: userId },
			select: { name: true, email: true },
		}),
		prisma.order.findMany({
			where: { userId },
			orderBy: { createdAt: "desc" },
		}),
	]);
	if (!user) redirect("/pages/user/login");

	return (
		<div className="min-h-screen bg-zinc-950 p-6 text-zinc-100">
			<div className="mx-auto max-w-3xl">
				<div className="mb-6 flex items-start justify-between gap-4">
					<div>
						<h1 className="flex items-center gap-2 text-2xl font-bold text-pink-600">
							<FaShoppingBag /> My Orders
						</h1>
						<p className="mt-1 text-sm text-zinc-400">
							{user.name} · {user.email}
						</p>
					</div>
					<LogoutButton />
				</div>

				{orders.length === 0 ? (
					<p className="text-zinc-400">You have no orders yet.</p>
				) : (
					<div className="space-y-4">
						{orders.map((order) => {
							const items = parseOrderItems(order.items);
							return (
								<div
									key={order.id}
									className="rounded-lg border border-zinc-800 bg-zinc-900 p-4"
								>
									<p className="mb-1">
										<b>Order:</b> {formatOrderId(order.id)}
									</p>
									<p className="mb-2">
										<b>Status:</b>{" "}
										<span
											className={
												order.status === "shipped"
													? "text-green-400"
													: order.status === "cancelled"
														? "text-red-400"
														: "text-yellow-400"
											}
										>
											{order.status}
										</span>
									</p>

									{items ? (
										<ul className="mb-3 space-y-1 border-y border-zinc-800 py-3 text-sm">
											{items.map((item, index) => (
												<li
													key={`${item.title}-${index}`}
													className="flex justify-between gap-4"
												>
													<span>
														{item.title} × {item.quantity}
													</span>
													<span>₦{item.lineTotal.toLocaleString()}</span>
												</li>
											))}
										</ul>
									) : (
										<p className="mb-3 text-sm text-amber-400">
											Item details are unavailable for this order.
										</p>
									)}

									<p className="font-bold">
										Total: ₦{order.total.toLocaleString()}
									</p>

									{order.status === "pending" && (
										<CancelButton orderId={order.id} />
									)}
									{order.status === "shipped" && (
										<p className="mt-2 text-xs italic text-green-500">
											This order has shipped and can no longer be cancelled.
										</p>
									)}
								</div>
							);
						})}
					</div>
				)}
			</div>
		</div>
	);
}
