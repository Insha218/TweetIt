
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();

const jwt = require("jsonwebtoken");

const transporter = require("./config/mailer");
const User = require("./models/User");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const validator = require("validator");
const audioUpload = require("./middleware/audioUpload");

console.log("AudioUpload type:", typeof audioUpload);
console.log("AudioUpload single:", typeof audioUpload.single);

const app = express();
const PORT = process.env.PORT || 5050;
const { execFile } = require("child_process");
const fs = require("fs");
const path = require("path");
const Tweet = require("./models/Tweet");

function checkAudioDuration(filePath) {
  return new Promise((resolve, reject) => {
    execFile(
      "ffprobe",
      [
        "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        filePath,
      ],
      (error, stdout) => {
        if (error) {
          return reject(error);
        }

        const duration = Number(stdout.trim());

        if (!Number.isFinite(duration)) {
          return reject(new Error("Could not read audio duration."));
        }

        resolve(duration);
      }
    );
  });
}

// Middleware
app.use(cors());

const subscriptionRoutes = require("./config/router/subscriptionRoutes");

app.use(express.json());

// MOBILE ACCESS TIME RESTRICTION
function enforceMobileAccessWindow(req, res, next) {
  const userAgent = req.get("user-agent") || "";

  const isTablet = /iPad|Tablet/i.test(userAgent);

  const isMobile =
    !isTablet &&
    /Mobile|iPhone|iPod|Android/i.test(userAgent);

  if (isMobile && !isMobileAccessTimeAllowed()) {
    return res.status(403).json({
      message: "Mobile access is allowed only between 10 AM and 1 PM IST.",
    });
  }

  next();
}

// APPLY RESTRICTION TO API REQUESTS
app.use("/api", enforceMobileAccessWindow);

// PROTECT AUDIO FILE REQUESTS TOO
app.use(
  "/uploads",
  enforceMobileAccessWindow,
  express.static("uploads")
);

app.use("/api/subscription", subscriptionRoutes);

// Home route
app.get("/", (req, res) => {
  res.json({
    message: "Twitter/X backend is running!",
  });
});

// Audio upload time restriction
function isAudioUploadTimeAllowed() {
  const now = new Date();

  const indiaTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);

  const [hour] = indiaTime.split(":").map(Number);

  return hour >= 14 && hour < 19;
}

