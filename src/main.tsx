import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RedditMemeFetcher } from './RedditMemeFetcher'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RedditMemeFetcher />
  </StrictMode>,
)
