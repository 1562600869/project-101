import { useState, type FormEvent } from 'react'

interface RedditPost {
  id: string
  title: string
  author: string
  thumbnail: string
  permalink: string
}

type FetchStatus = 'idle' | 'loading' | 'success' | 'error'
type ErrorType = 'not_found' | 'rate_limited' | 'network' | 'unknown'

const PLACEHOLDER_THUMBNAILS = new Set(['self', 'default', 'nsfw', 'spoiler', 'image', ''])

function isValidThumbnail(url: string): boolean {
  return !PLACEHOLDER_THUMBNAILS.has(url) && url.startsWith('http')
}

export default function RedditMemeFetcher() {
  const [subreddit, setSubreddit] = useState('')
  const [posts, setPosts] = useState<RedditPost[]>([])
  const [status, setStatus] = useState<FetchStatus>('idle')
  const [errorType, setErrorType] = useState<ErrorType | null>(null)

  async function fetchPosts(e: FormEvent) {
    e.preventDefault()
    const name = subreddit.trim()
    if (!name) return

    setStatus('loading')
    setErrorType(null)
    setPosts([])

    try {
      const res = await fetch(
        `https://www.reddit.com/r/${encodeURIComponent(name)}/hot.json?limit=25`,
        { headers: { 'Accept': 'application/json' } }
      )

      if (res.status === 404) {
        setStatus('error')
        setErrorType('not_found')
        return
      }

      if (res.status === 429) {
        setStatus('error')
        setErrorType('rate_limited')
        return
      }

      if (!res.ok) {
        setStatus('error')
        setErrorType('unknown')
        return
      }

      const json = await res.json()
      const children: RedditPost[] = (json?.data?.children ?? [])
        .map((child: { data: { id: string; title: string; author: string; thumbnail: string; permalink: string } }) => ({
          id: child.data.id,
          title: child.data.title,
          author: child.data.author,
          thumbnail: child.data.thumbnail,
          permalink: child.data.permalink,
        }))

      setPosts(children)
      setStatus('success')
    } catch {
      setStatus('error')
      setErrorType('network')
    }
  }

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>Reddit Meme Fetcher</h1>

      <form onSubmit={fetchPosts} style={styles.form}>
        <input
          type="text"
          value={subreddit}
          onChange={(e) => setSubreddit(e.target.value)}
          placeholder="输入 subreddit 名称，如 funny"
          style={styles.input}
        />
        <button type="submit" disabled={status === 'loading' || !subreddit.trim()} style={styles.button}>
          {status === 'loading' ? '加载中...' : '获取热帖'}
        </button>
      </form>

      {status === 'loading' && (
        <div style={styles.statusBox}>
          <div style={styles.spinner} />
          <p>正在从 r/{subreddit.trim()} 获取热帖...</p>
        </div>
      )}

      {status === 'error' && errorType === 'not_found' && (
        <div style={{ ...styles.statusBox, ...styles.errorBox }}>
          <p>subreddit <strong>r/{subreddit.trim()}</strong> 不存在，请检查名称后重试。</p>
        </div>
      )}

      {status === 'error' && errorType === 'rate_limited' && (
        <div style={{ ...styles.statusBox, ...styles.errorBox }}>
          <p>请求过于频繁，Reddit API 限流中。请稍后再试。</p>
        </div>
      )}

      {status === 'error' && errorType === 'network' && (
        <div style={{ ...styles.statusBox, ...styles.errorBox }}>
          <p>网络错误，请检查网络连接后重试。</p>
        </div>
      )}

      {status === 'error' && errorType === 'unknown' && (
        <div style={{ ...styles.statusBox, ...styles.errorBox }}>
          <p>获取失败，请稍后重试。</p>
        </div>
      )}

      {status === 'success' && posts.length === 0 && (
        <div style={{ ...styles.statusBox, ...styles.warnBox }}>
          <p>r/{subreddit.trim()} 中没有找到帖子。</p>
        </div>
      )}

      {posts.length > 0 && (
        <div style={styles.postList}>
          {posts.map((post) => (
            <a
              key={post.id}
              href={`https://www.reddit.com${post.permalink}`}
              target="_blank"
              rel="noopener noreferrer"
              style={styles.postCard}
            >
              {isValidThumbnail(post.thumbnail) ? (
                <img
                  src={post.thumbnail}
                  alt={post.title}
                  style={styles.thumbnail}
                  loading="lazy"
                />
              ) : (
                <div style={styles.placeholderThumb}>📷</div>
              )}
              <div style={styles.postInfo}>
                <h3 style={styles.postTitle}>{post.title}</h3>
                <p style={styles.postAuthor}>u/{post.author}</p>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    maxWidth: 720,
    margin: '0 auto',
    padding: '24px 16px',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    color: '#1a1a1b',
  },
  title: {
    textAlign: 'center',
    fontSize: 28,
    marginBottom: 24,
  },
  form: {
    display: 'flex',
    gap: 8,
    marginBottom: 24,
  },
  input: {
    flex: 1,
    padding: '10px 14px',
    fontSize: 16,
    border: '1px solid #ccc',
    borderRadius: 6,
    outline: 'none',
  },
  button: {
    padding: '10px 20px',
    fontSize: 16,
    backgroundColor: '#ff4500',
    color: '#fff',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  statusBox: {
    textAlign: 'center',
    padding: 20,
    borderRadius: 8,
    backgroundColor: '#f6f7f8',
    marginBottom: 16,
  },
  errorBox: {
    backgroundColor: '#fff0f0',
    color: '#d32f2f',
  },
  warnBox: {
    backgroundColor: '#fff8e1',
    color: '#f57c00',
  },
  spinner: {
    width: 32,
    height: 32,
    margin: '0 auto 12px',
    border: '3px solid #ddd',
    borderTopColor: '#ff4500',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  postList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  postCard: {
    display: 'flex',
    gap: 12,
    padding: 12,
    borderRadius: 8,
    border: '1px solid #edeff1',
    backgroundColor: '#fff',
    textDecoration: 'none',
    color: 'inherit',
    transition: 'box-shadow 0.2s',
  },
  thumbnail: {
    width: 80,
    height: 80,
    objectFit: 'cover',
    borderRadius: 6,
    flexShrink: 0,
    backgroundColor: '#f0f0f0',
  },
  placeholderThumb: {
    width: 80,
    height: 80,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 28,
    backgroundColor: '#f0f0f0',
    borderRadius: 6,
    flexShrink: 0,
  },
  postInfo: {
    flex: 1,
    minWidth: 0,
  },
  postTitle: {
    margin: '0 0 6px',
    fontSize: 15,
    lineHeight: 1.4,
    wordBreak: 'break-word',
  },
  postAuthor: {
    margin: 0,
    fontSize: 13,
    color: '#787c7e',
  },
}
