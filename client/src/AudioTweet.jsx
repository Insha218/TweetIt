
import { useState } from 'react'
import API_BASE_URL from './api'

function AudioTweet({ t, onBack }) {
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [uploadToken, setUploadToken] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [audioFile, setAudioFile] = useState(null)

  // SEND AUDIO OTP
  async function handleSendOtp() {
    setLoading(true)
    setMessage('')

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/audio/send-otp`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email: email.trim() }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || t.unableSendOtp)
      }

      setMessage(t.otpSentMessage)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  // VERIFY AUDIO OTP
  async function handleVerifyOtp() {
    setLoading(true)
    setMessage('')

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/audio/verify-otp`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: email.trim(),
            otp: otp,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || t.otpVerificationFailed)
      }

      setUploadToken(data.uploadToken)
      setMessage(t.emailVerifiedMessage)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  // UPLOAD AUDIO
  async function handleUploadAudio() {
    if (!audioFile) {
      setMessage(t.selectAudioError)
      return
    }

    if (audioFile.size > 100 * 1024 * 1024) {
      setMessage(t.audioFileSizeError)
      return
    }

    try {
      setLoading(true)
      setMessage('')

      const formData = new FormData()
      formData.append('audio', audioFile)

      const response = await fetch(
        `${API_BASE_URL}/api/audio/upload`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${uploadToken}`,
          },
          body: formData,
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || t.audioUploadFailed)
      }

      setMessage(data.message)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page">
      <div className="register-card">

        <button
          type="button"
          className="back-button"
          onClick={onBack}
        >
          {t.backToHome}
        </button>

        <img
          src="/tweetit-logo.png"
          alt="TweetIt Logo"
          className="tweetit-logo"
        />

        <h2>{t.createAudioTweetTitle}</h2>

        <p className="subtitle">
          {t.audioSubtitle}
        </p>

        <input
          type="email"
          placeholder={t.registeredEmail}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={!!uploadToken}
        />

        <button
          type="button"
          onClick={handleSendOtp}
          disabled={loading || !!uploadToken || !email.trim()}
        >
          {loading ? t.pleaseWait : t.sendOtp}
        </button>

        <input
          type="text"
          placeholder={t.verifyOtp}
          value={otp}
          onChange={(e) => setOtp(e.target.value)}
          maxLength={6}
          inputMode="numeric"
        />

        <button
          type="button"
          onClick={handleVerifyOtp}
          disabled={loading || !!uploadToken || otp.length !== 6}
        >
          {t.verifyOtp}
        </button>

        {uploadToken && (
          <>
            <h3>{t.selectAudio}</h3>

            <input
              type="file"
              accept="audio/*"
              onChange={(e) => {
                setAudioFile(e.target.files[0])
                setMessage('')
              }}
            />

            {audioFile && (
              <>
                <p className="message">
                  {t.selectedAudio}: {audioFile.name}
                </p>

                <button
                  type="button"
                  className="audio-upload-button"
                  onClick={handleUploadAudio}
                  disabled={loading}
                >
                  {loading ? t.uploading : t.uploadAudio}
                </button>
              </>
            )}
          </>
        )}

        {message && (
          <p className="message">{message}</p>
        )}

      </div>
    </div>
  )
}

export default AudioTweet