// Send audio verification OTP
app.post("/api/audio/send-otp", async (req, res) => {
  try {
    const { email } = req.body;

    if (!email || !validator.isEmail(email)) {
      return res.status(400).json({
        message: "Please enter a valid email address.",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user) {
      return res.status(404).json({
        message: "No account found with this email address.",
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();

    user.audioOtpHash = crypto
      .createHash("sha256")
      .update(otp)
      .digest("hex");

    user.audioOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    user.audioOtpVerified = false;

    await user.save();

    try {
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: user.email,
        subject: "TweetIt Audio Verification OTP",
        text: `Your TweetIt audio verification OTP is ${otp}. It expires in 10 minutes.`,
      });
    } catch (emailError) {
      user.audioOtpHash = null;
      user.audioOtpExpiresAt = null;
      await user.save();

      throw emailError;
    }

    return res.status(200).json({
      message: "Audio verification OTP sent to your email.",
    });
  } catch (error) {
    console.error("Audio OTP error:", error);

    return res.status(500).json({
      message: "Unable to send OTP. Please try again later.",
    });
  }
});

// Verify audio OTP
app.post("/api/audio/verify-otp", async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !validator.isEmail(email) || !otp) {
      return res.status(400).json({
        message: "Email and OTP are required.",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user || !user.audioOtpHash || !user.audioOtpExpiresAt) {
      return res.status(400).json({
        message: "Please request a new OTP.",
      });
    }

    if (user.audioOtpExpiresAt < new Date()) {
      user.audioOtpHash = null;
      user.audioOtpExpiresAt = null;
      await user.save();

      return res.status(400).json({
        message: "OTP has expired. Please request a new one.",
      });
    }

    const enteredOtpHash = crypto
      .createHash("sha256")
      .update(String(otp))
      .digest("hex");

    const storedHash = Buffer.from(user.audioOtpHash, "hex");
    const enteredHash = Buffer.from(enteredOtpHash, "hex");

    if (
      storedHash.length !== enteredHash.length ||
      !crypto.timingSafeEqual(storedHash, enteredHash)
    ) {
      return res.status(400).json({
        message: "Incorrect OTP. Please try again.",
      });
    }

    user.audioOtpVerified = true;
    user.audioOtpHash = null;
    user.audioOtpExpiresAt = null;

    // Generate a temporary, one-time upload token
    const uploadToken = crypto.randomBytes(32).toString("hex");

    user.audioUploadTokenHash = crypto
      .createHash("sha256")
      .update(uploadToken)
      .digest("hex");

    user.audioUploadTokenExpiresAt = new Date(
      Date.now() + 5 * 60 * 1000
    );

    await user.save();

    return res.status(200).json({
      message: "Audio OTP verified successfully!",
      uploadToken: uploadToken,
    });

  } catch (error) {
    console.error("Audio OTP verification error:", error);

    return res.status(500).json({
      message: "Unable to verify OTP. Please try again.",
    });
  }
});

// Audio upload route
app.post("/api/audio/upload", async (req, res) => {
  const uploadToken = req.headers.authorization?.replace("Bearer ", "");

  if (!uploadToken || !/^[a-f0-9]{64}$/i.test(uploadToken)) {
    return res.status(401).json({
      message: "Please verify your email before uploading audio.",
    });
  }

  const tokenHash = crypto
    .createHash("sha256")
    .update(uploadToken)
    .digest("hex");

  const verifiedUser = await User.findOne({
    audioUploadTokenHash: tokenHash,
    audioUploadTokenExpiresAt: { $gt: new Date() },
  });

  if (!verifiedUser) {
    return res.status(401).json({
      message: "Invalid or expired upload token. Please verify your email again.",
    });
  }

  // Consume the token so it cannot be reused
  verifiedUser.audioUploadTokenHash = null;
  verifiedUser.audioUploadTokenExpiresAt = null;
  verifiedUser.audioOtpVerified = false;

  await verifiedUser.save();

  if (!isAudioUploadTimeAllowed()) {
    return res.status(403).json({
      message: "Audio uploads are allowed only between 2 PM and 7 PM IST.",
    });
  }

  audioUpload.single("audio")(req, res, async (error) => {
    if (error) {
      return res.status(400).json({
        message: error.message,
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: "Please select an audio file.",
      });
    }

    try {
      const duration = await checkAudioDuration(req.file.path);

      console.log("Detected audio duration:", duration);
      console.log("Creating audio tweet...");

      if (duration > 300) {
        await fs.promises.unlink(req.file.path).catch(() => {});

        return res.status(400).json({
          message: "Audio cannot be longer than 5 minutes.",
        });
      }

      const newTweet = await Tweet.create({
        user: verifiedUser._id,
        text: req.body.text || "",
        audio: req.file.filename,
      });

      console.log("Audio tweet saved:", newTweet._id);

      return res.status(201).json({
        message: "Audio tweet created successfully!",
        tweet: newTweet,
        fileSize: req.file.size,
        duration: duration,
      });

    } catch (err) {
      await fs.promises.unlink(req.file.path).catch(() => {});

      return res.status(500).json({
        message: "Unable to verify audio duration. Please try another file.",
      });
    }
  });
});

// Registration route
app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, username, email, password } = req.body;

    if (!name || !username || !email || !password) {
      return res.status(400).json({
        message: "Please fill in all required fields.",
      });
    }

    if (!validator.isEmail(email)) {
      return res.status(400).json({
        message: "Please enter a valid email address.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters long.",
      });
    }

    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      $or: [
        { username: cleanUsername },
        { email: cleanEmail },
      ],
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Username or email is already registered.",
      });
    }

    const user = await User.create({
      name: name.trim(),
      username: cleanUsername,
      email: cleanEmail,
      password,
    });

    return res.status(201).json({
      message: "Account created successfully!",
      user: {
        id: user._id,
        name: user.name,
        username: user.username,
        email: user.email,
      },
    });

  } catch (error) {
    console.error("Registration error:", error.message);

    return res.status(500).json({
      message: "Could not create account. Please try again.",
    });
  }
});


