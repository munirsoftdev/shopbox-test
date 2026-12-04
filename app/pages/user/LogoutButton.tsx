"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LogoutButton() {
	const [error, setError] = useState<string | null>(null);
	const router = useRouter();

	const logout = async () => {
		if (!window.confirm("Are you sure you want to sign out?")) return;

		setError(null);
		try {
			const response = await fetch("/api/user/logout", { method: "POST" });
			if (!response.ok) {
				throw new Error("Could not sign out. Please try again.");
			}
			router.replace("/pages/user/login");
		} catch (error) {
			console.error("Customer logout failed:", error);
			setError(error instanceof Error ? error.message : "Could not sign out.");
		}
	};

	return (
		<div className="text-right">
			<button
				onClick={logout}
				className="rounded bg-zinc-800 px-3 py-2 text-sm text-white hover:bg-zinc-700"
			>
				Sign out
			</button>
			{error && (
				<p role="alert" className="mt-2 text-sm text-red-500">
					{error}
				</p>
			)}
		</div>
	);
}
