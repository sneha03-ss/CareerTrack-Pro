import User from "../models/User.js";
import { verifyAccessToken } from "../utils/tokens.js";

export async function authenticate(req, res, next) {
  const authorization = req.get("authorization");
  const [scheme, token, extra] = authorization?.split(" ") || [];

  if (scheme?.toLowerCase() !== "bearer" || !token || extra) {
    return res.status(401).json({
      success: false,
      message: "A valid Bearer token is required.",
    });
  }

  let claims;
  try {
    claims = verifyAccessToken(token);
  } catch (error) {
    const invalidTokenErrors = ["JsonWebTokenError", "TokenExpiredError"];
    if (error instanceof Error && invalidTokenErrors.includes(error.name)) {
      return res.status(401).json({
        success: false,
        message: "The access token is invalid or expired.",
      });
    }
    return next(error);
  }

  if (typeof claims !== "object" || typeof claims.sub !== "string") {
    return res.status(401).json({
      success: false,
      message: "The access token is invalid or expired.",
    });
  }

  try {
    const user = await User.findById(claims.sub).select("_id name email role");
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "The account for this access token no longer exists.",
      });
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    };
    return next();
  } catch (error) {
    return next(error);
  }
}