// DETECT LOGIN DEVICE DETAILS
function getLoginDeviceDetails(req) {
  const userAgent = req.get("user-agent") || "";

  let browser = "Unknown browser";
  let browserFamily = "unknown";
  let browserVersion = "";

  const edgeMatch = userAgent.match(/Edg(?:e|A|iOS)?\/([\d.]+)/i);
  const chromeMatch = userAgent.match(/(?:Chrome|CriOS)\/([\d.]+)/i);
  const firefoxMatch = userAgent.match(/(?:Firefox|FxiOS)\/([\d.]+)/i);
  const safariMatch = userAgent.match(/Version\/([\d.]+).*Safari/i);
  const operaMatch = userAgent.match(/OPR\/([\d.]+)/i);

  if (edgeMatch) {
    browser = "Microsoft Edge";
    browserFamily = "edge";
    browserVersion = edgeMatch[1];
  } else if (operaMatch) {
    browser = "Opera";
    browserFamily = "opera";
    browserVersion = operaMatch[1];
  } else if (chromeMatch) {
    browser = "Google Chrome";
    browserFamily = "chrome";
    browserVersion = chromeMatch[1];
  } else if (firefoxMatch) {
    browser = "Firefox";
    browserFamily = "firefox";
    browserVersion = firefoxMatch[1];
  } else if (safariMatch) {
    browser = "Safari";
    browserFamily = "safari";
    browserVersion = safariMatch[1];
  }

  if (browserVersion) {
    browser += ` ${browserVersion}`;
  }

  let os = "Unknown OS";

  if (/iPhone|iPad|iPod/i.test(userAgent)) {
    os = "iOS";
  } else if (/Android/i.test(userAgent)) {
    os = "Android";
  } else if (/Windows NT/i.test(userAgent)) {
    os = "Windows";
  } else if (/Mac OS X/i.test(userAgent)) {
    os = "macOS";
  } else if (/Linux/i.test(userAgent)) {
    os = "Linux";
  }

  let deviceType = "Desktop/Laptop";

  if (/iPad|Tablet/i.test(userAgent)) {
    deviceType = "Tablet";
  } else if (/Mobile|iPhone|iPod|Android/i.test(userAgent)) {
    deviceType = "Mobile";
  }

  return {
    browser,
    browserFamily,
    os,
    deviceType,
    ipAddress: req.ip || req.socket.remoteAddress || "Unknown IP",
    userAgent,
  };
}

// CHECK MOBILE ACCESS TIME IN INDIA
function isMobileAccessTimeAllowed() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());

  const hour = Number(parts.find((part) => part.type === "hour").value);
  const minute = Number(parts.find((part) => part.type === "minute").value);
  const currentMinutes = hour * 60 + minute;

  return currentMinutes >= 600 && currentMinutes < 780;
}

// SAVE THE LATEST 20 SUCCESSFUL LOGIN RECORDS
async function saveLoginHistory(user, details) {
  user.loginHistory.unshift({
    loggedInAt: new Date(),
    browser: details.browser,
    os: details.os,
    deviceType: details.deviceType,
    ipAddress: details.ipAddress,
    deviceInfo: `${details.deviceType} - ${details.os}`,
    userAgent: details.userAgent.slice(0, 500),
  });

  user.loginHistory = user.loginHistory.slice(0, 20);
  await user.save();
}

