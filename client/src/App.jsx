
import { useEffect, useState } from 'react'
import translations from './translations'
import './App.css'
import Login from './Login'
import AudioTweet from './AudioTweet'
import Feed from './Feed'
import TextTweet from './TextTweet'
import Subscription from './Subscription'
import LoginHistory from './LoginHistory'
import Profile from './Profile'
import API_BASE_URL from './api'

function App() {
  const [page, setPage] = useState('register')
  const [currentUser, setCurrentUser] = useState(null)
  const [language, setLanguage] = useState('en')
  const t = translations[language]
  // SET APP LANGUAGE DIRECTION
useEffect(() => {
  document.documentElement.dir =
    language === 'ur' ? 'rtl' : 'ltr'

  document.documentElement.lang = language
}, [language])

  const [formData, setFormData] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
  })

  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const [resetContact, setResetContact] = useState('')
  const [resetMessage, setResetMessage] = useState('')
  const [resetLoading, setResetLoading] = useState(false)
  const [otpSent, setOtpSent] = useState(false)
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  function handleLogout() {
  setCurrentUser(null)
  setPage('login')
}
  // GENERATE RANDOM PASSWORD
function generatePassword() {
  const characters =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

  const randomValues = crypto.getRandomValues(
    new Uint8Array(12)
  )

  const password = Array.from(randomValues)
    .map((value) => characters[value % characters.length])
    .join('')

  setNewPassword(password)
}
  const [verifyLoading, setVerifyLoading] = useState(false)

  // HANDLE REGISTRATION INPUTS
  function handleChange(e) {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
  }

  // REGISTER ACCOUNT
  async function handleSubmit(e) {
    e.preventDefault()
    setMessage('')
    setLoading(true)

    try {
      const response = await fetch(
`${API_BASE_URL}/api/auth/register`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(formData),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Registration failed')
      }

      setMessage('Account created successfully!')

      setFormData({
        name: '',
        username: '',
        email: '',
        password: '',
      })
    } catch (error) {
      setMessage(error.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  // SEND FORGOT PASSWORD OTP
  async function handleForgotPassword(e) {
    e.preventDefault()
    setResetMessage('')
    setResetLoading(true)

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/auth/forgot-password`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: resetContact.trim(),
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to send OTP')
      }

      setOtpSent(true)
      setResetMessage('OTP sent! Please check your email.')
    } catch (error) {
      setResetMessage(error.message)
    } finally {
      setResetLoading(false)
    }
  }

  // VERIFY OTP AND RESET PASSWORD
  async function handleVerifyOtp(e) {
    e.preventDefault()
    setVerifyLoading(true)
    setResetMessage('Verifying OTP...')

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/auth/reset-password`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: resetContact.trim(),
            otp: otp,
            newPassword: newPassword,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'OTP verification failed')
      }

      setResetMessage('Password reset successfully!')
      setOtp('')
      setNewPassword('')
    } catch (error) {
      setResetMessage(error.message)
    }
    finally {
  setVerifyLoading(false)
}
  }

  // LOGIN PAGE
  // HOME PAGE
