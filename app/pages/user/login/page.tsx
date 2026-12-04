"use client";
import { useState } from "react";
import {
	FaLock,
	FaEnvelope,
	FaSignInAlt,
	FaSpinner,
	FaEye,
	FaEyeSlash,
} from "react-icons/fa";
import { useRouter } from "next/navigation";

export default function UserLogin() {
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(false);
	const router = useRouter();

	const handleLogin = async () => {
		setError("");
		setLoading(true);

		try {
			const res = await fetch("/api/user/login", {
				method: "POST",
				headers: { "Content-Type": "application/json" }, // Added missing header
				body: JSON.stringify({ email, password }),
			});

			const data = await res.json();

			if (!res.ok || !data.success) {
				// Displays backend errors dynamically (e.g. invalid password or rate-limited blocks)
				setError(
					data.message ||
						"Wrong email or password. Please check and try again.",
				);
				setLoading(false);
				return;
			}

			router.push("/pages/user");
		} catch (err) {
			setError("Network error. Please try again later.");
			setLoading(false);
			console.error("User login failed:", err);
		}
	};

	return (
		<div className="min-h-screen flex items-center justify-center bg-pink-50 p-4">
			<div className="bg-white text-zinc-800 p-6 rounded-2xl shadow-lg w-full max-w-md">
				<h1 className="text-2xl font-bold text-pink-600 mb-2 flex items-center gap-2">
					<FaLock /> Login to See Your Orders
				</h1>
				<p className="text-gray-600 mb-4 text-sm">
					<b>Your email:</b> The email you used at checkout. <br />
					<b>Your password:</b> The last 6 numbers of your phone number.
				</p>

				<div className="flex flex-col gap-3">
					<div className="flex items-center border rounded-lg px-3 bg-zinc-50 border-zinc-200">
						<FaEnvelope className="text-pink-500" />
						<input
							type="email"
							placeholder="Your email"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							className="p-2 w-full outline-none bg-transparent"
						/>
					</div>
					<div className="flex items-center border rounded-lg px-3 bg-zinc-50 border-zinc-200">
						<FaLock className="text-pink-500" />
						<input
							type={showPassword ? "text" : "password"}
							placeholder="Last 6 digits of phone"
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							className="p-2 w-full outline-none bg-transparent"
						/>
						<button
							type="button"
							onClick={() => setShowPassword((visible) => !visible)}
							aria-label={showPassword ? "Hide password" : "Show password"}
							aria-pressed={showPassword}
							className="ml-2 text-zinc-500 hover:text-zinc-800"
						>
							{showPassword ? <FaEyeSlash /> : <FaEye />}
						</button>
					</div>

					<button
						onClick={handleLogin}
						disabled={loading}
						className="bg-pink-600 hover:bg-pink-700 disabled:bg-zinc-400 text-white py-2 rounded-lg flex items-center justify-center gap-2 transition font-medium"
					>
						{loading ?
							<FaSpinner className="animate-spin" />
						:	<FaSignInAlt />}{" "}
						Login
					</button>

					{error && (
						<p className="text-red-500 text-sm text-center font-medium mt-1">
							{error}
						</p>
					)}
				</div>
			</div>
		</div>
	);
}
