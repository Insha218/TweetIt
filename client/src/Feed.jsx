
import { useEffect, useRef, useState } from 'react'
import API_BASE_URL from './api'

function Feed({ t, onBack, currentUser }) {
  const [tweets, setTweets] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [deleteMessage, setDeleteMessage] = useState('')
  const [deletingTweetId, setDeletingTweetId] = useState(null)

  const [notificationsEnabled, setNotificationsEnabled] = useState(false)
  const [feedReady, setFeedReady] = useState(false)
  const [matchingTweet, setMatchingTweet] = useState(null)

  const popupShownRef = useRef(false)
  const notifiedTweetIdsRef = useRef(new Set())

  // FETCH TWEETS AND NOTIFICATION SETTINGS
  useEffect(() => {
    let isMounted = true

    async function fetchTweets() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/tweets`
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || t.couldNotLoadTweets)
        }

        if (isMounted) {
          setTweets(data.tweets || [])
          setFeedReady(true)
        }
      } catch (error) {
        if (isMounted) {
          setMessage(error.message)
        }
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    async function fetchNotificationSettings() {
      if (!currentUser?.token) return

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/auth/notification-settings`,
          {
            headers: {
              Authorization: `Bearer ${currentUser.token}`,
            },
          }
        )

        const data = await response.json()

        if (response.ok && isMounted) {
          setNotificationsEnabled(
            data.notificationsEnabled === true
          )
        }
      } catch (error) {
        console.error(
          'Notification settings error:',
          error.message
        )
      }
    }

    fetchTweets()
    fetchNotificationSettings()

    return () => {
      isMounted = false
    }
  }, [currentUser?.token, t.couldNotLoadTweets])

  // DETECT CRICKET + SCIENCE TWEETS
  useEffect(() => {
    if (!feedReady) return

    const matchingTweets = tweets.filter((tweet) => {
      const tweetText = (tweet.text || '').toLowerCase()

      return (
        tweetText.includes('cricket') &&
        tweetText.includes('science')
      )
    })

    if (matchingTweets.length === 0) return

    // SHOW IN-APP POPUP ONCE
    if (!popupShownRef.current) {
      setMatchingTweet(matchingTweets[0])
      popupShownRef.current = true
    }

    // SEND BROWSER NOTIFICATIONS IF ENABLED
    if (
      notificationsEnabled &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      matchingTweets.forEach((tweet) => {
        if (notifiedTweetIdsRef.current.has(tweet._id)) {
          return
        }

        try {
          new Notification('TweetIt - Cricket + Science', {
            body: tweet.text.slice(0, 180),
            tag: `tweetit-${tweet._id}`,
          })

          notifiedTweetIdsRef.current.add(tweet._id)
        } catch (error) {
          console.error('Browser notification error:', error)
        }
      })
    }
  }, [tweets, feedReady, notificationsEnabled])

  // DELETE YOUR OWN TWEET
  async function handleDeleteTweet(tweetId) {
    const confirmed = window.confirm(
      'Are you sure you want to permanently delete this tweet?'
    )

    if (!confirmed) return

    setDeletingTweetId(tweetId)
    setDeleteMessage('')

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/tweets/${tweetId}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${currentUser.token}`,
          },
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message || 'Could not delete tweet.'
        )
      }

      // REMOVE DELETED TWEET FROM FEED
      setTweets((previousTweets) =>
        previousTweets.filter(
          (tweet) => tweet._id !== tweetId
        )
      )

      // REMOVE DELETED TWEET FROM NOTIFICATION TRACKING
      notifiedTweetIdsRef.current.delete(tweetId)

      // CLOSE POPUP IF IT BELONGS TO DELETED TWEET
      if (matchingTweet?._id === tweetId) {
        setMatchingTweet(null)
        popupShownRef.current = false
      }

      setDeleteMessage('Tweet deleted successfully!')

    } catch (error) {
      setDeleteMessage(error.message)
    } finally {
      setDeletingTweetId(null)
    }
  }

  return (
    <div className="feed-page">

      {/* CRICKET + SCIENCE POPUP */}
      {matchingTweet && (
        <div
          role="dialog"
          aria-live="polite"
          style={{
            position: 'fixed',
            top: '20px',
            right: '20px',
            zIndex: 1000,
            width: 'min(360px, calc(100vw - 32px))',
            padding: '20px',
            background: '#ffffff',
            color: '#23395B',
            border: '1px solid #d9e2ef',
            borderRadius: '14px',
            boxShadow: '0 8px 28px rgba(0,0,0,0.18)',
          }}
        >
          <h3>🎉 TweetIt Alert!</h3>

          <p>
            This tweet contains both cricket and science!
          </p>

          <p>{matchingTweet.text}</p>

          <button
            type="button"
            onClick={() => setMatchingTweet(null)}
          >
            Close
          </button>
        </div>
      )}

      <header className="feed-header">
        <div>
          <h1>TweetIt</h1>
          <p>{t.feedTagline}</p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="feed-back-button"
        >
          {t.backToHome}
        </button>
      </header>

      <main className="feed-container">
        <h2>{t.homeFeed}</h2>

        {loading && <p>{t.loadingTweets}</p>}

        {message && <p>{message}</p>}

        {deleteMessage && (
          <p className="message">{deleteMessage}</p>
        )}

        {!loading && !message && tweets.length === 0 && (
          <p>
            {t.noTweetsYet} {t.startConversation}
          </p>
        )}

        {!loading && !message && tweets.map((tweet) => {
          const tweetOwnerId =
            tweet.user?._id || tweet.user

          const isOwnTweet =
            String(tweetOwnerId) === String(currentUser?.id)

          return (
            <article className="tweet-card" key={tweet._id}>

              <div className="tweet-user">
                <div className="profile-avatar">
                  {(tweet.user?.name || 'U')
                    .charAt(0)
                    .toUpperCase()}
                </div>

                <div>
                  <h3>{tweet.user?.name || t.unknownUser}</h3>
                  <p>@{tweet.user?.username || 'unknown'}</p>
                </div>
              </div>

              {tweet.text && (
                <p className="tweet-text">{tweet.text}</p>
              )}

              {tweet.audio && (
                <div className="tweet-audio">
                  <audio
                    controls
                    src={`${API_BASE_URL}/uploads/${encodeURIComponent(tweet.audio)}`}
                  />
                </div>
              )}

              <p className="tweet-date">
                {new Date(tweet.createdAt).toLocaleString()}
              </p>

              {/* DELETE BUTTON - OWN POSTS ONLY */}
              {isOwnTweet && (
                <button
                  type="button"
                  className="delete-tweet-button"
                  onClick={() => handleDeleteTweet(tweet._id)}
                  disabled={deletingTweetId === tweet._id}
                >
                  {deletingTweetId === tweet._id
                    ? 'Deleting...'
                    : ' 🗑️ Delete Post' }
                </button>
              )}

            </article>
          )
        })}
      </main>
    </div>
  )
}

export default Feed
