// The plugin's texts people read.
import { whereWeAtPlugin } from "./plugin.ts";

export const messages = whereWeAtPlugin.messages({
	en: {
		title: "Where we at",
		close: "Close",
		refresh: "Refresh",
		loading: "Catching you up…",
		empty: "Nothing to recap yet.",
		settings: "Where we at",
		autoOpen: "Open by itself",
		autoOpenNote: "Show the recap when you come back to a session that has gone stale.",
		stale: "Stale after (minutes)",
		staleNote: "Time without doing anything in the session.",
		prompt: "Recap prompt",
		promptNote: "What the model is told when it writes a recap.",
		reset: "Use the default",
		tickRead: "Read",
		tickEdit: "Change",
	},
	de: {
		title: "Wo stehen wir",
		close: "Schließen",
		refresh: "Aktualisieren",
		loading: "Wird zusammengefasst…",
		empty: "Noch nichts zusammenzufassen.",
		settings: "Wo stehen wir",
		autoOpen: "Von selbst öffnen",
		autoOpenNote: "Die Zusammenfassung zeigen, wenn du zu einer veralteten Sitzung zurückkommst.",
		stale: "Veraltet nach (Minuten)",
		staleNote: "Zeit, in der du in der Sitzung nichts getan hast.",
		prompt: "Anweisung für die Zusammenfassung",
		promptNote: "Was dem Modell beim Schreiben gesagt wird.",
		reset: "Standard verwenden",
		tickRead: "Lesen",
		tickEdit: "Ändern",
	},
});