const allowedPlans = ["free"];

// LOGIN ROUTE
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Please enter email and password.",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const isPasswordValid = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    // DETECT BROWSER AND DEVICE
    const deviceDetails = getLoginDeviceDetails(req);

    // MOBILE TIME RESTRICTION
    if (
      deviceDetails.deviceType === "Mobile" &&
      !isMobileAccessTimeAllowed()
    ) {
      return res.status(403).json({
        message: "Mobile access is allowed only between 10 AM and 1 PM IST.",
      });
    }

    // GOOGLE CHROME: EMAIL OTP REQUIRED
    if (deviceDetails.browserFamily === "chrome") {
      const otp = crypto.randomInt(100000, 1000000).toString();

      user.loginOtpHash = crypto
        .createHash("sha256")
        .update(otp)
        .digest("hex");

      user.loginOtpExpiresAt = new Date(
        Date.now() + 10 * 60 * 1000
      );

      user.loginOtpAttempts = 0;

      await user.save();

      try {
        await transporter.sendMail({
          from: process.env.EMAIL_USER,
          to: user.email,
          subject: "TweetIt Login Verification OTP",
          text: `Your TweetIt login verification OTP is ${otp}. It expires in 10 minutes. Do not share this code.`,
        });
      } catch (emailError) {
        user.loginOtpHash = null;
        user.loginOtpExpiresAt = null;
        user.loginOtpAttempts = 0;
        await user.save();

        throw emailError;
      }

      return res.status(200).json({
        requiresOtp: true,
        message: "Login OTP sent to your registered email.",
      });
    }

    // MICROSOFT EDGE: NO ADDITIONAL OTP
    if (deviceDetails.browserFamily === "edge") {
      user.loginOtpHash = null;
      user.loginOtpExpiresAt = null;
      user.loginOtpAttempts = 0;

      await saveLoginHistory(user, deviceDetails);

      const token = jwt.sign(
        { userId: user._id },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
      );

      return res.status(200).json({
        message: "Login successful!",
        token,
        user: {
          id: user._id,
          name: user.name,
          username: user.username,
          email: user.email,
          subscriptionPlan: user.subscriptionPlan,
        },
      });
    }

    // OTHER BROWSERS
    return res.status(403).json({
      message: "Please use Google Chrome or Microsoft Edge to access TweetIt.",
    });

  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(500).json({
      message: "Login failed. Please try again.",
    });
  }
});

