const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const sendEmail = require("../utils/sendEmail");

const OTP_TTL_MS = 10 * 60 * 1000;

const generateOtp = () => String(crypto.randomInt(100000, 999999));

const hashOtp = (code) =>
  crypto.createHash("sha256").update(String(code)).digest("hex");

const signToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "7d" });

const formatUser = (user) => ({
  id: user._id,
  username: user.username,
  email: user.email,
  isEmailVerified: Boolean(user.isEmailVerified),
  profilePicture: user.profilePicture || "",
  bio: user.bio || ""
});

const sendVerificationCodeEmail = async (user, code) => {
  await sendEmail({
    to: user.email,
    subject: "Verify your email for Anemria",
    text: `Hi ${user.username}, your Anemria verification code is ${code}. It expires in 10 minutes.`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6;">
        <h2>Anemria — Email Verification</h2>
        <p>Hi <b>${user.username}</b>,</p>
        <p>Enter this 6-digit code to verify your email address:</p>
        <p style="font-size: 24px; font-weight: bold; letter-spacing: 6px;">${code}</p>
        <p>This code expires in 10 minutes.</p>
      </div>
    `
  });
};

// REGISTER (creates/updates unverified account & sends 6-digit OTP)
const register = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Username, email and password are required"
      });
    }

    const cleanUsername = String(username).trim();
    const cleanEmail = String(email).trim().toLowerCase();

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(cleanUsername)) {
      return res.status(400).json({
        success: false,
        message: "Username must be 3 to 20 letters, numbers, or underscores"
      });
    }

    if (String(password).length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters"
      });
    }

    const existingEmailUser = await User.findOne({ email: cleanEmail });
    const existingNameUser = await User.findOne({ username: cleanUsername });

    if (existingEmailUser && existingEmailUser.isEmailVerified) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists. Please log in."
      });
    }

    if (
      existingNameUser &&
      (!existingEmailUser || String(existingNameUser._id) !== String(existingEmailUser._id))
    ) {
      return res.status(409).json({
        success: false,
        message: "Username is already taken"
      });
    }

    const otp = generateOtp();
    const otpHash = hashOtp(otp);
    const otpExpires = new Date(Date.now() + OTP_TTL_MS);
    const hashedPassword = await bcrypt.hash(String(password), 12);

    let user;
    if (existingEmailUser && !existingEmailUser.isEmailVerified) {
      existingEmailUser.username = cleanUsername;
      existingEmailUser.password = hashedPassword;
      existingEmailUser.verifyOtpHash = otpHash;
      existingEmailUser.verifyOtpExpires = otpExpires;
      user = await existingEmailUser.save();
    } else {
      user = await User.create({
        username: cleanUsername,
        email: cleanEmail,
        password: hashedPassword,
        isEmailVerified: false,
        verifyOtpHash: otpHash,
        verifyOtpExpires: otpExpires
      });
    }

    try {
      await sendVerificationCodeEmail(user, otp);
    } catch (mailError) {
      console.error("Verification OTP email error:", mailError.message);
      return res.status(502).json({
        success: false,
        message: "Could not send verification email. Check EMAIL_USER and EMAIL_PASS in .env."
      });
    }

    return res.status(201).json({
      success: true,
      requiresVerification: true,
      email: user.email,
      message: "Verification code sent to your email. Enter it to complete sign up."
    });
  } catch (error) {
    console.error("Register error:", error);
    return res.status(500).json({
      success: false,
      message: "Registration failed"
    });
  }
};

// VERIFY EMAIL OTP
const verifyEmailOtp = async (req, res) => {
  try {
    const { email, code } = req.body;
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanCode = String(code || "").trim();

    if (!cleanEmail || !cleanCode) {
      return res.status(400).json({
        success: false,
        message: "Email and 6-digit verification code are required"
      });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found. Please sign up first."
      });
    }

    if (user.isEmailVerified) {
      const token = signToken(user._id);
      return res.json({
        success: true,
        message: "Email already verified",
        token,
        user: formatUser(user)
      });
    }

    if (
      !user.verifyOtpHash ||
      !user.verifyOtpExpires ||
      user.verifyOtpExpires.getTime() < Date.now()
    ) {
      return res.status(400).json({
        success: false,
        message: "Verification code has expired. Click Resend code."
      });
    }

    if (hashOtp(cleanCode) !== user.verifyOtpHash) {
      return res.status(400).json({
        success: false,
        message: "Invalid verification code"
      });
    }

    user.isEmailVerified = true;
    user.verifyOtpHash = null;
    user.verifyOtpExpires = null;
    await user.save();

    sendEmail({
      to: user.email,
      subject: "Welcome to Anemria!",
      text: `Hi ${user.username}, your email is verified and your Anemria account is active.`,
      html: `<div style="font-family: Arial, sans-serif; line-height: 1.6;"><h2>Welcome to Anemria, ${user.username}!</h2><p>Your email is now verified.</p></div>`
    }).catch((err) => console.error("Welcome email error:", err.message));

    const token = signToken(user._id);
    return res.json({
      success: true,
      message: "Email verified! Account is active.",
      token,
      user: formatUser(user)
    });
  } catch (error) {
    console.error("Verify OTP error:", error);
    return res.status(500).json({
      success: false,
      message: "Verification failed"
    });
  }
};

// RESEND VERIFICATION OTP
const resendVerificationOtp = async (req, res) => {
  try {
    const cleanEmail = String((req.body && req.body.email) || "").trim().toLowerCase();
    if (!cleanEmail) {
      return res.status(400).json({ success: false, message: "Email is required" });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(404).json({ success: false, message: "Account not found" });
    }
    if (user.isEmailVerified) {
      return res.status(400).json({ success: false, message: "Email is already verified" });
    }

    const otp = generateOtp();
    user.verifyOtpHash = hashOtp(otp);
    user.verifyOtpExpires = new Date(Date.now() + OTP_TTL_MS);
    await user.save();

    await sendVerificationCodeEmail(user, otp);

    return res.json({
      success: true,
      message: "A new verification code has been sent to your email."
    });
  } catch (error) {
    console.error("Resend OTP error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not resend verification code"
    });
  }
};

// LOGIN (strict email + password + verified email check)
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required"
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "No account found with this email. Please sign up first."
      });
    }

    if (!user.isEmailVerified) {
      return res.status(403).json({
        success: false,
        needsVerification: true,
        email: user.email,
        message: "Please verify your email with the 6-digit code before logging in."
      });
    }

    const isMatch = await bcrypt.compare(String(password), user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    const token = signToken(user._id);
    return res.json({
      success: true,
      message: "Login successful",
      token,
      user: formatUser(user)
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({
      success: false,
      message: "Login failed"
    });
  }
};

// FORGOT PASSWORD (send reset OTP to verified account email)
const forgotPassword = async (req, res) => {
  try {
    const cleanEmail = String((req.body && req.body.email) || "").trim().toLowerCase();
    if (!cleanEmail) {
      return res.status(400).json({
        success: false,
        message: "Please enter your registered email"
      });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "No account found with this email"
      });
    }

    const otp = generateOtp();
    user.resetOtpHash = hashOtp(otp);
    user.resetOtpExpires = new Date(Date.now() + OTP_TTL_MS);
    await user.save();

    await sendEmail({
      to: user.email,
      subject: "Reset your Anemria password",
      text: `Hi ${user.username}, your password reset code is ${otp}. It expires in 10 minutes.`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6;">
          <h2>Anemria — Password Reset</h2>
          <p>Hi <b>${user.username}</b>,</p>
          <p>Use this 6-digit code to reset your password:</p>
          <p style="font-size: 24px; font-weight: bold; letter-spacing: 6px;">${otp}</p>
          <p>This code expires in 10 minutes.</p>
        </div>
      `
    });

    return res.json({
      success: true,
      message: "Password reset code sent to your email."
    });
  } catch (error) {
    console.error("Forgot password error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not send reset code"
    });
  }
};

