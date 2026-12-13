/** Minimal browser-facing surface of the DSH Cordis context used by this plugin. */
import type { ComponentType } from 'react';
/** Options accepted by the `settings.section` slot. */
export interface SettingsSectionOptions {
    readonly name: 'settings.section';
    readonly id: string;
    readonly order?: number;
    readonly label?: string | (() => string);
}
/** Slot registry surface provided by the client shell. */
export interface ClientSlots {
    inject(name: 'settings.section', callback: () => unknown): unknown;
    register(options: SettingsSectionOptions, component: ComponentType): unknown;
}
/** Subset of the Cordis Context this plugin relies on. */
export interface ClientContext {
    readonly slots: ClientSlots;
}
