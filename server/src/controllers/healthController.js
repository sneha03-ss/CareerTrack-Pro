import mongoose from "mongoose";

export function getHealth(req, res) {
  const databaseStates = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };

  res.status(200).json({
    status: "ok",
    service: "careertrack-pro-api",
    database: databaseStates[mongoose.connection.readyState] || "unknown",
  });
}