// RESET PASSWORD (verify reset OTP & update password)
const resetPassword = async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanCode = String(code || "").trim();

    if (!cleanEmail || !cleanCode || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Email, reset code, and new password are required"
      });
    }

    if (String(newPassword).length < 8) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 8 characters"
      });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found"
      });
    }

    if (
      !user.resetOtpHash ||
      !user.resetOtpExpires ||
      user.resetOtpExpires.getTime() < Date.now()
    ) {
      return res.status(400).json({
        success: false,
        message: "Reset code has expired. Request a new code."
      });
    }

    if (hashOtp(cleanCode) !== user.resetOtpHash) {
      return res.status(400).json({
        success: false,
        message: "Invalid reset code"
      });
    }

    user.password = await bcrypt.hash(String(newPassword), 12);
    user.isEmailVerified = true;
    user.resetOtpHash = null;
    user.resetOtpExpires = null;
    user.verifyOtpHash = null;
    user.verifyOtpExpires = null;
    await user.save();

    return res.json({
      success: true,
      message: "Password updated successfully. You can now log in."
    });
  } catch (error) {
    console.error("Reset password error:", error);
    return res.status(500).json({
      success: false,
      message: "Password reset failed"
    });
  }
};

module.exports = {
  register,
  verifyEmailOtp,
  resendVerificationOtp,
  login,
  forgotPassword,
  resetPassword
};