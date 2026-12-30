// The settings thing's Settings part: whether the recap opens by itself, after how long away, and what the model is told.
import { Button, Stack, Text, TextArea } from "@earendil-works/elanor-react";
import {
	ErrorLine,
	InputRow,
	RowList,
	RowNote,
	SwitchRow,
	type ThingSettingsProps,
	useAction,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { DEFAULT_PROMPT, MAX_PROMPT, MAX_STALE_MINUTES, type SettingsKind } from "./contract.ts";
import { messages } from "./messages.ts";

export const SETTINGS_READ = ["options"] as const;

export function Settings({ held, readOnly }: ThingSettingsProps<typeof SettingsKind, typeof SETTINGS_READ>) {
	const { options } = held.data;
	const edit = readOnly ? undefined : held.can.edit;
	const action = useAction(held);
	const { t } = useMessages(messages);
	// What the person is typing; none: the field shows the stored time.
	const [draft, setDraft] = useState<string>();
	// The prompt being edited, saved when the field loses the focus.
	const [edited, setEdited] = useState<string>();
	const save = (next: typeof options) => {
		if (edit !== undefined) void action.overlap((ctx) => edit.setOptions(next, ctx));
	};
	const type = (text: string) => {
		if (edit === undefined) return;
		setDraft(text);
		const minutes = Number(text);
		if (Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_STALE_MINUTES)
			save({ ...options, staleMinutes: minutes });
	};
	const savePrompt = (text: string) => {
		setEdited(undefined);
		// The default's own words are kept as "the default", so a later, better one applies.
		const prompt = text.trim() === DEFAULT_PROMPT ? "" : text.trim();
		if (prompt !== options.prompt) save({ ...options, prompt });
	};
	return (
		<>
			<RowList data={{ "data-where-we-at-settings": "" }}>
				<SwitchRow
					checked={options.autoOpen}
					data={{ "data-where-we-at-auto": "" }}
					description={t("autoOpenNote")}
					label={t("autoOpen")}
					onChange={edit === undefined ? undefined : (autoOpen) => save({ ...options, autoOpen })}
				/>
				<InputRow
					data={{ "data-where-we-at-stale": "" }}
					description={t("staleNote")}
					label={t("stale")}
					onChange={type}
					value={draft ?? String(options.staleMinutes)}
				/>
			</RowList>
			<Stack gap="xSmall">
				<Text>{t("prompt")}</Text>
				<RowNote>{t("promptNote")}</RowNote>
				<TextArea
					aria-label={t("prompt")}
					data-where-we-at-prompt=""
					maxLength={MAX_PROMPT}
					onBlur={(event) => savePrompt(event.currentTarget.value)}
					onChange={(event) => setEdited(event.currentTarget.value)}
					readOnly={edit === undefined}
					rows={10}
					value={edited ?? (options.prompt || DEFAULT_PROMPT)}
				/>
				{edit === undefined || options.prompt === "" ? null : (
					<Button hierarchy="tertiary" onClick={() => savePrompt("")}>
						{t("reset")}
					</Button>
				)}
			</Stack>
			<ErrorLine text={action.error} />
		</>
	);
}
