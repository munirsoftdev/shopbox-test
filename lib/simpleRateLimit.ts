const attempts = new Map<string, { count: number; firstAttemptTime: number }>();

// 1. Check if the user is currently blocked
export function isRateLimited(ip: string): boolean {
	const now = Date.now();
	const data = attempts.get(ip);

	if (!data) return false;

	// Clear limit if 30 minutes have passed since the FIRST attempt
	if (now - data.firstAttemptTime > 30 * 60 * 1000) {
		attempts.delete(ip);
		return false;
	}

	// Block if they have hit 3 or more failed attempts
	return data.count >= 3;
}

// 2. Only call this function when the admin enters the WRONG password
export function registerFailedAttempt(ip: string) {
	const now = Date.now();
	const data = attempts.get(ip);

	if (!data) {
		// First failure: start the 30-minute timer
		attempts.set(ip, { count: 1, firstAttemptTime: now });
	} else {
		// Subsequent failures: increment count but keep the original start time
		attempts.set(ip, {
			count: data.count + 1,
			firstAttemptTime: data.firstAttemptTime,
		});
	}
}

// 3. Clear records when they successfully log in
export function resetRateLimit(ip: string) {
	attempts.delete(ip);
}
