import { Router } from "express";
import { createStudentController } from "../controllers/studentController.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorizeRoles } from "../middleware/authorize.js";
import Application from "../models/Application.js";
import Opportunity from "../models/Opportunity.js";
import SavedOpportunity from "../models/SavedOpportunity.js";
import StudentProfile from "../models/StudentProfile.js";

export function createStudentRouter({
  authenticateMiddleware = authenticate,
  controller = createStudentController({
    StudentProfile,
    SavedOpportunity,
    Application,
    OpportunityModel: Opportunity,
  }),
} = {}) {
  const router = Router();
  router.use(authenticateMiddleware, authorizeRoles("student"));
  router.get("/profile", controller.getProfile);
  router.patch("/profile", controller.updateProfile);
  router.get("/dashboard", controller.getDashboard);
  router.get("/opportunities", controller.listOpportunities);
  router.get("/opportunities/:id", controller.getOpportunity);
  router.post("/opportunities/:id/applications", controller.applyToOpportunity);
  router.get("/applications", controller.listApplications);
  return router;
}

export default createStudentRouter();
