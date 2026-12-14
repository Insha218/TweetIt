
import { useEffect, useState } from 'react'
import './profile.css'
import API_BASE_URL from './api'
function Profile({ t, currentUser, onBack }) {
  const [notificationsEnabled, setNotificationsEnabled] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  // FETCH SAVED NOTIFICATION SETTINGS
  useEffect(() => {
    async function fetchSettings() {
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

        if (!response.ok) {
          throw new Error(data.message || 'Could not load settings.')
        }

        setNotificationsEnabled(data.notificationsEnabled)
      } catch (error) {
        setMessage(error.message)
      } finally {
        setLoading(false)
      }
    }

    fetchSettings()
  }, [currentUser.token])

  // ENABLE OR DISABLE NOTIFICATIONS
  async function handleNotificationToggle() {
    const newValue = !notificationsEnabled

    setMessage('')

    // REQUEST BROWSER NOTIFICATION PERMISSION
    if (newValue) {
      if (!('Notification' in window)) {
        setMessage('Your browser does not support notifications.')
        return
      }

      let permission = Notification.permission

      if (permission === 'default') {
        permission = await Notification.requestPermission()
      }

      if (permission !== 'granted') {
        setMessage(t.permissionDenied)
        return
      }
    }

    try {
      setSaving(true)

      const response = await fetch(
       `${API_BASE_URL}/api/auth/notification-settings`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${currentUser.token}`,
          },
          body: JSON.stringify({
            enabled: newValue,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message || 'Could not update notification settings.'
        )
      }

      setNotificationsEnabled(data.notificationsEnabled)

      setMessage(
        newValue
          ? t.notificationsEnabled
          : t.notificationsDisabled
      )
    } catch (error) {
      setMessage(error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
  <div className="page profile-page">
  <div className="register-card profile-card">

        <img
          src="/tweetit-logo.png"
          alt="TweetIt Logo"
          className="tweetit-logo"
        />

        <h2>{t.profile}</h2>

        <p className="subtitle">
          {currentUser?.name || ''}
        </p>

        <p className="subtitle">
          {currentUser?.email || ''}
        </p>

        <div className="profile-notification-section">
          <h3>{t.notificationSettings}</h3>

          <p className="subtitle">
            {t.browserNotifications}
          </p>

          {loading ? (
            <p>Please wait...</p>
          ) : (
            <>
              <p>
                {notificationsEnabled
                  ? t.notificationsEnabled
                  : t.notificationsDisabled}
              </p>

              <button
                type="button"
                className="home-button"
                onClick={handleNotificationToggle}
                disabled={saving}
              >
                {saving
                  ? 'Please wait...'
                  : notificationsEnabled
                    ? t.disableNotifications
                    : t.enableNotifications}
              </button>
            </>
          )}
        </div>

        {message && (
          <p className="message">{message}</p>
        )}

        <button
          type="button"
          className="back-button"
          onClick={onBack}
        >
          {t.backToHome}
        </button>

      </div>
    </div>
  )
}

export default Profile
