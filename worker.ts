// On the session's worker: makes a thread's recap when a page asks. A background task does it, as a task is what gets
// the session's models outside a run; it never counts as the conversation's work.
import { contribute, defineFacet, until } from "@earendil-works/pi-roam/v1";
import { conversationId, inputAuthor, saidParts } from "@earendil-works/pi-roam/v1/harness";
import { admitBySessionAccess, defineExtension, defineTask, type EntryRecord } from "@earendil-works/pi-roam/v1/worker";
import { HarnessPlugins, SessionHarness } from "@earendil-works/pi-roam/v1/worker/harness";
import { DEFAULT_PROMPT, Options, Recap } from "./contract.ts";
import { whereWeAtPlugin } from "./plugin.ts";
import { FORMATS, type Said, textOf, transcriptOf } from "./summarize.ts";

const ENTRIES = 80;
const PER_MESSAGE = 4_000;
const TRANSCRIPT = 30_000;

type Input = {
	readonly prompt: string;
};
type Result = { upTo: number; text: string };

const RecapTask = defineTask<Input, { phase: "ask" }, Result>({
	name: whereWeAtPlugin.id("recap"),
	version: 1,
	initial: () => ({ phase: "ask" }),
	phases: {
		ask: async (task, runtime, context) => {
			const finish = (result: Result) =>
				runtime.commit(() => ({ status: "terminal", outcome: { status: "completed", result } }), context);
			try {
				const page = await runtime.entries({ order: "descending" }, ENTRIES, undefined, context);
				const upTo = Number(page.items[0]?.id ?? 0);
				const transcript = transcriptOf(saidIn([...page.items].reverse()), TRANSCRIPT);
				if (transcript === "") return finish({ upTo, text: "" });
				const ref = (await runtime.agent(context)).model;
				const model = ref && runtime.models.getModel(ref.provider, ref.modelId);
				if (!model) throw new Error("this thread's model isn't available");
				const answer = await runtime.models.completeSimple(
					model,
					{
						systemPrompt: `${task.input.prompt}\n\n${FORMATS}`,
						messages: [{ role: "user", content: transcript, timestamp: Date.now() }],
					},
					{ signal: context.abortSignal, maxTokens: 8_000 },
				);
				if (answer.stopReason === "error" || answer.stopReason === "aborted")
					throw new Error(answer.errorMessage ?? answer.stopReason);
				const text = textOf(answer.content.map((part) => (part.type === "text" ? part.text : "")).join(""));
				return finish({ upTo, text });
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				return runtime.commit(
					() => ({ status: "terminal", outcome: { status: "failed", error: { message } } }),
					context,
				);
			}
		},
	},
	abort: (_task, runtime, context) =>
		runtime.commit(() => ({ status: "terminal", outcome: { status: "aborted" } }), context),
});

export default defineFacet((host) => {
	contribute(host, whereWeAtPlugin.id("agent"), (self) => {
		self.contribute(HarnessPlugins, [defineExtension({ name: whereWeAtPlugin.id("recap"), tasks: [RecapTask] })]);
	});
	host.serve(
		Recap,
		(_params, _principal, _admitted, self) => {
			const harness = self.registry(SessionHarness);
			const options = self.get(Options, {});
			return {
				recap: async ({ conversation, known }, ctx) => {
					const open = (await until(harness, (value) => value !== undefined, ctx))!;
					await open.ready(ctx);
					const set = await until(options.options!, (value) => value !== undefined, ctx);
					const prompt = set?.prompt.trim() || DEFAULT_PROMPT;
					const id = conversationId(conversation);
					const found = await open.durable.conversation(id, ctx);
					if (found === undefined) return { upTo: 0, text: "" };
					// Nothing added since the caller's recap: answered without a task.
					const newest = await found.entries({ order: "descending" }, 1, undefined, ctx);
					const upTo = Number(newest.items[0]?.id ?? 0);
					if (upTo === known) return { upTo, text: null };
					const task = await found.commit(
						(tx) =>
							tx.createTask(
								RecapTask,
								{ prompt },
								{
									ownership: { kind: "conversation" },
									conversationId: id,
									background: true,
									abandonOnRestart: true,
								},
							),
						ctx,
					);
					const { outcome } = (await open.durable.waitForTask(task, ctx)).state;
					if (outcome.status !== "completed")
						throw new Error(outcome.status === "failed" ? outcome.error.message : "the recap was stopped");
					return outcome.result;
				},
			};
		},
		{ admit: admitBySessionAccess(Recap) },
	);
});

/** The messages' text: what people and inputs said, and what the agent answered. */
function saidIn(entries: readonly EntryRecord[]): Said[] {
	const said: Said[] = [];
	for (const entry of entries) {
		for (const message of entry.model ?? []) {
			let text = "";
			if (message.role === "assistant") {
				text = message.content.map((part) => (part.type === "text" ? part.text : "")).join("");
			} else if (message.role === "user" && inputAuthor(entry) !== undefined) {
				const content = message.content;
				text =
					typeof content === "string"
						? content
						: (saidParts<{ readonly type: string; readonly text?: string }>(content, entry)[0]?.text ?? "");
			}
			if (text.trim() !== "")
				said.push({
					from: message.role === "assistant" ? "Agent" : "Person",
					text: text.trim().slice(0, PER_MESSAGE),
				});
		}
	}
	return said;
}
