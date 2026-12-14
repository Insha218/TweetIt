
import { useState } from 'react'
import API_BASE_URL from './api'

function Subscription({ t, onBack, currentUser, setCurrentUser }) {
  const [selectedPlan, setSelectedPlan] = useState('')
  const [loadingPlan, setLoadingPlan] = useState('')

  const plans = [
    {
      id: 'free',
      name: t.planFree,
      price: '₹0',
      period: t.forever,
      tweets: t.oneTweet,
    },
    {
      id: 'bronze_100',
      name: t.planBronze,
      price: '₹100',
      period: t.perMonth,
      tweets: t.threeTweets,
    },
    {
      id: 'bronze_300',
      name: t.planBronze,
      price: '₹300',
      period: t.perMonth,
      tweets: t.fiveTweets,
    },
    {
      id: 'gold',
      name: t.planGold,
      price: '₹1,000',
      period: t.perMonth,
      tweets: t.unlimitedTweets,
    },
  ]

  const choosePlan = async (plan) => {
    if (!currentUser?.id) {
      setSelectedPlan(t.pleaseLoginFirst)
      return
    }

    if (plan.id === 'free') {
      setSelectedPlan(t.freePlanSelectionMessage)
      return
    }

    if (!window.Razorpay) {
      setSelectedPlan(t.razorpayCheckoutError)
      return
    }

    try {
      setLoadingPlan(plan.id)
      setSelectedPlan('')

      // Create an order on the backend
      const orderResponse = await fetch(
        `${API_BASE_URL}/api/subscription/create-order`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            userId: currentUser.id,
            plan: plan.id,
          }),
        }
      )

      const orderData = await orderResponse.json()

      if (!orderResponse.ok) {
        throw new Error(
          orderData.message || t.couldNotCreateOrder
        )
      }

      // Open Razorpay Checkout
      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'TweetIt',
        description: `${plan.name} ${t.subscriptionWord}`,
        order_id: orderData.orderId,

        handler: async function (paymentResponse) {
          try {
            setSelectedPlan(t.verifyingPayment)

            const verifyResponse = await fetch(
              `${API_BASE_URL}/api/subscription/verify-payment`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify(paymentResponse),
              }
            )

            const verifyData = await verifyResponse.json()

            if (!verifyResponse.ok) {
              throw new Error(
                verifyData.message || t.paymentVerificationFailed
              )
            }

            setCurrentUser((prevUser) => ({
              ...prevUser,
              subscriptionPlan: verifyData.subscriptionPlan,
            }))

            setSelectedPlan(
              verifyData.message || t.paymentVerified
            )
          } catch (error) {
            setSelectedPlan(error.message)
          }
        },

        modal: {
          ondismiss: function () {
            setSelectedPlan(t.checkoutClosed)
          },
        },

        theme: {
          color: '#23395B',
        },
      }

      const checkout = new window.Razorpay(options)
      checkout.open()
    } catch (error) {
      setSelectedPlan(error.message)
    } finally {
      setLoadingPlan('')
    }
  }

  return (
    <div className="subscription-page">
      <header className="subscription-header">
        <h1>TweetIt</h1>
        <p>{t.feedTagline}</p>
      </header>

      <main className="subscription-container">
        <h2>{t.chooseYourPlan}</h2>

        <p className="subscription-subtitle">
          {t.subscriptionSubtitle}
        </p>

        <div className="subscription-grid">
          {plans.map((plan) => (
            <div className="subscription-card" key={plan.id}>
              <h3>{plan.name}</h3>
              <h2>{plan.price}</h2>
              <p>{plan.period}</p>

              <div className="plan-feature">
                {plan.tweets}
              </div>

              <button
                type="button"
                disabled={loadingPlan !== ''}
                onClick={() => choosePlan(plan)}
              >
                {loadingPlan === plan.id
                  ? t.pleaseWait
                  : t.choosePlan}
              </button>
            </div>
          ))}
        </div>

        {selectedPlan && (
          <p className="selected-plan-message">
            {selectedPlan}
          </p>
        )}

        <button
          type="button"
          className="subscription-back-button"
          onClick={onBack}
        >
          {t.backToHome}
        </button>
      </main>
    </div>
  )
}

export default Subscription
