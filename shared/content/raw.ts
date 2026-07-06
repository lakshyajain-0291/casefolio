/** A repository as stored in the `github.repositories` snapshot of portfolio.json (GitHub API shape). */
export interface RawGithubRepo {
  name?: string;
  full_name?: string;
  html_url?: string;
  description?: string | null;
  homepage?: string | null;
  stargazers_count?: number;
  forks_count?: number;
  language?: string | null;
  topics?: string[];
  commits?: number | null;
  updated_at?: string;
  created_at?: string;
  pushed_at?: string;
}
