// "Where you left off": a floating pane opened by a parchment button (beside Share for the main thread, beside Send in
// a subagent's composer), and, where the options say so, by itself on a return to a stale session (main thread).
// The recap is asked for only while the pane is open.
import { IconButton, Tooltip } from "@earendil-works/elanor-react";
import { defineFacet, type SessionId, Translations } from "@earendil-works/pi-roam/v1";
import { CloseIcon, RefreshIcon, thingPage, useAction, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useMainConversation } from "@earendil-works/pi-roam/v1/web/sessions";
import { type ComposerButtonProps, composerPart } from "@earendil-works/pi-roam/v1/web/transcript";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { isReturn } from "./away.ts";
import { Options, Recap, SettingsKind } from "./contract.ts";
import { messages } from "./messages.ts";
import { usePane } from "./open-panes.ts";
import { whereWeAtPlugin } from "./plugin.ts";
import { RecapView } from "./recap-view.tsx";
import { SETTINGS_READ, Settings } from "./settings.tsx";

export default defineFacet((_host, self) => {
	composerPart(self, { slot: "controls", part: whereWeAtPlugin.id("toggle"), component: ButtonPart });
	// The pane's own place, which draws nothing in the composer: the row under it is never moved into a menu.
	composerPart(self, { slot: "below", part: whereWeAtPlugin.id("pane"), component: PanePart });
	thingPage(self, SettingsKind, {
		title: messages.message("settings"),
		icon: ParchmentIcon,
		views: [],
		settings: { component: Settings, read: SETTINGS_READ },
	});
	self.contribute(Translations, messages.translations);
});

/** The button, in every thread's composer: each shows its own thread's summary. */
function ButtonPart({ where }: ComposerButtonProps) {
	const { session, conversation } = where;
	return session === undefined ? null : <SummaryToggle conversation={conversation} key={session} session={session} />;
}

function PanePart({ where }: ComposerButtonProps) {
	const { session, conversation } = where;
	return session === undefined || conversation === undefined ? null : (
		<PaneHost conversation={conversation} key={`${session}.${conversation}`} session={session} />
	);
}

const READ = [] as const;
const RECORD_MS = 5_000;
const SEEN = "jeremynikolic.where-we-at.seen.";
const OPTIONS = ["options"] as const;
const KEPT = "jeremynikolic.where-we-at.kept.";

function SummaryToggle({
	session,
	conversation,
}: {
	readonly session: SessionId;
	readonly conversation: ComposerButtonProps["where"]["conversation"];
}) {
	const main = useMainConversation(session);
	const { t } = useMessages(messages);
	const isMain = main.kind === "ready" && main.main === conversation;
	const [open, setOpen] = usePane(`${session}.${conversation}`);
	const [anchor, setAnchor] = useState<HTMLElement | null>(null);
	const slot = useShareSlot(isMain ? anchor : null);
	if (main.kind !== "ready" || conversation === undefined) return null;
	const button = (
		<Tooltip.Root>
			<Tooltip.Trigger
				render={
					<IconButton
						aria-label={t("title")}
						aria-pressed={open}
						data-where-we-at-toggle=""
						hierarchy="tertiary"
						onClick={() => setOpen(!open)}
					/>
				}
			>
				<ParchmentIcon />
			</Tooltip.Trigger>
			<Tooltip.Portal>
				<Tooltip.Positioner>
					<Tooltip.Popup>{t("title")}</Tooltip.Popup>
				</Tooltip.Positioner>
			</Tooltip.Portal>
		</Tooltip.Root>
	);
	return (
		<>
			<span hidden ref={setAnchor} />
			{slot === null ? button : createPortal(button, slot)}
		</>
	);
}