// HOME PAGE
if (page === 'home') {if (!currentUser) {
  return (
    <Login
      language={language}
      setLanguage={setLanguage}
      t={t}
      onSignUp={() => setPage('register')}
      onLoginSuccess={(user) => {
        setCurrentUser(user)
        setPage('home')
      }}
      onForgotPassword={() => {
        setPage('forgot')
        setResetMessage('')
        setOtpSent(false)
      }}
    />
  )
}
  return (
    <div className="page home-page">
      <div className="register-card home-card">
        <img
          src="/tweetit-logo.png"
          alt="TweetIt Logo"
          className="tweetit-logo"
        />

       <div className="language-selector">
  <label>{t.language}: </label>

  <select
    value={language}
    onChange={(e) => setLanguage(e.target.value)}
  >
    <option value="en">English</option>
<option value="hi">Hindi</option>
<option value="es">Spanish</option>
<option value="ur">Urdu</option>
<option value="zh">Chinese</option>
<option value="fr">French</option>
  </select>
</div>

<p className="home-label">{t.tagline}</p>

      <h2>{t.welcome}</h2>

<p className="subtitle">
  {t.homeSubtitle}
</p>
        
<div className="main-navigation-buttons home-navigation">

  {/* FEATURED CREATION CARDS */}
  <div className="home-featured-grid">

    <button
      type="button"
      className="home-button home-featured-button"
      onClick={() => setPage('audio')}
    >
      <span className="home-action-icon">🎙️</span>
      <span className="home-action-title">
        {t.createAudio}
      </span>
      <span className="home-action-description">
        Record and share your voice
      </span>
    </button>

    <button
      type="button"
      className="home-button home-featured-button"
      onClick={() => setPage('textTweet')}
    >
      <span className="home-action-icon">✍️</span>
      <span className="home-action-title">
        Create Text Tweet
      </span>
      <span className="home-action-description">
        Write and publish your thoughts
      </span>
    </button>

  </div>

  {/* QUICK ACCESS SECTION */}
  <div className="home-quick-section">

    <h3 className="home-quick-heading">
      Quick Access
    </h3>

    <div className="home-quick-grid">

      <button
        type="button"
        className="home-button home-quick-button"
        onClick={() => setPage('feed')}
      >
        <span className="home-quick-icon">✦</span>
        {t.feed}
      </button>

      <button
        type="button"
        className="home-button home-quick-button"
        onClick={() => setPage('subscription')}
      >
        <span className="home-quick-icon">♛</span>
        {t.subscriptions}
      </button>

      <button
        type="button"
        className="home-button home-quick-button"
        onClick={() => setPage('loginHistory')}
      >
        <span className="home-quick-icon">🕒</span>
        Login History
      </button>

      <button
        type="button"
        className="home-button home-quick-button"
        onClick={() => setPage('profile')}
      >
        <span className="home-quick-icon">👤</span>
        {t.profile}
      </button>

    </div>
  </div>

  {/* BACK TO SIGN UP */}
  <button
  type="button"
  className="home-return-button"
  onClick={handleLogout}
>
  ↪ Logout
</button>
</div>

      </div>
    </div>
  )
}

// AUDIO TWEET PAGE
 // AUDIO TWEET PAGE
 // AUDIO TWEET PAGE
 if (
  !currentUser &&
  ['audio', 'textTweet', 'feed', 'subscription', 'loginHistory', 'profile'].includes(page)
) {
  return (
    <Login
      language={language}
      setLanguage={setLanguage}
      t={t}
      onSignUp={() => setPage('register')}
      onLoginSuccess={(user) => {
        setCurrentUser(user)
        setPage('home')
      }}
      onForgotPassword={() => {
        setPage('forgot')
        setResetMessage('')
        setOtpSent(false)
      }}
    />
  )
}
if (page === 'audio') {
  return (
    <AudioTweet
      t={t}
      onBack={() => setPage('home')}
    />
  )
}
// TEXT TWEET PAGE
if (page === 'textTweet') {
  return (
    <TextTweet
      currentUser={currentUser}
      onBack={() => setPage('home')}
    />
  )
}
// FEED PAGE
// FEED PAGE
if (page === 'feed') {
  return (
    <Feed
      t={t}
      currentUser={currentUser}
      onBack={() => setPage('home')}
    />
  )
}
// LOGIN HISTORY PAGE
if (page === 'loginHistory') {
  return (
    <LoginHistory
      currentUser={currentUser}
      onBack={() => setPage('home')}
    />
  )
}
// PROFILE PAGE
if (page === 'profile') {
  return (
    <Profile
      t={t}
      currentUser={currentUser}
      onBack={() => setPage('home')}
    />
  )
}
if (page === 'subscription') {
  return (

  <Subscription
  t={t}
  onBack={() => setPage('home')}
  currentUser={currentUser}
  setCurrentUser={setCurrentUser}
/>
  )
}
  if (page === 'login') {
  return (
    <Login
    language={language}
setLanguage={setLanguage}
  t={t}
  onSignUp={() => setPage('register')}
      onLoginSuccess={(user) => {
        setCurrentUser(user)
        setPage('home')
      }}
      onForgotPassword={() => {
        setPage('forgot')
        setResetMessage('')
        setOtpSent(false)
      }}
    />
  )
}

  // FORGOT PASSWORD PAGE
 
