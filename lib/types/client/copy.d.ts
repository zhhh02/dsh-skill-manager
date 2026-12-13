/** Small bilingual dictionary for the settings section. */
export type Locale = 'zh' | 'en';
/** Pick Chinese for Chinese browser locales, English otherwise. */
export declare function detectLocale(): Locale;
/** BCP 47 tag used for number and date formatting. */
export declare function localeTag(locale: Locale): string;
export interface Copy {
    readonly nav: string;
    readonly title: string;
    readonly intro: string;
    readonly managedTitle: string;
    readonly loading: string;
    readonly emptyTitle: string;
    readonly emptyBody: string;
    readonly errorTitle: string;
    readonly retry: string;
    readonly managedCount: (count: number) => string;
    readonly warnings: string;
    readonly source: string;
    readonly installs: string;
    readonly installedAt: string;
    readonly openPage: string;
    readonly unknownInstalls: string;
    readonly searchTitle: string;
    readonly searchIntro: string;
    readonly searchPlaceholder: string;
    readonly searchButton: string;
    readonly searching: string;
    readonly searchEmptyTitle: string;
    readonly searchEmptyBody: string;
    readonly searchErrorTitle: string;
    readonly searchErrorBody: string;
    readonly searchTimeout: string;
    readonly searchInvalid: string;
    readonly searchResults: (count: number) => string;
    readonly searchDescriptionUnavailable: string;
    readonly searchWarnings: string;
}
export declare const copy: Record<Locale, Copy>;
