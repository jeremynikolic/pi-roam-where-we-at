// Which threads' panes are open. Kept outside the button: on a narrow window the button sits in Roam's More menu, which
// closes at a pick and unmounts it.
import { useCallback, useSyncExternalStore } from "react";

const open = new Set<string>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

/** Whether `thread`'s pane is open, and how to change that. */
export function usePane(thread: string): readonly [boolean, (next: boolean) => void] {
	const isOpen = useSyncExternalStore(subscribe, () => open.has(thread));
	const set = useCallback(
		(next: boolean) => {
			if (next) open.add(thread);
			else open.delete(thread);
			for (const listener of listeners) listener();
		},
		[thread],
	);
	return [isOpen, set];
}
