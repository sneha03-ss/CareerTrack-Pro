import mongoose from "mongoose";

export async function connectDatabase(mongoUri) {
  if (!mongoUri) {
    throw new Error(
      "MONGO_URI is not configured. Add it to server/.env before starting database-backed features."
    );
  }

  await mongoose.connect(mongoUri);
  return mongoose.connection;
}

