import { usePortfolioContent } from '../content/ContentProvider';
import { buildGitHubDataset, type GitHubDataset } from './githubDataset';

const EMPTY = buildGitHubDataset(null);

/** The GitHub dataset from the content already loaded by ContentProvider. */
export function useGitHubDataset(): { dataset: GitHubDataset; isLoading: boolean } {
  const state = usePortfolioContent();
  return {
    dataset: state.status === 'ready' ? state.content.code.dataset : EMPTY,
    isLoading: state.status === 'loading',
  };
}
