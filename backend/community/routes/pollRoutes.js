const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
  createPoll,
  getPolls,
  getPollById,
  votePoll,
  deletePoll
} = require("../controllers/pollController");

// Public read routes (guest visitors can view polls)
router.get("/", getPolls);
router.get("/:pollId", getPollById);

// Protected write/vote/delete routes (login required)
router.post("/", authMiddleware, createPoll);
router.post("/:pollId/vote", authMiddleware, votePoll);
router.delete("/:pollId", authMiddleware, deletePoll);

module.exports = router;