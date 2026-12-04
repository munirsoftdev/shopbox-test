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
			const res = await fetch("/api/user/orders/cancel", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ orderId }),
			});

			if (res.ok) {
				router.refresh();
			} else {
				const result: unknown = await res.json();
				const message =
					typeof result === "object" &&
					result !== null &&
					"message" in result &&
					typeof result.message === "string"
						? result.message
						: "Could not cancel this order.";
				alert(message);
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
