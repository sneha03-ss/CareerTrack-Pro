import dotenv from "dotenv";
import app from "./app.js";
import { connectDatabase } from "./config/db.js";

dotenv.config();

const port = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      throw new Error(
        "JWT_SECRET must be configured with at least 32 characters."
      );
    }

    await connectDatabase(process.env.MONGO_URI);
    app.listen(port, () => {
      console.log(`CareerTrack Pro API listening on port ${port}`);
    });
  } catch (error) {
    console.error(`Database startup failed: ${error.message}`);
    process.exitCode = 1;
  }
}

startServer();