/** The thread's pane while it is open, and its opening by itself on a return. */
function PaneHost({
	session,
	conversation,
}: {
	readonly session: SessionId;
	readonly conversation: NonNullable<ComposerButtonProps["where"]["conversation"]>;
}) {
	const main = useMainConversation(session);
	const isMain = main.kind === "ready" && main.main === conversation;
	const [open, setOpen] = usePane(`${session}.${conversation}`);
	const back = useCallback(() => setOpen(true), [setOpen]);
	useReturn(isMain ? session : undefined, back);
	return open ? <SummaryPane conversation={conversation} onClose={() => setOpen(false)} session={session} /> : null;
}

/**
 * A place right before the frame's Share chip, found from `anchor` in the composer; `null` while there is no chip (the
 * button then stays beside Send). Pi Roam has no extension point in that row, so it is found in the page.
 */
function useShareSlot(anchor: HTMLElement | null): HTMLElement | null {
	const [slot, setSlot] = useState<HTMLElement | null>(null);
	useEffect(() => {
		const frame = anchor?.closest("[data-coding-session]");
		if (frame === null || frame === undefined) return;
		const host = document.createElement("span");
		// The row lets presses through to the transcript but for its own children.
		host.style.pointerEvents = "auto";
		const place = () => {
			// Runs on every change in the frame, each delta of a streaming answer too: nothing to search while in place.
			if (host.isConnected && host.nextElementSibling?.hasAttribute("data-coding-here")) return;
			// The main conversation's dock comes first in the frame.
			const share = frame.querySelector("[data-coding-here]");
			if (share === null) {
				host.remove();
				setSlot(null);
				return;
			}
			if (share.previousSibling !== host) share.before(host);
			setSlot(host);
		};
		place();
		const observer = new MutationObserver(place);
		observer.observe(frame, { childList: true, subtree: true });
		return () => {
			observer.disconnect();
			host.remove();
			setSlot(null);
		};
	}, [anchor]);
	return slot;
}

/** A rolled parchment with a few lines of writing, sized as the other icons. */
function ParchmentIcon() {
	const size = "var(--semantic-dimension-size-icon)";
	return (
		<svg aria-hidden="true" fill="none" style={{ width: size, height: size }} viewBox="0 0 24 24">
			<g stroke="#8a6a3f" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">
				<path d="M7 3h11.5v14.5a3.5 3.5 0 0 1-3.5 3.5H6a3 3 0 0 0 1-2.2Z" fill="#f1e0b5" />
				<path d="M18.5 3a2.5 2.5 0 0 1 2.5 2.5V7h-2.5" fill="#dcc188" />
				<path d="M3 17h10v1.5A2.5 2.5 0 0 0 15.5 21H5.5A2.5 2.5 0 0 1 3 18.5Z" fill="#dcc188" />
				<path d="M10 7.5h5.5M10 10.5h5.5M10 13.5h3.5" />
			</g>
		</svg>
	);
}

/** Calls `back` when the options ask for it and the person does something in `session` again after it went stale. */
function useReturn(session: SessionId | undefined, back: () => void): void {
	const hold = useHeld(Options, {}, OPTIONS);
	const options = hold.kind === "ready" ? hold.held.data.options : undefined;
	const autoOpen = options?.autoOpen;
	const staleMinutes = options?.staleMinutes;
	useEffect(() => {
		// Until the options are here, a return can't be told: recording now would lose it.
		if (session === undefined || autoOpen === undefined || staleMinutes === undefined) return;
		const key = SEEN + session;
		// Recorded also while auto-open is off, so turning it on doesn't count old visits.
		// Pointer moves and scrolls come many times a second: storage is touched once per `RECORD_MS` at most.
		let recorded = 0;
		const here = () => {
			const now = Date.now();
			if (now - recorded < RECORD_MS || document.visibilityState !== "visible") return;
			recorded = now;
			const stored = localStorage.getItem(key);
			const returned = isReturn(stored === null ? null : Number(stored), now, staleMinutes * 60_000);
			localStorage.setItem(key, String(now));
			if (returned && autoOpen) back();
		};
		here();
		const events = ["pointerdown", "pointermove", "keydown", "wheel", "focus"] as const;
		for (const event of events) window.addEventListener(event, here, { capture: true, passive: true });
		document.addEventListener("visibilitychange", here);
		return () => {
			for (const event of events) window.removeEventListener(event, here, { capture: true });
			document.removeEventListener("visibilitychange", here);
		};
	}, [session, autoOpen, staleMinutes, back]);
}

