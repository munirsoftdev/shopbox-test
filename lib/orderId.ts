export function formatOrderId(orderId: string): string {
	return `ID-${orderId.slice(-6).toUpperCase()}`;
}
