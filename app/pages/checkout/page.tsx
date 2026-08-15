"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { useShop } from "../../context/shopContext";
import Link from "next/link";
import { FaArrowLeft } from "react-icons/fa";
import emailjs from "@emailjs/browser";

// Define the precise configuration structure for the Flutterwave overlay
interface FlutterwaveConfig {
	public_key: string;
	tx_ref: string;
	amount: number;
	currency: string;
	payment_options: string;
	customer: {
		email: string;
		name: string;
		phone_number: string;
	};
	customizations: {
		title: string;
		description: string;
		logo: string;
	};
	callback: (response: {
		tx_ref: string;
		status: string;
		transaction_id?: number;
	}) => void;
	onclose: () => void;
}

declare global {
	interface Window {
		FlutterwaveCheckout: (config: FlutterwaveConfig) => void;
	}
}

export default function CheckoutPage() {
	const { cart, cartTotal, clearCart } = useShop();
	const router = useRouter();
	const [loading, setLoading] = useState(false);

	const [form, setForm] = useState({
		fullName: "",
		email: "",
		phone: "",
		address: "",
		city: "",
	});

	const pay = () => {
		// 1. Validate FIRST before triggering loading state lock
		if (
			!form.email ||
			!form.fullName ||
			!form.address ||
			!form.phone ||
			!form.city
		) {
			return alert("Please fill all delivery fields");
		}

		if (typeof window === "undefined" || !window.FlutterwaveCheckout) {
			return alert("Payment gateway is loading. Please try again in a moment.");
		}

		setLoading(true);

		// 2. Generate unique reference safely inside your click event handler
		const uniqueTxRef = `TM_${Date.now()}`;

		// 3. Open Flutterwave using the native window handler instance
		window.FlutterwaveCheckout({
			public_key: process.env.NEXT_PUBLIC_FLW_PUBLIC_KEY || "",
			tx_ref: uniqueTxRef,
			amount: cartTotal + 2000,
			currency: "NGN",
			payment_options: "card,banktransfer,ussd,account",
			customer: {
				email: form.email,
				name: form.fullName,
				phone_number: form.phone,
			},
			customizations: {
				title: "shopbox-test",
				description: `Payment for ${cart.length} items`,
				logo: "favicon.ico",
			},
			callback: async (response) => {
				// Only proceed if transaction was successful
				if (
					response.status === "successful" ||
					response.status === "completed"
				) {
					const finalTotal = cartTotal + 2000;

					// Send email notification containing all parameters
					try {
						await emailjs.send(
							process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID!,
							process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID!,
							{
								to_email: form.email,
								order_id: response.tx_ref,
								total: finalTotal,
								phone_number: form.phone,
							},
							process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY!,
						);
					} catch (error) {
						console.error("Email notification failed to send:", error);
					}

					// Log successful order details locally
					localStorage.setItem(
						"lastOrder",
						JSON.stringify({
							ref: response.tx_ref,
							cart,
							total: finalTotal,
							customer: form,
						}),
					);

					clearCart();

					// 200ms delay lets Flutterwave safely unmount its iframe before page redirection
					setTimeout(() => {
						setLoading(false);
						router.push(`/pages/order-success?ref=${response.tx_ref}`);
					}, 200);
				} else {
					setLoading(false);
					alert("Payment validation failed. Please try again.");
				}
			},
			onclose: () => {
				setLoading(false);
				alert("Payment modal closed by user.");
			},
		});
	};

	return (
		<div className="container mx-auto px-4 py-8 max-w-3xl">
			<Link
				href="/pages/cart"
				className="inline-flex items-center gap-2 text-gray-600 hover:text-pink-600 mb-6 transition"
			>
				<FaArrowLeft size={16} />
				<span className="text-sm font-medium">Go back</span>
			</Link>

			{/* Inject optimized Flutterwave script asynchronously */}
			<Script src="https://flutterwave.com" strategy="afterInteractive" />

			<h2 className="text-2xl font-bold mb-6">Checkout</h2>
			<div className="grid md:grid-cols-2 gap-8">
				{/* Delivery Form */}
				<div className="bg-white p-6 rounded-lg shadow space-y-3">
					<h3 className="font-bold text-lg">Delivery Information</h3>
					<input
						name="fullName"
						value={form.fullName}
						placeholder="Full Name"
						onChange={(e) =>
							setForm({ ...form, [e.target.name]: e.target.value })
						}
						className="w-full border p-3 rounded"
						required
					/>
					<input
						type="email"
						name="email"
						value={form.email}
						placeholder="Email"
						onChange={(e) =>
							setForm({ ...form, [e.target.name]: e.target.value })
						}
						className="w-full border p-3 rounded"
						required
					/>
					<input
						type="tel"
						name="phone"
						value={form.phone}
						placeholder="Phone Number"
						onChange={(e) =>
							setForm({ ...form, [e.target.name]: e.target.value })
						}
						className="w-full border p-3 rounded"
						required
					/>
					<textarea
						name="address"
						value={form.address}
						placeholder="Address"
						onChange={(e) =>
							setForm({ ...form, [e.target.name]: e.target.value })
						}
						className="w-full border p-3 rounded"
						required
					/>
					<input
						type="text"
						name="city"
						value={form.city}
						placeholder="City"
						onChange={(e) =>
							setForm({ ...form, [e.target.name]: e.target.value })
						}
						className="w-full border p-3 rounded"
						required
					/>
				</div>

				{/* Summary */}
				<div className="bg-white p-6 rounded-lg shadow h-fit">
					<h3 className="font-bold text-lg mb-4">Order Summary</h3>
					{cart.map((item) => (
						<div key={item.id} className="flex justify-between text-sm mb-2">
							<span>
								{item.title} x{item.quantity}
							</span>
							<span>₦{(item.price * item.quantity).toLocaleString()}</span>
						</div>
					))}
					<div className="border-t pt-2 mt-2">
						<div className="flex justify-between">
							<span>Subtotal</span>
							<span>₦{cartTotal.toLocaleString()}</span>
						</div>
						<div className="flex justify-between">
							<span>Delivery</span>
							<span>₦2,000</span>
						</div>
						<div className="flex justify-between font-bold text-lg mt-2">
							<span>Total</span>
							<span>₦{(cartTotal + 2000).toLocaleString()}</span>
						</div>
					</div>

					{/* Clean flex wrapper spinner implementation */}
					<button
						onClick={pay}
						disabled={loading}
						className="w-full bg-pink-600 text-white py-3 rounded-lg mt-4 font-bold hover:bg-pink-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
					>
						{loading ?
							<>
								<div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
								<span>Processing...</span>
							</>
						:	`Pay with Flutterwave`}
					</button>
				</div>
			</div>
		</div>
	);
}
