//app/user/orders/CancelButton.tsx

"use client";

import { useState } from "react";
import { FaTimesCircle, FaSpinner } from "react-icons/fa";
import { useRouter } from "next/navigation";

export default function CancelButton({ orderId }: { orderId: string }) {
	const [isPending, setIsPending] = useState(false);
	const router = useRouter();

	const handleCancel = async () => {
		if (!confirm("Are you sure you want to cancel this order?")) return;

		setIsPending(true);

		try {
			// Directs to the centralized update endpoint instead of the deleted cancel route
			const res = await fetch("/api/orders/update", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ id: orderId, status: "cancelled" }),
			});

			if (res.ok) {
				// Tells Next.js to refresh data on the server seamlessly without reloading the tab
				router.refresh();
			} else {
				alert("Could not cancel order. It might already be processed.");
			}
		} catch (err) {
			console.log(err);
			alert("Network error. Please try again.");
		} finally {
			setIsPending(false);
		}
	};

	return (
		<button
			onClick={handleCancel}
			disabled={isPending}
			className="mt-2 bg-red-600 hover:bg-red-700 disabled:bg-zinc-700 text-white px-3 py-1 rounded flex items-center gap-1 text-sm transition"
		>
			{isPending ?
				<>
					<FaSpinner className="animate-spin" /> Cancelling...
				</>
			:	<>
					<FaTimesCircle /> Cancel Order
				</>
			}
		</button>
	);
}
