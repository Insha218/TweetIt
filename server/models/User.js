
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const validator = require("validator");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      validate: {
        validator: (value) => validator.isEmail(value),
        message: "Please enter a valid email address",
      },
    },

    password: {
      type: String,
      required: true,
    },

    // LOGIN OTP
    loginOtpHash: {
      type: String,
      default: null,
    },

    loginOtpExpiresAt: {
      type: Date,
      default: null,
    },

    loginOtpAttempts: {
      type: Number,
      default: 0,
    },

    // FORGOT PASSWORD OTP
    resetOtpHash: {
      type: String,
      default: null,
    },

    resetOtpExpiresAt: {
      type: Date,
      default: null,
    },

    resetRequestAt: {
      type: Date,
      default: null,
    },

    // AUDIO OTP
    audioOtpHash: {
      type: String,
      default: null,
    },

    audioOtpExpiresAt: {
      type: Date,
      default: null,
    },

    audioOtpVerified: {
      type: Boolean,
      default: false,
    },

    // AUDIO UPLOAD TOKEN
    audioUploadTokenHash: {
      type: String,
      default: null,
    },

    audioUploadTokenExpiresAt: {
      type: Date,
      default: null,
    },

    // LOGIN HISTORY
    loginHistory: {
      type: [
        {
          loggedInAt: {
            type: Date,
            default: Date.now,
          },

          browser: {
            type: String,
            default: "Unknown browser",
          },

          os: {
            type: String,
            default: "Unknown OS",
          },

          deviceType: {
            type: String,
            default: "Unknown device",
          },

          ipAddress: {
            type: String,
            default: "Unknown IP",
          },

          deviceInfo: {
            type: String,
            default: "Unknown device",
          },

          userAgent: {
            type: String,
            default: "",
          },
        },
      ],
      default: [],
    },
// NOTIFICATION SETTINGS
notificationsEnabled: {
  type: Boolean,
  default: false,
},
    // PREFERRED LANGUAGE
    preferredLanguage: {
      type: String,
      enum: [
        "English",
        "Hindi",
        "Spanish",
        "Urdu",
        "Chinese",
        "French",
      ],
      default: "English",
    },

    // SUBSCRIPTION
    subscriptionPlan: {
      type: String,
      enum: ["free", "bronze_100", "bronze_300", "gold"],
      default: "free",
    },
  },
  { timestamps: true }
);

// HASH PASSWORD BEFORE SAVING
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  this.password = await bcrypt.hash(this.password, 12);
});

module.exports = mongoose.model("User", userSchema);
