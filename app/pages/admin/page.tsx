"use client";
import { useEffect, useState } from "react";
import { FaBox, FaTimes, FaTruck, FaSpinner } from "react-icons/fa";

export default function AdminPage() {
	const [orders, setOrders] = useState<any[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		fetch("/api/admin/orders")
			.then((res) => res.json())
			.then((data) => {
				setOrders(Array.isArray(data) ? data : []); // Prevent crashes if data isn't an array
				setLoading(false);
			})
			.catch(() => setLoading(false));
	}, []);

	const updateStatus = async (id: string, status: string) => {
		try {
			const res = await fetch("/api/orders/update", {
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
				alert("Failed to update status.");
			}
		} catch (err) {
			alert("Network error. Could not update order.");
		}
	};

	return (
		<div className="min-h-screen bg-zinc-950 text-white p-6">
			<h1 className="text-2xl font-bold text-pink-500 flex items-center gap-2 mb-6">
				<FaBox /> Shopbox Admin Dashboard
			</h1>

			{loading ?
				<div className="flex items-center gap-2 text-zinc-400">
					<FaSpinner className="animate-spin text-pink-500" /> Loading orders...
				</div>
			: orders.length === 0 ?
				<p className="text-zinc-500">No orders found.</p>
			:	<div className="space-y-3">
					{orders.map((order) => (
						<div
							key={order.id}
							className="bg-zinc-900 p-4 rounded-lg border border-zinc-800"
						>
							<p className="mb-1">
								{/* Safe string conversion before slicing */}
								<b>Order:</b> #{String(order.id).slice(-6)} |<b> Email:</b>{" "}
								{order.guestEmail} |<b> Total:</b> ${order.total}
							</p>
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
