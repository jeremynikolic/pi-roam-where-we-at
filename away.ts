// When a session counts as stale: the person last did something in it at least `staleMs` ago, in this browser.

/** Whether `now` is a return to a stale session; never the first time. */
export function isReturn(seen: number | null, now: number, staleMs: number): boolean {
	return seen !== null && now - seen >= staleMs;
}
