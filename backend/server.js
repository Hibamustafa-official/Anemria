require("dotenv").config();

// ==========================================
// ANEMRIA HUB - BACKEND SERVER
// ==========================================

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");

// Import route files
const authRoutes = require("./community/routes/authRoutes");
const friendRoutes = require("./community/routes/friendRoutes");
const profileRoutes = require("./community/routes/profileRoutes");
const messageRoutes = require("./community/routes/messageRoutes");
const postRoutes = require("./community/routes/postRoutes");
const pollRoutes = require("./community/routes/pollRoutes");

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;

// Allowed frontend origins (Live Server ports + local dev)
const allowedOrigins = [
  "http://127.0.0.1:5500",
  "http://localhost:5500",
  "http://127.0.0.1:3000",
  "http://localhost:3000"
];

// ==========================================
// CHECK ROUTE IMPORTS
// ==========================================

const routes = {
  authRoutes,
  friendRoutes,
  profileRoutes,
  messageRoutes,
  postRoutes,
  pollRoutes
};

for (const [name, route] of Object.entries(routes)) {
  if (typeof route !== "function") {
    throw new Error(
      `${name} is not a valid Express router. Check its module.exports.`
    );
  }
  console.log(`${name} loaded successfully`);
}

// ==========================================
// MIDDLEWARE
// ==========================================

app.use(
  cors({
    origin: function (origin, callback) {
      // Allow requests with no origin (like Postman) or listed origins
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

// ==========================================
// API ROUTES
// ==========================================

app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/friends", friendRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/polls", pollRoutes);

// ==========================================
// HOME & HEALTH ROUTES
// ==========================================

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Welcome to Anemria Backend API!"
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Anemria server is running!",
    database:
      mongoose.connection.readyState === 1 ? "Connected" : "Disconnected"
  });
});

// ==========================================
// SOCKET.IO (Real-time Messaging & Notifications)
// ==========================================

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
    credentials: true
  }
});

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  // User apni userId wale room mein join karta hai
  socket.on("join_user", (userId) => {
    try {
      if (userId) {
        socket.join(String(userId));
      }
    } catch (err) {
      console.error("join_user error:", err.message);
    }
  });

  // Jab message REST route se save ho jaye, tab receiver ko live notify karein
  socket.on("private_message_sent", (payload) => {
    try {
      if (!payload || !payload.receiverId) return;
      io.to(String(payload.receiverId)).emit("new_private_message", payload);
    } catch (err) {
      console.error("private_message_sent socket error:", err.message);
    }
  });

  // Jab friend request bheji jaye, tab receiver ko live notification bhejein
  socket.on("friend_request_sent", (payload) => {
    try {
      if (!payload || !payload.receiverId) return;
      io.to(String(payload.receiverId)).emit("new_friend_request", payload);
    } catch (err) {
      console.error("friend_request_sent socket error:", err.message);
    }
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

// ==========================================
// MONGODB CONNECTION & SERVER START
// ==========================================

const startServer = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI is missing from .env");
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing from .env");
    }

    await mongoose.connect(process.env.MONGODB_URI);
    console.log("MongoDB connected successfully!");

    server.listen(PORT, () => {
      console.log(`Anemria server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup error:", error.message);
    process.exit(1);
  }
};

startServer();