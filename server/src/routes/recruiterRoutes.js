import { Router } from "express";
import { createRecruiterController } from "../controllers/recruiterController.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorizeRoles } from "../middleware/authorize.js";
import CompanyProfile from "../models/CompanyProfile.js";
import Opportunity from "../models/Opportunity.js";
import Application from "../models/Application.js";
import StudentProfile from "../models/StudentProfile.js";

export function createRecruiterRouter({
  authenticateMiddleware = authenticate,
  controller = createRecruiterController({
    CompanyProfile,
    Opportunity,
    Application,
    StudentProfile,
  }),
} = {}) {
  const router = Router();
  router.use(authenticateMiddleware, authorizeRoles("recruiter"));
  router.get("/company", controller.getCompanyProfile);
  router.put("/company", controller.saveCompanyProfile);
  router.get("/dashboard", controller.getDashboard);
  router.get("/opportunities", controller.listOpportunities);
  router.post("/opportunities", controller.createOpportunity);
  router.patch("/opportunities/:id", controller.updateOpportunity);
  router.delete("/opportunities/:id", controller.deleteOpportunity);
  router.get("/applications", controller.listApplications);
  router.patch("/applications/:id/status", controller.updateApplicationStatus);
  return router;
}

export default createRecruiterRouter();
