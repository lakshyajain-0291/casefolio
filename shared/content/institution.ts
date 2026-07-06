import { PROFILE } from './curated/profile';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const suffix = new RegExp(`,\\s*${escape(PROFILE.institution)}$`);

/** "Lead, Robotics Club, <institution>" -> "Lead, Robotics Club", when the institution is the owner's own. */
export const withoutInstitution = (org: string): string => org.replace(suffix, '');
