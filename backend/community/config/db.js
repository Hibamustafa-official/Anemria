const mongoose = require("mongoose");

// Connects to MongoDB using MONGODB_URI from .env
const connectDB = async () => {
    if (!process.env.MONGODB_URI) {
        throw new Error("MONGODB_URI is missing from .env");
    }
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("MongoDB connected successfully!");
};

module.exports = connectDB;