// FORGOT PASSWORD PAGE
if (page === 'forgot') {
  return (
    <div className="page" dir={language === 'ur' ? 'rtl' : 'ltr'}>
      <div className="register-card">

        <img
          src="/tweetit-logo.png"
          alt="TweetIt Logo"
          className="tweetit-logo"
        />
        <div className="language-selector">
  <label>{t.language}: </label>
  <select
    value={language}
    onChange={(e) => setLanguage(e.target.value)}
  >
    <option value="en">English</option>
    <option value="hi">Hindi</option>
    <option value="es">Spanish</option>
    <option value="pt">portuguese</option>
    <option value="zh">Chinese</option>
    <option value="fr">French</option>
  </select>
</div>

        <h2>{t.forgotTitle}</h2>

        {otpSent ? (
          <>
            <p className="subtitle">
              {t.forgotSubtitle}
            </p>

            <form onSubmit={handleVerifyOtp}>
              <input
                type="text"
                placeholder={t.verifyOtp}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                maxLength={6}
                pattern="[0-9]{6}"
                inputMode="numeric"
                required
              />

              <input
                type="password"
                placeholder={t.newPassword}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={8}
                required
              />

              <button
                type="button"
                onClick={generatePassword}
              >
                {t.generatePassword}
              </button>

              <button type="submit" disabled={verifyLoading}>
                {verifyLoading ? t.resettingPassword : t.resetPassword}
              </button>
            </form>
          </>
        ) : (
          <>
            <p className="subtitle">
              {t.forgotSubtitle}
            </p>

            <form onSubmit={handleForgotPassword}>
              <input
                type="email"
                placeholder={t.registeredEmail}
                value={resetContact}
                onChange={(e) => setResetContact(e.target.value)}
                required
              />

              <button type="submit" disabled={resetLoading}>
                {resetLoading ? t.sendingOtp : t.sendOtp}
              </button>
            </form>
          </>
        )}

        {resetMessage && (
          <p className="message">{resetMessage}</p>
        )}

        <p className="footer-text">
          {t.rememberPassword}{' '}
          <button
            type="button"
            onClick={() => {
              setPage('login')
              setResetMessage('')
              setResetContact('')
              setOtp('')
              setNewPassword('')
              setOtpSent(false)
            }}
          >
            {t.backToLogin}
          </button>
        </p>

      </div>
    </div>
  )
}

  // REGISTRATION PAGE
  return (
    <div className="page">
      <div className="register-card">

        <img
          src="/tweetit-logo.png"
          alt="TweetIt Logo"
          className="tweetit-logo"
        />
<div className="language-selector">
  <label>{t.language}: </label>
  <select
    value={language}
    onChange={(e) => setLanguage(e.target.value)}
  >
    <option value="en">English</option>
    <option value="hi">Hindi</option>
    <option value="es">Spanish</option>
  <option value="pt">Português</option>
    <option value="zh">Chinese</option>
    <option value="fr">French</option>
  </select>
</div>
        <h2>{t.createAccount}</h2>

<p className="subtitle">
  {t.join}
</p>

        <form onSubmit={handleSubmit}>
          <input
            type="text"
            name="name"
            placeholder={t.fullName}
            value={formData.name}
            onChange={handleChange}
            required
          />

          <input
            type="text"
            name="username"
            placeholder={t.username}
            value={formData.username}
            onChange={handleChange}
            required
          />

          <input
            type="email"
            name="email"
            placeholder={t.email}
            value={formData.email}
            onChange={handleChange}
            required
          />

          <div className="password-container">
            <input
              type={showPassword ? 'text' : 'password'}
              name="password"
              placeholder={t.password}
              value={formData.password}
              onChange={handleChange}
              minLength={8}
              required
            />

            <button
              type="button"
              className="toggle-password"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={
  showPassword ? t.hidePassword : t.showPassword
}
            >
              {showPassword ? '👁' : '🙈'}
            </button>
          </div>

         <button type="submit" disabled={loading}>
  {loading ? t.creatingAccount : t.signUp}
</button>
        </form>

        {message && (
          <p className="message">{message}</p>
        )}

       <p className="footer-text">
 {t.alreadyHaveAccount}{' '}
  <button
    type="button"
    onClick={() => {
      setPage('login')
      setMessage('')
    }}
  >
{t.signIn}
  </button>
</p>




</div>
</div>
)
}

export default App