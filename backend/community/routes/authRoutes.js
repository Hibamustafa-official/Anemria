const express = require("express");
const router = express.Router();

const {
  register,
  verifyEmailOtp,
  resendVerificationOtp,
  login,
  forgotPassword,
  resetPassword
} = require("../controllers/authController");

router.post("/register", register);
router.post("/verify-otp", verifyEmailOtp);
router.post("/resend-otp", resendVerificationOtp);
router.post("/login", login);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);

module.exports = router;