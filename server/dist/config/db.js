"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectDB = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const dns_1 = __importDefault(require("dns"));
// Set public DNS servers to resolve MongoDB Atlas SRV records, especially in restricted networks
try {
    dns_1.default.setServers(['8.8.8.8', '8.8.4.4']);
}
catch (error) {
    console.warn('Unable to set custom DNS resolvers:', error);
}
// This function attempts to connect to MongoDB Atlas using the URI from .env
const connectDB = async () => {
    try {
        const mongoUri = process.env.MONGODB_URI;
        // Fail fast and clearly if the .env value is missing — better than a confusing crash later
        if (!mongoUri) {
            throw new Error('MONGODB_URI is not defined in .env');
        }
        await mongoose_1.default.connect(mongoUri);
        console.log('MongoDB connected successfully');
    }
    catch (error) {
        console.error('MongoDB connection failed:', error);
        // Stop the whole app if we can't connect to the database — 
        // there's no point running an API that can't reach its data
        process.exit(1);
    }
};
exports.connectDB = connectDB;
