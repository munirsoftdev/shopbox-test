"use client";
import { useState } from "react";
import {
	FaEnvelope,
	FaLock,
	FaSignInAlt,
	FaEye,
	FaEyeSlash,
} from "react-icons/fa";
import { useRouter } from "next/navigation";

export default function AdminLogin() {
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [error, setError] = useState("");
	const router = useRouter();

	const handleLogin = async () => {
		setError(""); // Clear previous errors

		try {
			const res = await fetch("/api/admin/login", {
				method: "POST",
				headers: {
					"Content-Type": "application/json", // Added missing header
				},
				body: JSON.stringify({ email, password }),
			});

			const data = await res.json();

			if (res.ok && data.success) {
				router.push("/pages/admin");
			} else {
				// Use the specific error message sent by the server
				setError(data.message || "Login failed. Access denied.");
			}
		} catch (err) {
			console.log(err);
			setError("Something went wrong. Please try again.");
		}
	};

	return (
		<div className="min-h-screen flex items-center justify-center bg-zinc-900 text-white p-4">
			<div className="bg-zinc-800 p-6 rounded-2xl w-full max-w-md">
				<h1 className="text-2xl font-bold text-pink-500 mb-2 flex items-center gap-2">
					<FaSignInAlt /> Sign in
				</h1>
				<p className="text-gray-400 text-sm mb-4">
					Sign in to continue.
				</p>

				<div className="flex flex-col gap-3">
					<div className="flex items-center border border-zinc-700 rounded-lg px-3">
						<FaEnvelope className="text-pink-500" />
						<input
							type="email"
							placeholder="Your email"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							className="p-2 w-full outline-none bg-transparent"
						/>
					</div>

					<div className="flex items-center border border-zinc-700 rounded-lg px-3">
						<FaLock className="text-pink-500" />
						<input
							type={showPassword ? "text" : "password"}
							placeholder="Password"
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							className="p-2 w-full outline-none bg-transparent"
						/>
						<button
							type="button"
							onClick={() => setShowPassword((visible) => !visible)}
							aria-label={showPassword ? "Hide password" : "Show password"}
							aria-pressed={showPassword}
							className="ml-2 text-gray-400 hover:text-white"
						>
							{showPassword ? <FaEyeSlash /> : <FaEye />}
						</button>
					</div>

					<button
						onClick={handleLogin}
						className="bg-pink-600 text-white py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-pink-700 transition"
					>
						<FaSignInAlt /> Sign in
					</button>

					{error && (
						<p className="text-red-500 text-sm text-center mt-2">{error}</p>
					)}
				</div>
			</div>
		</div>
	);
}