// VERIFY CHROME LOGIN OTP
app.post("/api/auth/verify-login-otp", async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !validator.isEmail(email) || !otp) {
      return res.status(400).json({
        message: "Email and OTP are required.",
      });
    }

    if (!/^\d{6}$/.test(String(otp))) {
      return res.status(400).json({
        message: "Please enter a valid 6-digit OTP.",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user || !user.loginOtpHash || !user.loginOtpExpiresAt) {
      return res.status(400).json({
        message: "Invalid or expired login OTP.",
      });
    }

    // CHECK OTP EXPIRY
    if (user.loginOtpExpiresAt <= new Date()) {
      user.loginOtpHash = null;
      user.loginOtpExpiresAt = null;
      user.loginOtpAttempts = 0;
      await user.save();

      return res.status(400).json({
        message: "OTP expired. Please log in again.",
      });
    }

    // LIMIT OTP ATTEMPTS
    if (user.loginOtpAttempts >= 5) {
      user.loginOtpHash = null;
      user.loginOtpExpiresAt = null;
      await user.save();

      return res.status(429).json({
        message: "Too many incorrect attempts. Please log in again.",
      });
    }

    // CHECK THE BROWSER
    const deviceDetails = getLoginDeviceDetails(req);

    if (deviceDetails.browserFamily !== "chrome") {
      return res.status(403).json({
        message: "Please complete verification using Google Chrome.",
      });
    }

    // CHECK MOBILE ACCESS TIME AGAIN
    if (
      deviceDetails.deviceType === "Mobile" &&
      !isMobileAccessTimeAllowed()
    ) {
      return res.status(403).json({
        message: "Mobile access is allowed only between 10 AM and 1 PM IST.",
      });
    }

    // HASH ENTERED OTP
    const enteredOtpHash = crypto
      .createHash("sha256")
      .update(String(otp))
      .digest("hex");

    const storedHash = Buffer.from(user.loginOtpHash, "hex");
    const enteredHash = Buffer.from(enteredOtpHash, "hex");

    const isOtpValid =
      storedHash.length === enteredHash.length &&
      crypto.timingSafeEqual(storedHash, enteredHash);

    if (!isOtpValid) {
      user.loginOtpAttempts += 1;

      if (user.loginOtpAttempts >= 5) {
        user.loginOtpHash = null;
        user.loginOtpExpiresAt = null;
      }

      await user.save();

      return res.status(400).json({
        message: user.loginOtpAttempts >= 5
          ? "Too many incorrect attempts. Please log in again."
          : "Incorrect OTP. Please try again.",
      });
    }

    // CLEAR OTP AFTER SUCCESSFUL VERIFICATION
    user.loginOtpHash = null;
    user.loginOtpExpiresAt = null;
    user.loginOtpAttempts = 0;

    // SAVE LOGIN HISTORY ONLY AFTER OTP SUCCESS
    await saveLoginHistory(user, deviceDetails);

    // GENERATE JWT TOKEN
    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.status(200).json({
      message: "Login successful!",
      token,
      user: {
        id: user._id,
        name: user.name,
        username: user.username,
        email: user.email,
        subscriptionPlan: user.subscriptionPlan,
      },
    });

  } catch (error) {
    console.error("Login OTP verification error:", error.message);

    return res.status(500).json({
      message: "Unable to verify login OTP. Please try again.",
    });
  }
});


// UPDATE NOTIFICATION SETTINGS
app.put("/api/auth/notification-settings", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const { enabled } = req.body;

    if (typeof enabled !== "boolean") {
      return res.status(400).json({
        message: "A valid notification setting is required.",
      });
    }

    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    user.notificationsEnabled = enabled;
    await user.save();

    return res.status(200).json({
      message: "Notification settings updated successfully!",
      notificationsEnabled: user.notificationsEnabled,
    });

  } catch (error) {
    return res.status(401).json({
      message: "Unable to update notification settings.",
    });
  }
});


// GET NOTIFICATION SETTINGS
app.get("/api/auth/notification-settings", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.userId)
      .select("notificationsEnabled");

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    return res.status(200).json({
      notificationsEnabled: user.notificationsEnabled,
    });
  } catch (error) {
    console.error("Get notification settings error:", error.message);

    return res.status(401).json({
      message: "Unable to retrieve notification settings.",
    });
  }
});

// UPDATE NOTIFICATION SETTINGS
app.put("/api/auth/notification-settings", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const { enabled } = req.body;

    if (typeof enabled !== "boolean") {
      return res.status(400).json({
        message: "A valid notification setting is required.",
      });
    }

    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    user.notificationsEnabled = enabled;
    await user.save();

    return res.status(200).json({
      message: "Notification settings updated successfully!",
      notificationsEnabled: user.notificationsEnabled,
    });
  } catch (error) {
    console.error("Update notification settings error:", error.message);

    return res.status(401).json({
      message: "Unable to update notification settings.",
    });
  }
});

// GET LOGIN HISTORY
app.get("/api/auth/login-history", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    const token = authHeader.split(" ")[1];

    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
      return res.status(401).json({
        message: "Invalid or expired session.",
      });
    }

    const user = await User.findById(decoded.userId)
      .select("loginHistory");

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    return res.status(200).json({
      loginHistory: user.loginHistory || [],
    });

  } catch (error) {
    console.error("Login history error:", error.message);

    return res.status(500).json({
      message: "Could not retrieve login history.",
    });
  }
});