type Kept = { readonly upTo: number; readonly text: string; readonly prompt: string };

function keptRecap(key: string): Kept | null {
	const stored = localStorage.getItem(key);
	return stored === null ? null : (JSON.parse(stored) as Kept);
}

/** The pane: over the page without blocking it, so the conversation stays usable underneath. */
function SummaryPane({
	session,
	conversation,
	onClose,
}: {
	readonly session: SessionId;
	readonly conversation: NonNullable<ComposerButtonProps["where"]["conversation"]>;
	readonly onClose: () => void;
}) {
	const hold = useHeld(Recap, { session }, READ);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const recaps = held?.can.send;
	const { overlap, pending } = useAction(recaps);
	const { t } = useMessages(messages);
	const settings = useHeld(Options, {}, OPTIONS);
	const prompt = settings.kind === "ready" ? settings.held.data.options?.prompt : undefined;
	const [text, setText] = useState<string | null>(null);
	const [failed, setFailed] = useState<string>();
	// How often Refresh was pressed: from then on a new recap is asked for, also when nothing was added.
	const [refreshed, setRefreshed] = useState(0);
	const refresh = () => {
		setText(null);
		setFailed(undefined);
		setRefreshed((times) => times + 1);
	};
	useEffect(() => {
		if (!recaps || prompt === undefined) return;
		const key = `${KEPT}${session}.${conversation}`;
		const stored = keptRecap(key);
		// A recap written under another prompt is asked anew.
		const kept = stored?.prompt === prompt ? stored : null;
		let current = true;
		void overlap((ctx) =>
			recaps.recap({ conversation, known: refreshed > 0 ? null : (kept?.upTo ?? null) }, ctx),
		).then((result) => {
			if (!current) return;
			if (result.kind === "failed") return setFailed(result.error);
			const { upTo, text } = result.value;
			const shown = text ?? kept?.text ?? "";
			if (text !== null) localStorage.setItem(key, JSON.stringify({ upTo, text, prompt }));
			setText(shown);
		});
		return () => {
			current = false;
		};
	}, [recaps, overlap, session, conversation, refreshed, prompt]);
	const problem = hold.kind === "failed" ? hold.error : failed;
	return createPortal(
		<aside
			aria-label={t("title")}
			data-where-we-at=""
			style={{
				position: "fixed",
				insetBlockStart: "50%",
				left: "50%",
				transform: "translate(-50%, -50%)",
				zIndex: 50,
				boxSizing: "border-box",
				width: "min(44rem, calc(100vw - 2rem))",
				maxHeight: "70vh",
				overflowY: "auto",
				padding: "0.75rem 1rem",
				background: "var(--semantic-color-background-surface)",
				color: "var(--semantic-color-text-primary)",
				border: "1px solid var(--semantic-color-border-edge)",
				borderRadius: "var(--semantic-dimension-radius-medium)",
				boxShadow: "var(--semantic-shadow-popup)",
				font: "var(--semantic-typography-ui-secondary)",
			}}
		>
			<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
				<strong>{t("title")}</strong>
				<div style={{ display: "flex" }}>
					<IconButton
						aria-label={t("refresh")}
						data-where-we-at-refresh=""
						disabled={!recaps || pending}
						hierarchy="tertiary"
						onClick={refresh}
					>
						<RefreshIcon />
					</IconButton>
					<IconButton aria-label={t("close")} data-where-we-at-close="" hierarchy="tertiary" onClick={onClose}>
						<CloseIcon />
					</IconButton>
				</div>
			</div>
			{problem !== undefined ? (
				<p role="alert">{problem}</p>
			) : text === null || text === "" ? (
				<p>{text === null ? t("loading") : t("empty")}</p>
			) : (
				<RecapView text={text} />
			)}
		</aside>,
		document.body,
	);
}
