"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
	FaBox,
	FaTimes,
	FaTruck,
	FaSpinner,
	FaSignOutAlt,
} from "react-icons/fa";
import { formatOrderId } from "@/lib/orderId";

interface AdminOrder {
	id: string;
	tx_ref: string;
	guestEmail: string;
	fullName: string;
	phone: string;
	address: string;
	city: string;
	total: number;
	status: string;
	createdAt: string;
	items: AdminOrderItem[] | null;
}

interface AdminOrderItem {
	title: string;
	quantity: number;
	unitPrice: number;
	lineTotal: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseOrderItems(value: unknown): AdminOrderItem[] | null {
	if (!Array.isArray(value)) return null;

	const items: AdminOrderItem[] = [];
	for (const item of value) {
		if (!isRecord(item) || typeof item.title !== "string") return null;
		const unitPrice =
			typeof item.unitPrice === "number"
				? item.unitPrice
				: typeof item.price === "number"
					? item.price
					: null;
		if (
			unitPrice === null ||
			typeof item.quantity !== "number" ||
			typeof (item.lineTotal ?? unitPrice * item.quantity) !== "number"
		) {
			return null;
		}
		items.push({
			title: item.title,
			quantity: item.quantity,
			unitPrice,
			lineTotal:
				typeof item.lineTotal === "number"
					? item.lineTotal
					: unitPrice * item.quantity,
		});
	}
	return items;
}

function parseAdminOrders(value: unknown): AdminOrder[] {
	if (!Array.isArray(value)) {
		throw new Error("The orders response was not in the expected format.");
	}

	return value.map((order) => {
		if (
			!isRecord(order) ||
			typeof order.id !== "string" ||
			typeof order.tx_ref !== "string" ||
			typeof order.guestEmail !== "string" ||
			typeof order.fullName !== "string" ||
			typeof order.phone !== "string" ||
			typeof order.address !== "string" ||
			typeof order.city !== "string" ||
			typeof order.total !== "number" ||
			typeof order.status !== "string" ||
			typeof order.createdAt !== "string"
		) {
			throw new Error("An order record has an invalid format.");
		}
		return {
			id: order.id,
			tx_ref: order.tx_ref,
			guestEmail: order.guestEmail,
			fullName: order.fullName,
			phone: order.phone,
			address: order.address,
			city: order.city,
			total: order.total,
			status: order.status,
			createdAt: order.createdAt,
			items: parseOrderItems(order.items),
		};
	});
}

export default function AdminPage() {
	const [orders, setOrders] = useState<AdminOrder[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const router = useRouter();

	useEffect(() => {
		const loadOrders = async () => {
			try {
				const response = await fetch("/api/admin/orders", {
					cache: "no-store",
				});
				const data: unknown = await response.json();

				if (!response.ok) {
					const message =
						typeof data === "object" &&
						data !== null &&
						"message" in data &&
						typeof data.message === "string"
							? data.message
							: "Could not load orders.";
					throw new Error(
						response.status === 401
							? "Your session is missing or expired. Please sign in again."
							: message,
					);
				}

				setOrders(parseAdminOrders(data));
			} catch (error) {
				console.error("Failed to load admin orders:", error);
				setError(
					error instanceof Error ? error.message : "Could not load orders.",
				);
			} finally {
				setLoading(false);
			}
		};

		void loadOrders();
	}, []);

	const updateStatus = async (
		id: string,
		status: "shipped" | "cancelled",
	) => {
		try {
			const res = await fetch("/api/updateOrders", {
				method: "POST",
				headers: { "Content-Type": "application/json" }, // Added missing header
				body: JSON.stringify({ id, status }),
			});

			if (res.ok) {
				// Optimized: Update local state instead of crashing/reloading the page
				setOrders((prevOrders) =>
					prevOrders.map((order) =>
						order.id === id ? { ...order, status } : order,
					),
				);
			} else {
				const data: unknown = await res.json();
				const message =
					typeof data === "object" &&
					data !== null &&
					"message" in data &&
					typeof data.message === "string"
						? data.message
						: "Failed to update status.";
				setError(message);
			}
		} catch (error) {
			console.error("Failed to update order:", error);
			setError("Network error. Could not update order.");
		}
	};

	const logout = async () => {
		if (!window.confirm("Are you sure you want to sign out?")) return;

		try {
			const response = await fetch("/api/admin/logout", { method: "POST" });
			if (!response.ok) {
				throw new Error("Could not sign out. Please try again.");
			}
			router.replace("/pages/admin/login");
		} catch (error) {
			console.error("Admin logout failed:", error);
			setError(
				error instanceof Error ? error.message : "Could not sign out.",
			);
		}
	};

	return (
		<div className="min-h-screen bg-zinc-950 text-white p-6">
			<div className="flex items-center justify-between gap-4 mb-6">
				<h1 className="text-2xl font-bold text-pink-500 flex items-center gap-2">
					<FaBox /> Shopbox Dashboard
				</h1>
				<button
					onClick={logout}
					className="flex items-center gap-2 rounded bg-zinc-800 px-3 py-2 hover:bg-zinc-700"
				>
					<FaSignOutAlt /> Sign out
				</button>
			</div>

			{error && (
				<p role="alert" className="mb-4 rounded bg-red-950 p-3 text-red-300">
					{error}
				</p>
			)}

			{loading ?
				<div className="flex items-center gap-2 text-zinc-400">
					<FaSpinner className="animate-spin text-pink-500" /> Loading orders...
				</div>
			: error ?
				<p className="text-zinc-400">
					Please sign in again at{" "}
					<a
						href="/pages/admin/login"
						className="text-pink-400 underline hover:text-pink-300"
					>
						sign-in page
					</a>
					.
				</p>
			: orders.length === 0 ?
				<p className="text-zinc-500">No orders found.</p>
			:	<div className="space-y-3">
					{orders.map((order) => (
						<div
							key={order.id}
							className="bg-zinc-900 p-4 rounded-lg border border-zinc-800"
						>
							<p className="mb-1">
								<b>Order:</b> {formatOrderId(order.id)} |<b> Email:</b>{" "}
								{order.guestEmail} |<b> Total:</b> ₦
								{order.total.toLocaleString()}
							</p>
							<p className="mb-2 text-sm text-zinc-400">
								{order.fullName} · {order.phone} · {order.address},{" "}
								{order.city}
							</p>
							<p className="mb-2 text-xs text-zinc-500">
								Ref: {order.tx_ref} ·{" "}
								{new Date(order.createdAt).toLocaleString("en-NG")}
							</p>
							{order.items ? (
								<ul className="mb-2 space-y-1 text-sm text-zinc-300">
									{order.items.map((item, index) => (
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
								<p className="mb-2 text-sm text-amber-400">
									Item details are unavailable for this order.
								</p>
							)}
							<p className="text-sm">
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

							{order.status === "pending" && (
								<div className="flex gap-2 mt-3">
									<button
										onClick={() => updateStatus(order.id, "shipped")}
										className="bg-green-600 hover:bg-green-700 px-3 py-1 rounded text-sm flex items-center gap-1 transition"
									>
										<FaTruck /> Mark Shipped
									</button>
									<button
										onClick={() => updateStatus(order.id, "cancelled")}
										className="bg-red-600 hover:bg-red-700 px-3 py-1 rounded text-sm flex items-center gap-1 transition"
									>
										<FaTimes /> Cancel
									</button>
								</div>
							)}
							{order.status === "shipped" && (
								<p className="text-green-400 text-xs mt-2 italic">
									Shipped - User cannot cancel
								</p>
							)}
						</div>
					))}
				</div>
			}
		</div>
	);
}
