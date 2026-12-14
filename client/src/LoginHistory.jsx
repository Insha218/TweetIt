
import { useEffect, useState } from 'react'
import API_BASE_URL from './api'

function LoginHistory({ currentUser, onBack }) {
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

  useEffect(() => {
    async function fetchLoginHistory() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/auth/login-history`,
          {
            headers: {
              Authorization: `Bearer ${currentUser.token}`,
            },
          }
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(
            data.message || 'Could not load login history.'
          )
        }

        setHistory(data.loginHistory || [])
      } catch (error) {
        setMessage(error.message)
      } finally {
        setLoading(false)
      }
    }

    fetchLoginHistory()
  }, [currentUser.token])

  return (
    <div className="feed-page">
      <header className="feed-header">
        <div>
          <h1>TweetIt</h1>
          <p>Your Voice. Your Space.</p>
        </div>

        <button
          type="button"
          className="feed-back-button"
          onClick={onBack}
        >
          Back to Home
        </button>
      </header>

      <main className="feed-container">
        <h2>Login History</h2>

        <p className="subtitle">
          View your recent account login activity.
        </p>

        {loading && <p>Loading login history...</p>}

        {message && <p className="message">{message}</p>}

        {!loading && !message && history.length === 0 && (
          <p>No login history available.</p>
        )}

        {!loading && !message && history.map((item, index) => (
          <article className="tweet-card" key={index}>
            <h3>Successful Login</h3>

            <p>
              **Date and Time:**
              {' '}
              {new Date(item.loggedInAt).toLocaleString()}
            </p>

           <p>
  <strong>Browser:</strong> {item.browser || 'Unknown browser'}
</p>

<p>
  <strong>Operating System:</strong> {item.os || 'Unknown OS'}
</p>

<p>
  <strong>Device Type:</strong> {item.deviceType || 'Unknown device'}
</p>

<p>
  <strong>IP Address:</strong> {item.ipAddress || 'Unknown IP'}
</p>
          </article>
        ))}
      </main>
    </div>
  )
}

export default LoginHistory
