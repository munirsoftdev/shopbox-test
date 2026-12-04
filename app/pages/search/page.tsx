"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { FaShoppingCart } from "react-icons/fa";
import { phones } from "@/app/data/phones";
import { useShop } from "@/app/context/shopContext";

function SearchResultsContent() {
	const searchParams = useSearchParams();
	const query = searchParams.get("q") || "";
	const { addToCart } = useShop();
	const results = phones.filter((product) =>
		product.title.toLowerCase().includes(query.trim().toLowerCase()),
	);

	return (
		<div className="container mx-auto px-4 py-8">
			<h1 className="text-2xl font-bold mb-4">Search Results</h1>

			{query.trim() ?
				<p className="text-gray-600 mb-6">
					Showing results for:{" "}
					<span className="font-semibold text-pink-700">
						&quot;{query}&quot;
					</span>
				</p>
			:	<p className="text-gray-600 mb-6">Please enter a search term.</p>}

			{!query.trim() ? (
				<p className="rounded-lg border bg-white p-6 text-center text-gray-500">
					Enter a product name to search.
				</p>
			) : results.length === 0 ? (
				<p className="rounded-lg border bg-white p-6 text-center text-gray-500">
					No phones found matching &quot;{query}&quot;.
				</p>
			) : (
				<div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
					{results.map((product) => (
						<article
							key={product.id}
							className="flex flex-col justify-between rounded-lg bg-white p-3 shadow"
						>
							<div>
								<Link href={`/phones/${product.id}`}>
									<div className="relative mb-3 h-32 w-full sm:h-40">
										<Image
											src={product.image}
											alt={product.title}
											fill
											sizes="(max-width: 768px) 50vw, 25vw"
											className="object-contain"
										/>
									</div>
									<h2 className="line-clamp-2 font-semibold">{product.title}</h2>
								</Link>
								<p className="mt-1 font-bold text-pink-700">
									₦{product.price.toLocaleString()}
								</p>
							</div>
							<button
								onClick={() => addToCart(product)}
								disabled={product.countInStock === 0}
								className="mt-3 flex items-center justify-center gap-2 rounded bg-pink-700 py-2 text-sm text-white hover:bg-pink-600 disabled:cursor-not-allowed disabled:bg-gray-300"
							>
								<FaShoppingCart /> Add to Cart
							</button>
						</article>
					))}
				</div>
			)}
		</div>
	);
}

export default function SearchPage() {
	return (
		// Suspense is mandatory when using useSearchParams in App Router pages
		<Suspense
			fallback={
				<div className="text-center py-10">Loading search results...</div>
			}
		>
			<SearchResultsContent />
		</Suspense>
	);
}
