// A recap as the pane shows it: Markdown (mermaid diagrams included, drawn by the page's own engines) and ```html
// blocks, each in a frame that runs no script and loads nothing.
import { imageLinks, Markdown } from "@earendil-works/elanor-markdown/react";
import { useCallback, useState } from "react";

const HTML_BLOCK = /^```html[^\n]*\n([\s\S]*?)^```[ \t]*$/m;

/** The text's parts in order: Markdown at the even places, HTML at the odd ones. */
export function partsOf(text: string): string[] {
	return text.split(new RegExp(HTML_BLOCK.source, "gm"));
}

export function RecapView({ text }: { readonly text: string }) {
	return partsOf(text).map((part, index) => {
		if (part.trim() === "") return null;
		// The recap is replaced whole, so a part's place is its identity.
		const key = `${index}:${part}`;
		// Images as links: a recap fetches nothing by itself.
		return index % 2 === 0 ? (
			<Markdown components={imageLinks} key={key} text={part} />
		) : (
			<HtmlBlock html={part} key={key} />
		);
	});
}

/** No script, no request of any kind: only inline styles and images written into the page. */
const POLICY = "default-src 'none'; style-src 'unsafe-inline'; img-src data:";

function HtmlBlock({ html }: { readonly html: string }) {
	const [height, setHeight] = useState(0);
	const [style, setStyle] = useState<string>();
	// Kept across renders, so the colors are read once.
	const read = useCallback((element: HTMLSpanElement | null) => {
		if (element === null) return;
		const { color, fontFamily, fontSize } = getComputedStyle(element);
		setStyle(`body{margin:0;color:${color};font-family:${fontFamily};font-size:${fontSize}}`);
	}, []);
	return (
		<>
			{/* The frame takes the pane's colors and font, read where it stands. */}
			<span hidden ref={read} />
			{style === undefined ? null : (
				<iframe
					onLoad={(event) => setHeight(event.currentTarget.contentDocument?.documentElement.scrollHeight ?? 0)}
					// Its own origin to be measured, never scripts.
					sandbox="allow-same-origin"
					srcDoc={`<meta http-equiv="Content-Security-Policy" content="${POLICY}"><style>${style.replaceAll("<", "")}</style>${html}`}
					style={{ display: "block", width: "100%", height, border: 0, marginBlockStart: "0.5rem" }}
					title="HTML"
				/>
			)}
		</>
	);
}
