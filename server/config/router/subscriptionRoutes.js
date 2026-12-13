
const express = require("express");
const router = express.Router();
const razorpay = require("../razorpay");
const User = require("../../models/User");
const crypto = require("crypto");



const plans = {
  bronze_100: 10000,
  bronze_300: 30000,
  gold: 100000,
};

router.post("/create-order", async (req, res) => {
  try {
    console.log("CREATE ORDER ROUTE REACHED");
    const { userId, plan } = req.body; 
    if (!razorpay) {
  return res.status(503).json({
    message: "Razorpay is not configured yet. Please try again later.",
  });
}

    if (!plans[plan]) {
      return res.status(400).json({
        message: "Invalid subscription plan.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }
    console.log(
  "Razorpay Key ID available:",
  Boolean(process.env.RAZORPAY_KEY_ID)
);
const order = await razorpay.orders.create({
  
  amount: plans[plan],
  currency: "INR",
  receipt: `tweetit_${Date.now()}`,
  notes: {
    userId: userId,
    plan: plan,
  },
});

    res.json({
  orderId: order.id,
  amount: order.amount,
  currency: order.currency,
  plan,
  keyId: process.env.RAZORPAY_KEY_ID,
});
  } catch (error) {
    console.error("Razorpay order error:", error.message);

    res.status(500).json({
      message: "Could not create payment order.",
    });
  }
});


router.post("/verify-payment", async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    if (!razorpay || !process.env.RAZORPAY_KEY_SECRET) {
      return res.status(503).json({
        message: "Razorpay is not configured yet.",
      });
    }

    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        message: "Payment details are incomplete.",
      });
    }
const order = await razorpay.orders.fetch(razorpay_order_id);
console.log("Verified order notes:", order.notes);

const payment = await razorpay.payments.fetch(razorpay_payment_id);

if (payment.order_id !== order.id) {
  return res.status(400).json({
    message: "Payment does not belong to this order.",
  });
}


    const generatedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const signaturesMatch =
      generatedSignature.length === razorpay_signature.length &&
      crypto.timingSafeEqual(
        Buffer.from(generatedSignature),
        Buffer.from(razorpay_signature)
      );

    if (!signaturesMatch) {
      return res.status(400).json({
        message: "Payment verification failed.",
      });
    }
if (payment.status !== "captured") {
  return res.status(400).json({
    message: "Payment has not been captured.",
  });
}

const expectedAmount = plans[order.notes.plan];

if (
  !expectedAmount ||
  order.amount !== expectedAmount ||
  payment.amount !== expectedAmount ||
  order.currency !== "INR" ||
  payment.currency !== "INR"
) {
  return res.status(400).json({
    message: "Payment amount or subscription plan does not match.",
  });
}
    const userId = order.notes.userId;
const selectedPlan = order.notes.plan;

const user = await User.findById(userId);

if (!user) {
  return res.status(404).json({
    message: "User not found.",
  });
}

if (!plans[selectedPlan]) {
  return res.status(400).json({
    message: "Invalid subscription plan.",
  });
}

user.subscriptionPlan = selectedPlan;
await user.save();

return res.json({
  message: "Payment verified and subscription activated successfully!",
  subscriptionPlan: user.subscriptionPlan,
});

} catch (error) {
  console.error("Payment verification error:", error.message);

  return res.status(500).json({
    message: "Could not verify payment.",
  });
}
});

module.exports = router;