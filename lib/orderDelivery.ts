const DELIVERY_ESTIMATE_DAYS = 7;

export function formatExpectedDeliveryDate(createdAt: string | Date): string {
	const arrivalDate = new Date(createdAt);
	arrivalDate.setDate(arrivalDate.getDate() + DELIVERY_ESTIMATE_DAYS);

	return arrivalDate.toLocaleDateString("en-NG", {
		weekday: "long",
		month: "long",
		day: "numeric",
		year: "numeric",
	});
}
