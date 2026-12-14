
import { useState } from 'react'
import './Login.css'
import API_BASE_URL from './api'

function Login({ t, language, setLanguage, onSignUp, onForgotPassword, onLoginSuccess }) {
  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  // CHROME LOGIN OTP STATES
const [loginOtp, setLoginOtp] = useState('')
const [otpRequired, setOtpRequired] = useState(false)
const [verifyLoading, setVerifyLoading] = useState(false)

  async function handleLogin(e) {
    e.preventDefault()
    setMessage('')
    setLoading(true)

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/auth/login`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email, password }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
  throw new Error(data.message || 'Login failed.')
}

// CHROME: SHOW OTP FORM
if (data.requiresOtp) {
  setOtpRequired(true)
  setMessage(t.loginOtpSent)
  return
}

// EDGE: LOGIN DIRECTLY
onLoginSuccess({
  ...data.user,
  token: data.token,
})
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  // VERIFY CHROME LOGIN OTP
  async function handleVerifyLoginOtp(e) {
    e.preventDefault()
    setMessage('')
    setVerifyLoading(true)

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/auth/verify-login-otp`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email,
            otp: loginOtp,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message || 'OTP verification failed.'
        )
      }

      onLoginSuccess({
        ...data.user,
        token: data.token,
      })
    } catch (error) {
      setMessage(error.message)
    } finally {
      setVerifyLoading(false)
    }
  }

  return (
    <div className="page">
      <div className="register-card login-card">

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
        

        <h2>{t.welcomeBack}</h2>

<p className="subtitle">
  {t.loginSubtitle}
</p>

{otpRequired ? (
  <form onSubmit={handleVerifyLoginOtp}>
    <h3>{t.loginOtpTitle}</h3>

    <p className="subtitle">
      {t.loginOtpSubtitle}
    </p>

    <input
      type="text"
      placeholder={t.loginOtpPlaceholder}
      value={loginOtp}
      onChange={(e) => setLoginOtp(e.target.value)}
      maxLength={6}
      pattern="[0-9]{6}"
      inputMode="numeric"
      required
    />

    <button type="submit" disabled={verifyLoading}>
      {verifyLoading
        ? t.verifyingLoginOtp
        : t.verifyLoginOtp}
    </button>

    <button
      type="button"
      onClick={() => {
        setOtpRequired(false)
        setLoginOtp('')
        setMessage('')
      }}
    >
      {t.backToLogin}
    </button>
  </form>
) : (
  <form onSubmit={handleLogin}>
    <input
      type="email"
      placeholder={t.email}
      value={email}
      onChange={(e) => setEmail(e.target.value)}
      required
    />

    <div className="password-container">
      <input
        type={showPassword ? 'text' : 'password'}
        placeholder={t.loginPassword}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />

      <button
        type="button"
        className="password-toggle"
        aria-label={showPassword ? t.hidePassword : t.showPassword}
        onClick={() => setShowPassword(!showPassword)}
      >
        {showPassword ? '👁' : '🙈'}
      </button>
    </div>

    <p className="forgot-link">
      <button type="button" onClick={onForgotPassword}>
        {t.forgotPassword}
      </button>
    </p>

    <button type="submit" disabled={loading}>
      {loading ? t.loggingIn : t.login}
    </button>
  </form>
)}

        {message && <p className="message">{message}</p>}

        <p className="footer-text">
  {t.newToTweetIt}{' '}
  <button type="button" onClick={onSignUp}>
    {t.signUp}
  </button>
</p>

      </div>
    </div>
  )
}

export default Login