// Test email service using Resend
app.get("/api/test-email", async (req, res) => {
  try {
    await transporter.sendMail({
      to: process.env.EMAIL_USER,
      subject: "TweetIt - Resend Test",
      text: "Congratulations! Your TweetIt email system is working successfully with Resend.",
    });

    res.json({
      message: "Resend email sent successfully!",
    });
  } catch (error) {
    console.error("Resend email error:", error.message);

    res.status(500).json({
      message: "Resend email failed.",
    });
  }
});

// Send test email
app.get("/api/send-test-email", async (req, res) => {
  try {
    await transporter.sendMail({
      to: process.env.EMAIL_USER,
      subject: "TweetIt - Test Email",
      text: "Congratulations! Your TweetIt email system is working successfully.",
    });

    res.json({
      message: "Test email sent successfully!",
    });
  } catch (error) {
    console.error("Test email error:", error.message);

    res.status(500).json({
      message: "Could not send test email.",
    });
  }
});

// Create a new tweet
app.post("/api/tweets", async (req, res) => {
  try {
    const { userId, text, audio } = req.body;

    if (!userId) {
      return res.status(400).json({
        message: "User ID is required.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        message: "Invalid user ID.",
      });
    }

    const userExists = await User.findById(userId);

    if (!userExists) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    if (!text?.trim() && !audio) {
      return res.status(400).json({
        message: "Please add text or audio to your tweet.",
      });
    }

    const newTweet = await Tweet.create({
      user: userId,
      text: text || "",
      audio: audio || null,
    });

    return res.status(201).json({
      message: "Tweet created successfully!",
      tweet: newTweet,
    });

  } catch (error) {
    console.error("Create tweet error:", error.message);

    return res.status(500).json({
      message: "Could not create tweet.",
    });
  }
});

// Update user's subscription plan
app.put("/api/subscription", async (req, res) => {
  try {
    const { userId, plan } = req.body;

    if (!allowedPlans.includes(plan)) {
      return res.status(403).json({
        message: "Paid plans require successful payment verification.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    user.subscriptionPlan = plan;
    await user.save();

    return res.status(200).json({
      message: "Subscription plan updated successfully!",
      subscriptionPlan: user.subscriptionPlan,
    });

  } catch (error) {
    console.error("Subscription update error:", error.message);

    return res.status(500).json({
      message: "Could not update subscription plan.",
    });
  }
});

// Get all tweets
app.get("/api/tweets", async (req, res) => {
  try {
    const tweets = await Tweet.find()
      .populate("user", "name username")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      tweets: tweets,
    });
  } catch (error) {
    console.error("Fetch tweets error:", error.message);

    return res.status(500).json({
      message: "Could not fetch tweets.",
    });
  }
});

// DELETE A TWEET
app.delete("/api/tweets/:id", async (req, res) => {
  try {
    // VERIFY USER LOGIN
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    const token = authHeader.split(" ")[1];
    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
      return res.status(401).json({
        message: "Invalid or expired session.",
      });
    }

    // VALIDATE TWEET ID
    const tweetId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(tweetId)) {
      return res.status(400).json({
        message: "Invalid tweet ID.",
      });
    }

    // FIND TWEET
    const tweet = await Tweet.findById(tweetId);

    if (!tweet) {
      return res.status(404).json({
        message: "Tweet not found.",
      });
    }

    // CHECK OWNERSHIP
    if (String(tweet.user) !== String(decoded.userId)) {
      return res.status(403).json({
        message: "You can only delete your own tweets.",
      });
    }

    // DELETE TWEET FROM DATABASE
    const audioFilename = tweet.audio;

    await Tweet.findByIdAndDelete(tweetId);

    // DELETE ASSOCIATED AUDIO FILE
    if (audioFilename) {
      const safeFilename = path.basename(audioFilename);
      const audioPath = path.join(
        __dirname,
        "uploads",
        safeFilename
      );

      try {
        await fs.promises.unlink(audioPath);
      } catch (fileError) {
        if (fileError.code !== "ENOENT") {
          console.error("Audio file deletion error:", fileError.message);
        }
      }
    }

    return res.status(200).json({
      message: "Tweet deleted successfully!",
    });

  } catch (error) {
    console.error("Delete tweet error:", error.message);

    return res.status(500).json({
      message: "Could not delete tweet.",
    });
  }
});

