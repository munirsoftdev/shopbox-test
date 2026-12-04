"use client";
import {
	createContext,
	useContext,
	useState,
	useSyncExternalStore,
	ReactNode,
} from "react";
import { Phone, phones } from "../data/phones";
import { FaShoppingCart } from "react-icons/fa";

type CartItem = Phone & { quantity: number };
const CART_STORAGE_KEY = "shopbox_cart";
const CART_CHANGE_EVENT = "shopbox:cart-change";

function getCartSnapshot() {
	return typeof window === "undefined"
		? null
		: window.localStorage.getItem(CART_STORAGE_KEY);
}

function subscribeToCart(callback: () => void) {
	window.addEventListener("storage", callback);
	window.addEventListener(CART_CHANGE_EVENT, callback);
	return () => {
		window.removeEventListener("storage", callback);
		window.removeEventListener(CART_CHANGE_EVENT, callback);
	};
}

function parseCartSnapshot(snapshot: string | null): CartItem[] {
	if (!snapshot) return [];

	try {
		const parsed: unknown = JSON.parse(snapshot);
		if (!Array.isArray(parsed)) {
			throw new Error("Stored cart is not an array.");
		}

		return parsed.flatMap((entry): CartItem[] => {
			if (
				typeof entry !== "object" ||
				entry === null ||
				!("id" in entry) ||
				!("quantity" in entry) ||
				typeof entry.id !== "string" ||
				typeof entry.quantity !== "number" ||
				!Number.isSafeInteger(entry.quantity) ||
				entry.quantity < 1
			) {
				return [];
			}
			const product = phones.find((candidate) => candidate.id === entry.id);
			if (!product || entry.quantity > product.countInStock) return [];
			return [{ ...product, quantity: entry.quantity }];
		});
	} catch (error) {
		console.error("Could not read the saved shopping cart:", error);
		return [];
	}
}

interface ShopContextType {
	cart: CartItem[];
	cartCount: number; // total items
	addToCart: (product: Phone) => void;
	removeFromCart: (id: string) => void;
	increaseQty: (id: string) => void;
	decreaseQty: (id: string) => void;
	cartTotal: number;
	search: string;
	setSearch: (s: string) => void;
	clearCart: () => void;
	toast: string | null;
	showToast: (message: string) => void;
}

const ShopContext = createContext<ShopContextType | undefined>(undefined);

export const ShopProvider = ({ children }: { children: ReactNode }) => {
	const cartSnapshot = useSyncExternalStore(
		subscribeToCart,
		getCartSnapshot,
		() => null,
	);
	const cart = parseCartSnapshot(cartSnapshot);
	const [search, setSearch] = useState("");
	const [toast, setToast] = useState<string | null>(null);

	const updateCart = (updater: (previous: CartItem[]) => CartItem[]) => {
		try {
			const nextCart = updater(parseCartSnapshot(getCartSnapshot()));
			window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(nextCart));
			window.dispatchEvent(new Event(CART_CHANGE_EVENT));
		} catch (error) {
			console.error("Could not save the shopping cart:", error);
			showToast("Could not save your cart. Please try again.");
		}
	};

	const showToast = (message: string) => {
		setToast(message);
		setTimeout(() => setToast(null), 3000);
	};

	const addToCart = (product: Phone) => {
		if (product.countInStock === 0) {
			showToast(`${product.title} is out of stock`);
			return;
		}

		updateCart((prev) => {
			const existing = prev.find((item) => item.id === product.id);
			if (existing) {
				if (existing.quantity >= product.countInStock) {
					showToast(`${product.title} has no more stock available`);
					return prev;
				}
				showToast(`${product.title} quantity updated`);
				return prev.map((item) =>
					item.id === product.id ?
						{ ...item, quantity: item.quantity + 1 }
					:	item,
				);
			} else {
				showToast(`${product.title} added to cart`);
				return [...prev, { ...product, quantity: 1 }];
			}
		});
	};

	const removeFromCart = (id: string) => {
		updateCart((prev) => prev.filter((item) => item.id !== id));
	};

	const increaseQty = (id: string) => {
		updateCart((prev) =>
			prev.map((item) => {
				if (item.id !== id) return item;
				if (item.quantity >= item.countInStock) {
					showToast(`${item.title} has no more stock available`);
					return item;
				}
				return { ...item, quantity: item.quantity + 1 };
			}),
		);
	};

	const decreaseQty = (id: string) => {
		updateCart(
			(prev) =>
				prev
					.map((item) =>
						item.id === id ? { ...item, quantity: item.quantity - 1 } : item,
					)
					.filter((item) => item.quantity > 0), // remove if 0
		);
	};

	const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
	const cartTotal = cart.reduce(
		(sum, item) => sum + item.price * item.quantity,
		0,
	);
	const clearCart = () => {
		updateCart(() => []);
	};

	return (
		<ShopContext.Provider
			value={{
				cart,
				cartCount,
				addToCart,
				removeFromCart,
				increaseQty,
				decreaseQty,
				cartTotal,
				search,
				setSearch,
				clearCart,
				toast,
				showToast,
			}}
		>
			{children}
			<Toast message={toast} />
		</ShopContext.Provider>
	);
};
const Toast = ({ message }: { message: string | null }) => {
	if (!message) return null;
	return (
		<div className="fixed bottom-5 right-5 bg-black text-white px-4 py-3 rounded-lg flex items-center gap-2 animate-slide-up z-50">
			<FaShoppingCart />
			<span>{message}</span>
		</div>
	);
};
export const useShop = () => {
	const context = useContext(ShopContext);
	if (!context) throw new Error("useShop must be used within ShopProvider");
	return context;
};
