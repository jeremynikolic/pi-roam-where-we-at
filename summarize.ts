// What the model is asked, and how its answer becomes lines.
import { MAX_LINE, MAX_LINES } from "./contract.ts";

export type Said = { readonly from: "Person" | "Agent"; readonly text: string };

/** The newest messages, oldest first, cut to the last `max` characters. */
export function transcriptOf(said: readonly Said[], max: number): string {
	return said
		.map((one) => `${one.from}: ${one.text}`)
		.join("\n\n")
		.slice(-max);
}

/** The answer's lines: a bullet starts "- ", any other line is prose. */
export function linesOf(answer: string): string[] {
	return answer
		.split("\n")
		.map((line) =>
			line
				.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "- ")
				.replace(/\*\*|`/g, "")
				.trim()
				.slice(0, MAX_LINE),
		)
		.filter((line) => line !== "" && !line.startsWith("#"))
		.slice(0, MAX_LINES);
}
