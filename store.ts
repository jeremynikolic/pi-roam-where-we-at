// The options, kept for the settings thing: one in Pi, so one row.
import {
	bool,
	eq,
	type FacetHost,
	int,
	method,
	obj,
	type PiRoamPrincipal,
	queries,
	query,
	str,
} from "@earendil-works/pi-roam/v1";
import { whereWeAtPlugin } from "./plugin.ts";

/** The one row's key. */
export const SLOT = "pi";

export const SettingsStore = whereWeAtPlugin.local("settings-store", {
	version: 1,
	params: {},
	members: {
		rows: queries(obj({ autoOpen: bool(), staleMinutes: int(), prompt: str() }), { of: obj({ slot: str() }) }),
		put: method(obj({ slot: str(), autoOpen: bool(), staleMinutes: int(), prompt: str() })),
		forget: method(obj({ slot: str() })),
	},
});

const Settings = whereWeAtPlugin.table("settings", {
	version: 1,
	columns: { slot: str(), autoOpen: bool(), staleMinutes: int(), prompt: str() },
	key: ["slot"],
});

export function serveStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(SettingsStore, (_params, self) => {
		const rows = self.table(Settings);
		return {
			rows: self.queries(
				rows,
				{
					reads: ["autoOpen", "staleMinutes", "prompt"],
					map: ({ autoOpen, staleMinutes, prompt }) => ({ autoOpen, staleMinutes, prompt }),
				},
				{ of: ({ slot }: { slot: string }) => query(Settings).where((row) => eq(row.slot, slot)) },
			),
			put: (row, ctx) =>
				self.tx(async (tx) => {
					tx.put(rows, row);
					return null;
				}, ctx),
			forget: ({ slot }, ctx) =>
				self.tx(async (tx) => {
					tx.delete(rows, { slot });
					return null;
				}, ctx),
		};
	});
}
