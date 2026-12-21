import { Router } from "express";
import { loginRateLimiter } from "../middleware/loginRateLimiter.js";
import {
  getCurrentUser,
  login,
  register,
} from "../controllers/authController.js";
import { authenticate } from "../middleware/authenticate.js";

const router = Router();

router.post("/register", register);
router.post("/login", loginRateLimiter, login);
router.get("/me", authenticate, getCurrentUser);

export default router;
