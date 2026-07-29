/**
 * Centralized configuration for frontend environment variables
 * This provides defaults for all environment-dependent values
 */

import { DEFAULT_EDITION_ID, EDITIONS, findEdition, type Edition } from '../../editions';

/** Ids of every edition, in switcher order (see editions/index.ts). */
export const TEMPLATE_IDS = EDITIONS.map((e) => e.id);
export type TemplateId = string;

/** The edition id for a ?template= value (an id or an old numeric alias), or null. */
export const parseTemplateId = (value: string | null | undefined): TemplateId | null => findEdition(value)?.id ?? null;

// URL ?template= wins, then VITE_TEMPLATE_NUMBER, then the Systems Paper (owner's default, 2026-10-13).
const getEdition = (): Edition => {
  const fromUrl = typeof window !== 'undefined' ? findEdition(new URLSearchParams(window.location.search).get('template')) : undefined;
  return fromUrl ?? findEdition(import.meta.env.VITE_TEMPLATE_NUMBER) ?? findEdition(DEFAULT_EDITION_ID)!;
};

// Template Configuration
export const TEMPLATE_CONFIG = {
  EDITION: getEdition(),
};

// Default User Information
export const DEFAULT_USER = {
    NAME: import.meta.env.VITE_DEFAULT_NAME || '',
    TITLE: import.meta.env.VITE_DEFAULT_TITLE || '',
    EMAIL: import.meta.env.VITE_DEFAULT_EMAIL || '',
    BIO: import.meta.env.VITE_DEFAULT_BIO || '',
    LOCATION: import.meta.env.VITE_DEFAULT_LOCATION || '',
};

// Default Social Links
export const DEFAULT_SOCIAL = {
    GITHUB_URL: import.meta.env.VITE_DEFAULT_GITHUB_URL || '',
    GITHUB_USERNAME: import.meta.env.VITE_DEFAULT_GITHUB_USERNAME || '',
    LINKEDIN_URL: import.meta.env.VITE_DEFAULT_LINKEDIN_URL || '',
    LINKEDIN_USERNAME: import.meta.env.VITE_DEFAULT_LINKEDIN_USERNAME || '',
    TWITTER_URL: import.meta.env.VITE_DEFAULT_TWITTER_URL || '',
    WEBSITE_URL: import.meta.env.VITE_DEFAULT_WEBSITE_URL || ''
};

// Default Asset URLs
export const DEFAULT_ASSETS = {
    AVATAR: import.meta.env.VITE_DEFAULT_AVATAR || '',
    PROJECT_IMAGE: import.meta.env.VITE_DEFAULT_PROJECT_IMAGE || `${import.meta.env.BASE_URL}assets/default-project.png`,
    RESUME_URL: import.meta.env.VITE_DEFAULT_RESUME_URL || '',
};

// App Settings
export const APP_SETTINGS = {
    APP_NAME: import.meta.env.VITE_APP_NAME || 'casefolio',
    SITE_TITLE: import.meta.env.VITE_SITE_TITLE || 'Developer Portfolio',
    META_DESCRIPTION: import.meta.env.VITE_META_DESCRIPTION || 'Professional portfolio showcasing my projects and skills'
};

// Section ordering. The centred Repository City (old template 0) numbers nothing: every value is 0.
const CENTRED = TEMPLATE_CONFIG.EDITION.id === 'city-centred';
export const SECTION_NUMBERS = {
    HERO: CENTRED ? 0 : 1,
    PROJECTS: CENTRED ? 0 : 3,
    GITHUB_STATS: CENTRED ? 0 : 4,
    TECH_STACK: CENTRED ? 0 : 5,
    INSIGHTS: CENTRED ? 0 : 8,
    EXPERIENCE: CENTRED ? 0 : 2,
    EDUCATION: CENTRED ? 0 : 6,
    CONTACT: CENTRED ? 0 : 7
};

// Form Settings
export const FORM_SETTINGS = {
    // Prefer profile.contactForm in content/portfolio.json; these env vars are a fallback.
    GOOGLE_FORM_URL: import.meta.env.VITE_GOOGLE_FORM_URL || '',
    // Field IDs from the Google Form
    GOOGLE_FORM_NAME_FIELD: import.meta.env.VITE_GOOGLE_FORM_NAME_FIELD || '',
    GOOGLE_FORM_EMAIL_FIELD: import.meta.env.VITE_GOOGLE_FORM_EMAIL_FIELD || '',
    GOOGLE_FORM_MESSAGE_FIELD: import.meta.env.VITE_GOOGLE_FORM_MESSAGE_FIELD || ''
};
