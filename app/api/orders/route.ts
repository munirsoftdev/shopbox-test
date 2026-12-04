import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { phones } from "@/app/data/phones";

const DELIVERY_FEE = 2000;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(req: Request) {
	try {
		let body: unknown;
		try {
			body = await req.json();
		} catch {
			return NextResponse.json(
				{ success: false, message: "Invalid request body." },
				{ status: 400 },
			);
		}

		if (!isRecord(body) || !isRecord(body.customer) || !Array.isArray(body.items)) {
			return NextResponse.json(
				{ success: false, message: "Invalid order details." },
				{ status: 400 },
			);
		}

		const { tx_ref: txRef, transaction_id: transactionIdValue } = body;
		const { fullName, email: emailValue, phone, address, city } = body.customer;
		if (
			typeof txRef !== "string" ||
			!/^[-A-Za-z0-9_]{8,100}$/.test(txRef) ||
			typeof fullName !== "string" ||
			!fullName.trim() ||
			fullName.trim().length > 120 ||
			typeof emailValue !== "string" ||
			!emailValue.trim() ||
			emailValue.trim().length > 254 ||
			typeof phone !== "string" ||
			typeof address !== "string" ||
			!address.trim() ||
			address.trim().length > 500 ||
			typeof city !== "string" ||
			!city.trim() ||
			city.trim().length > 120 ||
			body.items.length === 0 ||
			body.items.length > 50
		) {
			return NextResponse.json(
				{ success: false, message: "Please provide valid delivery details." },
				{ status: 400 },
			);
		}

		const email = emailValue.trim().toLowerCase();
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
			return NextResponse.json(
				{ success: false, message: "Please provide a valid email address." },
				{ status: 400 },
			);
		}

		const cleanPhone = phone.replace(/[^0-9]/g, "");
		if (cleanPhone.length < 6 || cleanPhone.length > 20) {
			return NextResponse.json(
				{ success: false, message: "Please provide a valid phone number." },
				{ status: 400 },
			);
		}

		const transactionId =
			typeof transactionIdValue === "number" &&
			Number.isSafeInteger(transactionIdValue) &&
			transactionIdValue > 0
				? String(transactionIdValue)
				: typeof transactionIdValue === "string" &&
						/^[0-9]+$/.test(transactionIdValue)
					? transactionIdValue
					: null;
		if (!transactionId) {
			return NextResponse.json(
				{ success: false, message: "Missing Flutterwave transaction ID." },
				{ status: 400 },
			);
		}

		const quantities = new Map<string, number>();
		for (const item of body.items) {
			if (
				!isRecord(item) ||
				typeof item.id !== "string" ||
				!Number.isSafeInteger(item.quantity) ||
				(item.quantity as number) < 1
			) {
				return NextResponse.json(
					{ success: false, message: "Invalid product in order." },
					{ status: 400 },
				);
			}

			quantities.set(
				item.id,
				(quantities.get(item.id) ?? 0) + (item.quantity as number),
			);
		}

		const orderItems = [];
		let subtotal = 0;
		for (const [productId, quantity] of quantities) {
			const product = phones.find((candidate) => candidate.id === productId);
			if (!product) {
				return NextResponse.json(
					{ success: false, message: "An item in your cart is no longer available." },
					{ status: 400 },
				);
			}
			if (quantity > product.countInStock) {
				return NextResponse.json(
					{
						success: false,
						message: `${product.title} has only ${product.countInStock} available.`,
					},
					{ status: 400 },
				);
			}

			const lineTotal = product.price * quantity;
			subtotal += lineTotal;
			orderItems.push({
				productId: product.id,
				title: product.title,
				image: product.image,
				unitPrice: product.price,
				quantity,
				lineTotal,
			});
		}

		const total = subtotal + DELIVERY_FEE;
		const secretKey = process.env.FLW_SECRET_KEY;
		if (!secretKey) {
			console.error("Flutterwave secret key is not configured.");
			return NextResponse.json(
				{ success: false, message: "Payment verification is not configured." },
				{ status: 500 },
			);
		}

		const verificationResponse = await fetch(
			`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`,
			{
				headers: { Authorization: `Bearer ${secretKey}` },
				cache: "no-store",
			},
		);
		if (!verificationResponse.ok) {
			console.error(
				"Flutterwave transaction verification failed:",
				verificationResponse.status,
			);
			return NextResponse.json(
				{ success: false, message: "Could not verify payment with Flutterwave." },
				{ status: 502 },
			);
		}

		const verification: unknown = await verificationResponse.json();
		const transaction =
			isRecord(verification) &&
			verification.status === "success" &&
			isRecord(verification.data)
				? verification.data
				: null;
		const paidAmount =
			transaction && typeof transaction.amount === "number"
				? transaction.amount
				: Number.NaN;
		const transactionEmail =
			transaction &&
			isRecord(transaction.customer) &&
			typeof transaction.customer.email === "string"
				? transaction.customer.email.trim().toLowerCase()
				: null;
		const verificationChecks = {
			responseStatus: isRecord(verification) ? verification.status : null,
			transactionStatus: transaction?.status ?? null,
			referenceMatches: transaction ? String(transaction.tx_ref) === txRef : false,
			transactionIdMatches: transaction
				? String(transaction.id) === transactionId
				: false,
			currency: transaction?.currency ?? null,
			expectedAmount: total,
			verifiedAmount: Number.isFinite(paidAmount) ? paidAmount : null,
			payerEmailMatchesCheckout:
				transactionEmail === null ? null : transactionEmail === email,
		};
		if (
			!transaction ||
			transaction.status !== "successful" ||
			!verificationChecks.referenceMatches ||
			!verificationChecks.transactionIdMatches ||
			transaction.currency !== "NGN" ||
			paidAmount !== total
		) {
			console.error("Flutterwave verification did not match checkout:", verificationChecks);
			return NextResponse.json(
				{ success: false, message: "Payment could not be verified." },
				{ status: 402 },
			);
		}

		const accountEmail = email;
		const existingOrder = await prisma.order.findUnique({
			where: { tx_ref: txRef },
			select: {
				id: true,
				guestEmail: true,
				total: true,
				phone: true,
				createdAt: true,
			},
		});
		if (existingOrder) {
			if (existingOrder.total !== total) {
				return NextResponse.json(
					{ success: false, message: "Transaction reference is already in use." },
					{ status: 409 },
				);
			}

			if (existingOrder.guestEmail !== accountEmail) {
				const existingPhone = existingOrder.phone.replace(/[^0-9]/g, "");
				if (
					existingOrder.guestEmail !== transactionEmail ||
					existingPhone !== cleanPhone
				) {
					return NextResponse.json(
						{
							success: false,
							message:
								"This order was saved with different customer details. Please contact support to update the login email.",
						},
						{ status: 409 },
					);
				}

				await prisma.user.upsert({
					where: { email: accountEmail },
					create: {
						email: accountEmail,
						name: fullName.trim(),
						phone: cleanPhone,
					},
					update: {
						name: fullName.trim(),
						phone: cleanPhone,
					},
					select: { id: true },
				});
				await prisma.order.update({
					where: { tx_ref: txRef },
					data: {
						guestEmail: accountEmail,
						user: { connect: { email: accountEmail } },
					},
				});
			}

			return NextResponse.json({
				success: true,
				orderId: existingOrder.id,
				tx_ref: txRef,
				total: existingOrder.total,
				customerEmail: accountEmail,
				createdAt: existingOrder.createdAt.toISOString(),
			});
		}

		const orderItemsJson: Prisma.InputJsonArray = orderItems;
		const result = await prisma.user.upsert({
			where: { email: accountEmail },
			create: {
				email: accountEmail,
				name: fullName.trim(),
				phone: cleanPhone,
				orders: {
					create: {
						tx_ref: txRef,
						guestEmail: accountEmail,
						fullName: fullName.trim(),
						phone: cleanPhone,
						address: address.trim(),
						city: city.trim(),
						country: "Nigeria",
						items: orderItemsJson,
						subtotal,
						deliveryFee: DELIVERY_FEE,
						total,
						status: "pending",
					},
				},
			},
			update: {
				name: fullName.trim(),
				phone: cleanPhone,
				orders: {
					create: {
						tx_ref: txRef,
						guestEmail: accountEmail,
						fullName: fullName.trim(),
						phone: cleanPhone,
						address: address.trim(),
						city: city.trim(),
						country: "Nigeria",
						items: orderItemsJson,
						subtotal,
						deliveryFee: DELIVERY_FEE,
						total,
						status: "pending",
					},
				},
			},
			select: {
				orders: {
					where: { tx_ref: txRef },
					select: { id: true, createdAt: true },
				},
			},
		});

		const order = result.orders[0];
		if (!order) {
			throw new Error("Order creation did not return the saved order.");
		}

		return NextResponse.json({
			success: true,
			orderId: order.id,
			tx_ref: txRef,
			total,
			customerEmail: accountEmail,
			createdAt: order.createdAt.toISOString(),
		});
	} catch (error) {
		console.error("Order creation error:", error);
		if (
			error instanceof Prisma.PrismaClientKnownRequestError &&
			error.code === "P2002"
		) {
			return NextResponse.json(
				{ success: false, message: "This transaction has already been processed." },
				{ status: 409 },
			);
		}
		return NextResponse.json(
			{ success: false, message: "Server error" },
			{ status: 500 },
		);
	}
}
