const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    text: {
      type: String,
      required: true,
      trim: true
    },

    isRead: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

// Indexes for faster conversation queries in both directions
messageSchema.index({
  sender: 1,
  receiver: 1,
  createdAt: 1
});

messageSchema.index({
  receiver: 1,
  sender: 1,
  createdAt: 1
});

const Message = mongoose.model("Message", messageSchema);

module.exports = Message;