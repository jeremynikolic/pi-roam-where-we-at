// A real server and worker with a scripted model: the button shows where a session was left, and hides it; it opens by itself only once the settings say so.

import { equal } from "node:assert/strict";
import { cp, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	BACKGROUND_CONTEXT as context,
	idOf,
	sessionOf,
	ThingsList,
	until,
	uuidv7,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { makeWorkspace, OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, AgentKind, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	DESKTOP,
	ids,
	openPage,
	owner,
	TEST_MODEL_PROVIDER,
	testModelProvider,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { Recap, SettingsKind } from "../contract.ts";

// The plugin is built from a copy without node_modules, as a Pi loads it: Pi Roam's contract files resolved inside the
// plugin's own folder are refused by the build.
const ROOT = await mkdtemp(join(tmpdir(), "where-we-at-"));
await cp(fileURLToPath(new URL("../", import.meta.url)), ROOT, {
	recursive: true,
	filter: (path) => !/node_modules|\.git$/.test(path),
});

// Two other plugins' buttons beside Send, before ours in plugin order: on a narrow window Roam then moves the rest
// into its More menu, which closes at a pick.
const OTHERS = await mkdtemp(join(tmpdir(), "other-buttons-"));
await writeFile(
	join(OTHERS, "plugin.json"),
	JSON.stringify({ name: "aaa.buttons", version: "0.1.0", title: "Buttons", description: "Two buttons." }),
);
await writeFile(join(OTHERS, "package.json"), JSON.stringify({ name: "aaa-buttons", type: "module" }));
await writeFile(
	join(OTHERS, "web.tsx"),
	`import { defineFacet, plugin } from "@earendil-works/pi-roam/v1";
import { composerPart } from "@earendil-works/pi-roam/v1/web/transcript";
const buttons = plugin("aaa.buttons");
export default defineFacet((_host, self) => {
	for (const name of ["one", "two"])
		composerPart(self, { slot: "controls", part: buttons.id(name), component: () => <button type="button">{name}</button> });
});
`,
);

it("recaps on request only", async () => {
	const page = await openPage({ plugins: [ROOT, OTHERS, TEST_MODEL_PROVIDER], as: owner, viewport: DESKTOP }, context);
	const t = page.server;
	try {
		const me = page.as;
		const pi = await t.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
		const provider = await testModelProvider(
			t,
			{
				workspace: pi,
				by: me,
				script: [
					'- You greeted Pi\n- Nothing is waiting on you\n\n```mermaid\nflowchart LR\n  A[Hi] --> B[Done]\n```\n\n```html\n<b style="display:block">In HTML</b><script>parent.ran = 1</script>\n```',
				],
			},
			context,
		);
		const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
		const session = await t.host.root(async (ctx) => {
			const made = await makeWorkspace(
				await ctx.get(Things, {}),
				SessionWorkspace,
				{ workspace: pi, name: "Errands", input: { model }, by: { kind: "person", person: me.person } },
				ctx,
			);
			return sessionOf(made.workspace);
		}, context);
		const client = await t.client(me, context);
		await (async (ctx: typeof context) => {
			const things = await client.get(ThingsList, { workspace: session, kind: AgentKind.name, from: "" }, ctx);
			const [row] = (await until(things.list, (list) => list.rows.length > 0, within("the agent", ctx))).rows;
			const agent = await client.get(AgentKind.contract, { workspace: session, thing: idOf(AgentKind, row!)! }, ctx);
			const main = (await until(agent.main, (key) => key !== null, within("main", ctx)))!;
			const feed = await client.get(AgentConversation, { session, conversation: main }, ctx);
			await withTicks(feed, "send")!.submit({ parts: ["Hi!"], whenBusy: "steer", requestId: uuidv7() }, ctx);
			await until(
				feed.view!,
				(view) => JSON.stringify(view)?.includes("greeted Pi") ?? false,
				within("the answer", ctx),
			);
			const recaps = withTicks(await client.get(Recap, { session }, ctx), "send")!;
			const first = await recaps.recap({ conversation: main, known: null }, ctx);
			equal(first.text?.includes("greeted Pi"), true);
			const again = await recaps.recap({ conversation: main, known: first.upTo }, ctx);
			equal(again.text, null);
		})(context);
		await page.open(`/w/${pi}/${session}`);
		// The button stands right before Share.
		await page.browser.wait(
			"document.querySelector('[data-coding-here]')?.previousElementSibling?.querySelector('[data-where-we-at-toggle]')",
		);
		const thing = await t.host.root(async (ctx) => {
			const one = await ctx.get(OneThing, { kind: SettingsKind.name });
			return until(one.thing, (id) => id !== "", within("the settings", ctx));
		}, context);
		const stale = () =>
			page.browser.evaluate(
				`localStorage.setItem("jeremynikolic.where-we-at.seen.${session}", "${Date.now() - 7_200_000}")`,
			);
		// Off by default: a stale session opens nothing.
		await stale();
		await page.open(`/w/${pi}/${session}`);
		await page.browser.wait("document.querySelector('[data-where-we-at-toggle]')");
		equal(await page.browser.evaluate("document.querySelector('[data-where-we-at]') === null"), true);
		await page.open(`/w/${pi}/t/${thing}/settings`);
		await page.browser.click("[data-where-we-at-auto]");
		await page.browser.wait(
			"document.querySelector('[data-where-we-at-auto]').getAttribute('aria-checked') === 'true'",
		);
		await page.browser.wait("document.querySelector('[data-where-we-at-prompt]').value.length > 100");
		await stale();
		await page.open(`/w/${pi}/${session}`);
		await page.browser.wait("document.querySelector('[data-where-we-at] li')");
		await page.browser.click("[data-where-we-at-refresh]:not([disabled])");
		await page.browser.wait("document.querySelector('[data-where-we-at] li')");
		// Set in the chat's own typeface.
		const font = (selector: string) =>
			page.browser.evaluate(`getComputedStyle(document.querySelector('${selector}')).fontFamily`);
		equal(await font("[data-where-we-at] li"), await font("[data-transcript-markdown] li"));
		// The diagram is drawn, the HTML stands in its frame, and its script never ran.
		await page.browser.wait("document.querySelector('[data-where-we-at] svg g')");
		await page.browser.wait(
			"document.querySelector('[data-where-we-at] iframe')?.contentDocument?.querySelector('b')?.offsetHeight > 0",
		);
		equal(await page.browser.evaluate("window.ran === undefined"), true);
		await page.browser.click("[data-sheet-close]");
		await page.browser.wait("!document.querySelector('[data-where-we-at]')");
		// A narrow window: the button still shows and its pane stays open.
		await page.browser.size({ ...DESKTOP, width: 700 });
		await page.open(`/w/${pi}/${session}`);
		await page.browser.click("[data-composer-more]");
		await page.browser.click("[data-composer-more-popup] [data-where-we-at-toggle]");
		await page.browser.wait("document.querySelector('[data-where-we-at] li')");
		await new Promise((done) => setTimeout(done, 1_000));
		equal(await page.browser.evaluate("document.querySelector('[data-where-we-at]') !== null"), true);
		// The menu closed, and nothing of ours shows under the composer.
		equal(await page.browser.evaluate("document.querySelector('[data-composer-more-popup]') === null"), true);
		equal(await page.browser.evaluate("document.querySelector('[data-composer-below]')?.offsetHeight ?? 0"), 0);
		await page.browser.screenshot("/tmp/where-narrow.png");
	} finally {
		await page.close(context);
	}
});
