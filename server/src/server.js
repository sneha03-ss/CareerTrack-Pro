import dotenv from "dotenv";
import app from "./app.js";
import { connectDatabase } from "./config/db.js";

dotenv.config();

const port = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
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
