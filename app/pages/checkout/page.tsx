"use client";
import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { useShop } from "../../context/shopContext";
import Link from "next/link";
import { FaArrowLeft } from "react-icons/fa";
import emailjs from "@emailjs/browser";
import { formatOrderId } from "@/lib/orderId";
import { formatExpectedDeliveryDate } from "@/lib/orderDelivery";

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
		transaction_id?: number | string;
	}) => void;
	onclose: () => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

interface PendingOrderConfirmation {
	tx_ref: string;
	transaction_id: number | string;
	customer: {
		fullName: string;
		email: string;
		phone: string;
		address: string;
		city: string;
	};
	items: Array<{ id: string; quantity: number }>;
	cart: Array<{ id: string; title: string; price: number; quantity: number }>;
}

const PENDING_ORDER_KEY = "shopbox_pending_order";
const PENDING_ORDER_EVENT = "shopbox:pending-order";
const STORAGE_UNAVAILABLE = "__shopbox_storage_unavailable__";

function getPendingOrderSnapshot() {
	if (typeof window === "undefined") return null;

	try {
		return window.localStorage.getItem(PENDING_ORDER_KEY);
	} catch (error) {
		console.error("Could not read pending order details:", error);
		return STORAGE_UNAVAILABLE;
	}
}

function subscribeToPendingOrder(callback: () => void) {
	window.addEventListener("storage", callback);
	window.addEventListener(PENDING_ORDER_EVENT, callback);
	return () => {
		window.removeEventListener("storage", callback);
		window.removeEventListener(PENDING_ORDER_EVENT, callback);
	};
}

