import { Router } from "express";
import { createStudentController } from "../controllers/studentController.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorizeRoles } from "../middleware/authorize.js";
import Application from "../models/Application.js";
import SavedOpportunity from "../models/SavedOpportunity.js";
import StudentProfile from "../models/StudentProfile.js";

export function createStudentRouter({
  authenticateMiddleware = authenticate,
  controller = createStudentController({
    StudentProfile,
    SavedOpportunity,
    Application,
  }),
} = {}) {
  const router = Router();
  router.use(authenticateMiddleware, authorizeRoles("student"));
  router.get("/profile", controller.getProfile);
  router.patch("/profile", controller.updateProfile);
  router.get("/dashboard", controller.getDashboard);
  return router;
}

export default createStudentRouter();
