/// <reference types="vite/client" />

/** Generated from the content's portfolio.json by build/content-plugin.ts. */
declare module 'virtual:casefolio-profile' {
  export const PROFILE: {
    readonly name: string;
    readonly role: string;
    readonly institution: string;
    readonly graduationYear: number;
    readonly resumeUrl: string;
    /** meta.title, or "<name>: <role>" */
    readonly title: string;
    /** True while the content is still the demo persona from content/example/. */
    readonly isExample: boolean;
    /** The first education entry's degree, shortened ("B.Tech CSE"); '' if none. */
    readonly degree: string;
  };
}