function parsePendingOrder(value: string | null): PendingOrderConfirmation | null {
	if (!value) return null;

	try {
		const parsed: unknown = JSON.parse(value);
		if (
			!isRecord(parsed) ||
			typeof parsed.tx_ref !== "string" ||
			!(
				typeof parsed.transaction_id === "number" ||
				typeof parsed.transaction_id === "string"
			) ||
			!isRecord(parsed.customer) ||
			!Array.isArray(parsed.items) ||
			!Array.isArray(parsed.cart)
		) {
			return null;
		}

		const { fullName, email, phone, address, city } = parsed.customer;
		if (
			typeof fullName !== "string" ||
			typeof email !== "string" ||
			typeof phone !== "string" ||
			typeof address !== "string" ||
			typeof city !== "string"
		) {
			return null;
		}

		const items: PendingOrderConfirmation["items"] = [];
		for (const item of parsed.items) {
			if (
				!isRecord(item) ||
				typeof item.id !== "string" ||
				typeof item.quantity !== "number" ||
				!Number.isSafeInteger(item.quantity)
			) {
				return null;
			}
			items.push({ id: item.id, quantity: item.quantity });
		}

		const cart: PendingOrderConfirmation["cart"] = [];
		for (const item of parsed.cart) {
			if (
				!isRecord(item) ||
				typeof item.id !== "string" ||
				typeof item.title !== "string" ||
				typeof item.price !== "number" ||
				typeof item.quantity !== "number"
			) {
				return null;
			}
			cart.push({
				id: item.id,
				title: item.title,
				price: item.price,
				quantity: item.quantity,
			});
		}

		return {
			tx_ref: parsed.tx_ref,
			transaction_id: parsed.transaction_id,
			customer: { fullName, email, phone, address, city },
			items,
			cart,
		};
	} catch (error) {
		console.error("Could not read the pending order confirmation:", error);
		return null;
	}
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
	const [error, setError] = useState<string | null>(null);
	const [storageUnavailable, setStorageUnavailable] = useState(false);
	const [inMemoryPendingOrder, setInMemoryPendingOrder] =
		useState<PendingOrderConfirmation | null>(null);
	const pendingSnapshot = useSyncExternalStore(
		subscribeToPendingOrder,
		getPendingOrderSnapshot,
		() => null,
	);
	const cannotReadPendingOrder = pendingSnapshot === STORAGE_UNAVAILABLE;
	const savedPendingOrder = cannotReadPendingOrder
		? null
		: parsePendingOrder(pendingSnapshot);
	const pendingOrder = savedPendingOrder ?? inMemoryPendingOrder;
	const hasUnreadablePendingOrder =
		pendingSnapshot !== null &&
		!cannotReadPendingOrder &&
		!savedPendingOrder &&
		!inMemoryPendingOrder;

	const [form, setForm] = useState({
		fullName: "",
		email: "",
		phone: "",
		address: "",
		city: "",
	});

	const confirmOrder = async (confirmation: PendingOrderConfirmation) => {
		setLoading(true);
		setError(null);
		try {
			const orderResponse = await fetch("/api/orders", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(confirmation),
			});
			const result: unknown = await orderResponse.json();

			if (
				!orderResponse.ok ||
				!isRecord(result) ||
				result.success !== true ||
				typeof result.orderId !== "string" ||
				result.tx_ref !== confirmation.tx_ref ||
				typeof result.total !== "number" ||
				typeof result.customerEmail !== "string" ||
				typeof result.createdAt !== "string" ||
				Number.isNaN(Date.parse(result.createdAt))
			) {
				const message =
					isRecord(result) && typeof result.message === "string"
						? result.message
						: "Order confirmation could not be saved.";
				throw new Error(
					`Payment was reported successful, but order confirmation failed: ${message} Reference: ${confirmation.tx_ref}`,
				);
			}

			const accountCustomer = {
				...confirmation.customer,
				email: result.customerEmail,
			};

			try {
				localStorage.setItem(
					"lastOrder",
					JSON.stringify({
						orderId: result.orderId,
						ref: result.tx_ref,
						createdAt: result.createdAt,
						cart: confirmation.cart,
						total: result.total,
						customer: accountCustomer,
					}),
				);
			} catch (storageError) {
				setStorageUnavailable(true);
				console.error("Could not save the local order receipt:", storageError);
			}
			try {
				localStorage.removeItem(PENDING_ORDER_KEY);
				window.dispatchEvent(new Event(PENDING_ORDER_EVENT));
			} catch (storageError) {
				setStorageUnavailable(true);
				console.error("Could not clear pending order details:", storageError);
			}
			setInMemoryPendingOrder(null);
			clearCart();

			const emailjsConfig = {
				serviceId: process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID,
				templateId: process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID,
				publicKey: process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY,
			};
			if (
				!emailjsConfig.serviceId?.trim() ||
				!emailjsConfig.templateId?.trim() ||
				!emailjsConfig.publicKey?.trim()
			) {
				const missingEmailjsConfig = Object.entries(emailjsConfig)
					.filter(([, value]) => !value?.trim())
					.map(([key]) => key);
				console.error(
					"Order saved, but confirmation email was skipped because EmailJS configuration is missing:",
					missingEmailjsConfig,
				);
			} else {
				try {
					await emailjs.send(
						emailjsConfig.serviceId,
						emailjsConfig.templateId,
						{
							to_email: accountCustomer.email,
							to_name: accountCustomer.fullName,
							order_id: formatOrderId(result.orderId),
							total: result.total.toLocaleString("en-NG"),
							phone_number: confirmation.customer.phone,
							delivery_date: formatExpectedDeliveryDate(result.createdAt),
						},
						emailjsConfig.publicKey,
					);
				} catch (emailError) {
					const emailErrorDetails = isRecord(emailError)
						? {
								status: emailError.status,
								text: emailError.text,
							}
						: emailError instanceof Error
							? emailError.message
							: String(emailError);
					console.error(
						"Order saved, but confirmation email could not be sent:",
						emailErrorDetails,
					);
				}
			}

			router.push(
				`/pages/order-success?ref=${encodeURIComponent(confirmation.tx_ref)}`,
			);
		} catch (orderError) {
			console.error("Order confirmation failed:", orderError);
			setError(
				orderError instanceof Error
					? orderError.message
					: `Order confirmation failed. Reference: ${confirmation.tx_ref}`,
			);
		} finally {
			setLoading(false);
		}
	};

	const pay = () => {
		if (
			!form.email.trim() ||
			!form.fullName.trim() ||
			!form.address.trim() ||
			!form.phone.trim() ||
			!form.city.trim() ||
			cart.length === 0
		) {
			setError(
				cart.length === 0
					? "Your cart is empty."
					: "Please fill all delivery fields.",
			);
			return;
		}

		if (!process.env.NEXT_PUBLIC_FLW_PUBLIC_KEY) {
			setError("Flutterwave checkout is not configured.");
			return;
		}

		if (typeof window === "undefined" || !window.FlutterwaveCheckout) {
			setError("Payment gateway is loading. Please try again in a moment.");
			return;
		}

		setError(null);
		setLoading(true);

		const uniqueTxRef = `SB_${window.crypto.randomUUID()}`;
		let paymentCallbackReceived = false;

		window.FlutterwaveCheckout({
			public_key: process.env.NEXT_PUBLIC_FLW_PUBLIC_KEY,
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
			callback: (response) => {
				paymentCallbackReceived = true;
				if (
					(response.status !== "successful" && response.status !== "completed") ||
					response.transaction_id === undefined
				) {
					setLoading(false);
					setError(
						`Payment was not confirmed. Your cart has been kept. Reference: ${response.tx_ref}`,
					);
					return;
				}

				const confirmation: PendingOrderConfirmation = {
					tx_ref: response.tx_ref,
					transaction_id: response.transaction_id,
					customer: form,
					items: cart.map(({ id, quantity }) => ({ id, quantity })),
					cart: cart.map(({ id, title, price, quantity }) => ({
						id,
						title,
						price,
						quantity,
					})),
				};
				setInMemoryPendingOrder(confirmation);
				try {
					localStorage.setItem(
						PENDING_ORDER_KEY,
						JSON.stringify(confirmation),
					);
					window.dispatchEvent(new Event(PENDING_ORDER_EVENT));
				} catch (storageError) {
					setStorageUnavailable(true);
					console.error(
						"Could not save pending payment confirmation details:",
						storageError,
					);
				}
				void confirmOrder(confirmation);
			},
			onclose: () => {
				if (!paymentCallbackReceived) {
					setLoading(false);
				}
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
			<Script
				src="https://checkout.flutterwave.com/v3.js"
				strategy="afterInteractive"
			/>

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
						disabled={
							loading ||
							Boolean(pendingOrder) ||
							hasUnreadablePendingOrder ||
							((cannotReadPendingOrder || storageUnavailable) &&
								!pendingOrder)
						}
						className="w-full bg-pink-600 text-white py-3 rounded-lg mt-4 font-bold hover:bg-pink-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
					>
						{loading ?
							<>
								<div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
								<span>Processing...</span>
							</>
						:	`Pay with Flutterwave`}
					</button>
					{error && (
						<p role="alert" className="mt-3 text-sm text-red-600">
							{error}
						</p>
					)}
					{(cannotReadPendingOrder || storageUnavailable) && (
						<p role="alert" className="mt-3 text-sm text-amber-800">
							Browser storage is unavailable.{" "}
							{pendingOrder
								? "You can retry confirmation while this page remains open; do not refresh."
								: "Checkout is disabled because payment retry details cannot be saved safely."}
						</p>
					)}
					{hasUnreadablePendingOrder && (
						<p role="alert" className="mt-3 text-sm text-amber-800">
							Saved payment confirmation details cannot be read. Do not start
							another payment until you have checked whether the previous
							transaction succeeded.
						</p>
					)}
					{pendingOrder && (
						<div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
							<p>
								A payment needs order confirmation. Reference:{" "}
								<strong>{pendingOrder.tx_ref}</strong>. Retry confirmation
								without paying again.
							</p>
							<button
								onClick={() => void confirmOrder(pendingOrder)}
								disabled={loading}
								className="mt-2 rounded bg-amber-700 px-3 py-2 text-white disabled:bg-gray-400"
							>
								{loading ? "Confirming..." : "Retry order confirmation"}
							</button>
						</div>
					)}
				</div>
			</div>
		</div>
	);
}
