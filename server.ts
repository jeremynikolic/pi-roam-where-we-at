// The plugin's options on the server: the settings thing, and its values for the pages and workers.
import { allow, constant, defineFacet } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { DEFAULT_OPTIONS, Options, SettingsKind } from "./contract.ts";
import { SettingsStore, SLOT, serveStore } from "./store.ts";

export default defineFacet((host) => {
	serveStore(host);
	thingServer(host, SettingsKind, {
		implement: ({ self }) => {
			const store = self.get(SettingsStore, {});
			return {
				options: () =>
					self.derive(
						[self.liveQuery(store.rows.of, { slot: SLOT }, { first: 1 })],
						([{ rows }]) => rows[0] ?? DEFAULT_OPTIONS,
					),
				setOptions: (options, ctx) => store.put({ slot: SLOT, ...options }, ctx),
			};
		},
		deleted: async (_thing, ctx) => {
			await (await ctx.get(SettingsStore, {})).forget({ slot: SLOT }, ctx);
		},
	});
	host.serve(
		Options,
		(_params, _principal, _admitted, self) => {
			const store = self.get(SettingsStore, {});
			return {
				options: self.derive(
					[self.liveQuery(store.rows.of, { slot: SLOT }, { first: 1 })],
					([{ rows }]) => rows[0] ?? DEFAULT_OPTIONS,
				),
			};
		},
		// People's pages and the sessions' workers read them.
		{ admit: () => constant(allow({})) },
	);
});