// Start server and connect MongoDB
async function startServer() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    console.log("MongoDB connected successfully!");

    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
  }
}

// FORGOT PASSWORD - SEND OTP
app.post("/api/auth/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;

    if (!email || !validator.isEmail(email)) {
      return res.status(400).json({
        message: "Please enter a valid email address.",
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });

    if (!user) {
      return res.status(200).json({
        message: "If your account exists, reset instructions will be sent.",
      });
    }

    if (user.resetRequestAt) {
      const hoursSinceRequest =
        (Date.now() - user.resetRequestAt.getTime()) / (1000 * 60 * 60);

      if (hoursSinceRequest < 24) {
        return res.status(429).json({
          message: "You can request a password reset only once every 24 hours.",
        });
      }
    }

    const otp = crypto.randomInt(100000, 1000000).toString();

    const otpHash = crypto
      .createHash("sha256")
      .update(otp)
      .digest("hex");

    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          resetOtpHash: otpHash,
          resetOtpExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
          resetRequestAt: new Date(),
        },
      }
    );

    try {
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: user.email,
        subject: "TweetIt - Password Reset OTP",
        text: `Your TweetIt password reset OTP is ${otp}. It expires in 10 minutes. Do not share this code.`,
      });
    } catch (emailError) {
      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            resetOtpHash: null,
            resetOtpExpiresAt: null,
            resetRequestAt: null,
          },
        }
      );

      throw emailError;
    }

    return res.status(200).json({
      message: "Password reset OTP sent successfully to your email.",
    });

  } catch (error) {
    console.error("Forgot password error:", error.message);

    return res.status(500).json({
      message: "Could not process your request. Please try again.",
    });
  }
});

// RESET PASSWORD - VERIFY OTP
app.post("/api/auth/reset-password", async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !validator.isEmail(email) || !otp || !newPassword) {
      return res.status(400).json({
        message: "Email, OTP and new password are required.",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters.",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user || !user.resetOtpHash || !user.resetOtpExpiresAt) {
      return res.status(400).json({
        message: "Invalid or expired OTP.",
      });
    }

    if (user.resetOtpExpiresAt < new Date()) {
      return res.status(400).json({
        message: "OTP has expired. Request a new one.",
      });
    }

    const enteredOtpHash = crypto
      .createHash("sha256")
      .update(String(otp).trim())
      .digest("hex");

    const storedHash = Buffer.from(user.resetOtpHash, "hex");
    const enteredHash = Buffer.from(enteredOtpHash, "hex");

    if (
      storedHash.length !== enteredHash.length ||
      !crypto.timingSafeEqual(storedHash, enteredHash)
    ) {
      return res.status(400).json({
        message: "Incorrect OTP.",
      });
    }

    user.password = newPassword;
    user.resetOtpHash = null;
    user.resetOtpExpiresAt = null;
    user.resetRequestAt = null;

    await user.save();

    console.log(
      "Reset password hash check:",
      await bcrypt.compare(newPassword, user.password)
    );

    return res.status(200).json({
      message: "Password reset successfully!",
    });

  } catch (error) {
    console.error("Reset password error:", error.message);

    return res.status(500).json({
      message: "Could not reset password. Please try again.",
    });
  }
});

startServer();
