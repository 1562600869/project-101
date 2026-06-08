import { useState, useCallback, useRef } from 'react';
import styles from './RedditMemeFetcher.module.css';

// ─── Types ─────────────────────────────────────────────────────────────────────

interface RedditPost {
  id: string;
  title: string;
  author: string;
  thumbnail: string;
  url: string;
  permalink: string;
  score: number;
  num_comments: number;
}

interface RedditListingResponse {
  data: {
    children: Array<{
      data: {
        id: string;
        title: string;
        author: string;
        thumbnail: string;
        url: string;
        permalink: string;
        score: number;
        num_comments: number;
      };
    }>;
  };
}

type FetchState = 'idle' | 'loading' | 'success' | 'error_not_found' | 'error_rate_limit' | 'error_network' | 'empty';

// ─── Constants ─────────────────────────────────────────────────────────────────

const REDDIT_BASE_URL = 'https://www.reddit.com';
const DEFAULT_SUBREDDIT = 'funny';

// ─── Component ─────────────────────────────────────────────────────────────────

export function RedditMemeFetcher() {
  const [subreddit, setSubreddit] = useState<string>(DEFAULT_SUBREDDIT);
  const [inputValue, setInputValue] = useState<string>(DEFAULT_SUBREDDIT);
  const [posts, setPosts] = useState<RedditPost[]>([]);
  const [fetchState, setFetchState] = useState<FetchState>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchPosts = useCallback(async (sub: string) => {
    // Cancel any in-flight request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const trimmed = sub.trim();
    if (!trimmed) {
      setFetchState('idle');
      setPosts([]);
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setFetchState('loading');
    setErrorMessage('');
    setPosts([]);
    setSubreddit(trimmed);

    try {
      const url = `${REDDIT_BASE_URL}/r/${encodeURIComponent(trimmed)}/hot.json?limit=25`;
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'Accept': 'application/json',
        },
      });

      // Handle 404 - subreddit not found
      if (response.status === 404) {
        setFetchState('error_not_found');
        setErrorMessage(`Subreddit "r/${trimmed}" does not exist.`);
        return;
      }

      // Handle 429 - rate limiting
      if (response.status === 429) {
        setFetchState('error_rate_limit');
        setErrorMessage('Reddit API rate limit reached. Please wait a moment and try again.');
        return;
      }

      // Handle other HTTP errors
      if (!response.ok) {
        setFetchState('error_network');
        setErrorMessage(`HTTP error ${response.status}: ${response.statusText}`);
        return;
      }

      const data: RedditListingResponse = await response.json();
      const children = data?.data?.children ?? [];

      if (children.length === 0) {
        setFetchState('empty');
        return;
      }

      const mappedPosts: RedditPost[] = children.map((child) => ({
        id: child.data.id,
        title: child.data.title,
        author: child.data.author,
        thumbnail: child.data.thumbnail,
        url: child.data.url,
        permalink: `${REDDIT_BASE_URL}${child.data.permalink}`,
        score: child.data.score,
        num_comments: child.data.num_comments,
      }));

      setPosts(mappedPosts);
      setFetchState('success');
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        // Request was cancelled, ignore
        return;
      }
      setFetchState('error_network');
      setErrorMessage(
        err instanceof Error ? err.message : 'An unexpected error occurred while fetching data.'
      );
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchPosts(inputValue);
  };

  const handleClear = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setInputValue('');
    setSubreddit('');
    setPosts([]);
    setFetchState('idle');
    setErrorMessage('');
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>🔍 Reddit Meme Fetcher</h1>
        <p className={styles.subtitle}>Enter a subreddit name to browse hot posts</p>
      </header>

      <form className={styles.searchForm} onSubmit={handleSubmit}>
        <div className={styles.inputWrapper}>
          <span className={styles.inputPrefix}>r/</span>
          <input
            type="text"
            className={styles.input}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="e.g. funny, memes, aww..."
            aria-label="Subreddit name"
            autoComplete="off"
            spellCheck={false}
          />
          {inputValue && (
            <button
              type="button"
              className={styles.clearButton}
              onClick={handleClear}
              aria-label="Clear input"
            >
              ✕
            </button>
          )}
        </div>
        <button
          type="submit"
          className={styles.fetchButton}
          disabled={fetchState === 'loading' || !inputValue.trim()}
        >
          {fetchState === 'loading' ? 'Loading...' : 'Fetch'}
        </button>
      </form>

      {/* Quick subreddit suggestions */}
      <div className={styles.suggestions}>
        {['funny', 'memes', 'aww', 'pics', 'gaming'].map((sub) => (
          <button
            key={sub}
            type="button"
            className={styles.suggestionChip}
            onClick={() => {
              setInputValue(sub);
              fetchPosts(sub);
            }}
          >
            r/{sub}
          </button>
        ))}
      </div>

      {/* Content area */}
      <div className={styles.content}>
        {fetchState === 'idle' && (
          <div className={styles.emptyState}>
            <p>Enter a subreddit name and click Fetch to see hot posts.</p>
          </div>
        )}

        {fetchState === 'loading' && (
          <div className={styles.loadingState}>
            <div className={styles.spinner} />
            <p>Loading posts from r/{subreddit}...</p>
          </div>
        )}

        {fetchState === 'error_not_found' && (
          <div className={styles.errorState}>
            <div className={styles.errorIcon}>🚫</div>
            <h3>Subreddit Not Found</h3>
            <p>{errorMessage}</p>
            <p className={styles.errorHint}>Check the spelling and try again.</p>
          </div>
        )}

        {fetchState === 'error_rate_limit' && (
          <div className={styles.errorState}>
            <div className={styles.errorIcon}>⏳</div>
            <h3>Rate Limited</h3>
            <p>{errorMessage}</p>
            <button
              type="button"
              className={styles.retryButton}
              onClick={() => fetchPosts(subreddit)}
            >
              Retry
            </button>
          </div>
        )}

        {fetchState === 'error_network' && (
          <div className={styles.errorState}>
            <div className={styles.errorIcon}>⚠️</div>
            <h3>Network Error</h3>
            <p>{errorMessage}</p>
            <button
              type="button"
              className={styles.retryButton}
              onClick={() => fetchPosts(subreddit)}
            >
              Retry
            </button>
          </div>
        )}

        {fetchState === 'empty' && (
          <div className={styles.errorState}>
            <div className={styles.errorIcon}>📭</div>
            <h3>No Posts Found</h3>
            <p>r/{subreddit} has no hot posts right now. Try another subreddit.</p>
          </div>
        )}

        {fetchState === 'success' && posts.length > 0 && (
          <>
            <div className={styles.resultHeader}>
              <p>
                Showing <strong>{posts.length}</strong> hot posts from{' '}
                <strong>r/{subreddit}</strong>
              </p>
            </div>
            <ul className={styles.postList}>
              {posts.map((post) => (
                <li key={post.id} className={styles.postCard}>
                  <div className={styles.thumbnailWrapper}>
                    {post.thumbnail &&
                    post.thumbnail !== 'self' &&
                    post.thumbnail !== 'default' &&
                    post.thumbnail !== 'nsfw' ? (
                      <img
                        src={post.thumbnail}
                        alt=""
                        className={styles.thumbnail}
                        loading="lazy"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className={styles.thumbnailPlaceholder}>
                        {post.thumbnail === 'nsfw' ? '🔞' : '📷'}
                      </div>
                    )}
                  </div>
                  <div className={styles.postInfo}>
                    <a
                      href={post.permalink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.postTitle}
                    >
                      {post.title}
                    </a>
                    <div className={styles.postMeta}>
                      <span className={styles.postAuthor}>u/{post.author}</span>
                      <span className={styles.postScore}>▲ {post.score}</span>
                      <span className={styles.postComments}>
                        💬 {post.num_comments}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
