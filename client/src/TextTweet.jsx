
import { useState } from 'react'
import API_BASE_URL from './api'

function TextTweet({ currentUser, onBack }) {
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  // PUBLISH TEXT TWEET
  async function handleSubmit(e) {
    e.preventDefault()
    setMessage('')

    if (!text.trim()) {
      setMessage('Please write something before publishing.')
      return
    }

    if (!currentUser?.id) {
      setMessage('Please log in again to publish a tweet.')
      return
    }

    setLoading(true)

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/tweets`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            userId: currentUser.id,
            text: text.trim(),
            audio: null,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message || 'Could not publish your tweet.'
        )
      }

      setMessage('Your tweet was published successfully! 🎉')
      setText('')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page">
      <div className="register-card">

        <img
          src="/tweetit-logo.png"
          alt="TweetIt Logo"
          className="tweetit-logo"
        />

        <h2>Create Text Tweet</h2>

        <p className="subtitle">
          Share your thoughts with the world.
        </p>

        <form onSubmit={handleSubmit}>

          <textarea
            placeholder="What's happening?"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={6}
            required
          />

          <p className="subtitle">
            {text.length} characters
          </p>

          <button type="submit" disabled={loading}>
            {loading ? 'Publishing...' : 'Publish Tweet'}
          </button>

        </form>

        {message && (
          <p className="message">{message}</p>
        )}

        <button
          type="button"
          className="home-return-button"
          onClick={onBack}
        >
          Back to Home
        </button>

      </div>
    </div>
  )
}

export default TextTweet
