"use client";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense, useSyncExternalStore } from "react";
import { FaCheckCircle } from "react-icons/fa";
import { formatOrderId } from "@/lib/orderId";
import { formatExpectedDeliveryDate } from "@/lib/orderDelivery";

interface ReceiptItem {
	id: string;
	title: string;
	price: number;
	quantity: number;
}

interface ReceiptCustomer {
	fullName: string;
	email: string;
	phone: string;
	address: string;
	city: string;
}

interface OrderReceipt {
	orderId: string;
	ref: string;
	createdAt: string;
	cart: ReceiptItem[];
	total: number;
	customer: ReceiptCustomer;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getReceiptSnapshot() {
	return typeof window === "undefined"
		? null
		: window.localStorage.getItem("lastOrder");
}

function subscribeToReceipt(callback: () => void) {
	window.addEventListener("storage", callback);
	return () => window.removeEventListener("storage", callback);
}

function parseReceipt(value: string | null): OrderReceipt | null {
	if (!value) return null;

	try {
		const parsed: unknown = JSON.parse(value);
		if (
			!isRecord(parsed) ||
			typeof parsed.orderId !== "string" ||
			typeof parsed.ref !== "string" ||
			typeof parsed.total !== "number" ||
			!isRecord(parsed.customer) ||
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

		const cart: ReceiptItem[] = [];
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

		const createdAt =
			typeof parsed.createdAt === "string" &&
			!Number.isNaN(Date.parse(parsed.createdAt))
				? parsed.createdAt
				: new Date().toISOString();

		return {
			orderId: parsed.orderId,
			ref: parsed.ref,
			createdAt,
			cart,
			total: parsed.total,
			customer: { fullName, email, phone, address, city },
		};
	} catch {
		return null;
	}
}

function OrderSuccessContent() {
	const searchParams = useSearchParams();
	const ref = searchParams.get("ref");
	const receiptSnapshot = useSyncExternalStore(
		subscribeToReceipt,
		getReceiptSnapshot,
		() => null,
	);
	const order = parseReceipt(receiptSnapshot);

	if (!order || order.ref !== ref) {
		return (
			<div className="container mx-auto px-4 py-16 text-center">
				<h2 className="text-2xl font-bold">Order confirmation</h2>
				<p className="mt-3 text-gray-600">
					Receipt details are unavailable in this browser. Sign in to view your
					saved orders.
				</p>
				<Link
					href="/pages/user/login"
					className="mt-6 inline-block rounded-lg bg-pink-900 px-6 py-3 text-white hover:bg-pink-700"
				>
					View My Orders
				</Link>
			</div>
		);
	}

	const formattedDate = formatExpectedDeliveryDate(order.createdAt);

	return (
		<div className="container mx-auto px-4 py-16">
			<div className="text-center mb-8">
				<FaCheckCircle className="text-green-500 text-6xl mx-auto mb-4" />
				<h2 className="text-3xl font-bold">Payment Successful!</h2>
				<p className="text-gray-600">
					Your order has been saved. Order {formatOrderId(order.orderId)}
				</p>
			</div>

			<div className="bg-white p-6 rounded-lg shadow max-w-2xl mx-auto">
				<div className="grid grid-cols-2 gap-2 mb-4">
					<p>
						<strong>Payment reference:</strong>
					</p>{" "}
					<p className="text-right">{ref}</p>
					<p>
						<strong>Delivery Date:</strong>
					</p>{" "}
					<p className="text-right text-green-600 font-semibold">
						{formattedDate}
					</p>
				</div>

				<h3 className="font-bold mt-4 mb-2 border-t pt-4">Items Ordered:</h3>
				{order.cart.map((item) => (
					<div key={item.id} className="flex justify-between py-1 text-sm">
						<span>
							{item.title} x {item.quantity}
						</span>
						<span>₦{(item.price * item.quantity).toLocaleString()}</span>
					</div>
				))}

				<div className="flex justify-between font-bold border-t mt-2 pt-2">
					<span>Total Paid:</span>
					<span>₦{order.total?.toLocaleString()}</span>
				</div>

				<div className="mt-4 border-t pt-4">
					<p>
						<strong>Shipping to:</strong>
					</p>
					<p>{order.customer?.fullName}</p>
					<p>
						{order.customer?.address}, {order.customer?.city}
					</p>
					<p>{order.customer?.phone}</p>
				</div>
				<div className="mt-4 border-t pt-4 text-sm">
					<p>
						<strong>Customer login email:</strong> {order.customer.email}
					</p>
					<p className="mt-1 text-gray-600">
						Use this email and the last six digits of your phone number to
						sign in and view your orders.
					</p>
				</div>
			</div>

			<div className="text-center mt-6">
				<Link
					href="/"
					className="bg-pink-900 text-white px-6 py-3 rounded-lg hover:bg-pink-600"
				>
					Continue Shopping
				</Link>
			</div>
		</div>
	);
}

// 2. Export the main page component wrapped in Suspense so Next.js ignores it during static pre-rendering
export default function OrderSuccessPage() {
	return (
		<Suspense
			fallback={<p className="text-center py-20">Loading order info...</p>}
		>
			<OrderSuccessContent />
		</Suspense>
	);
}
