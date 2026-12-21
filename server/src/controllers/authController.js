import User from "../models/User.js";
import { comparePassword, hashPassword } from "../utils/password.js";
import { createAccessToken } from "../utils/tokens.js";
import {
  validateLoginInput,
  validateRegistrationInput,
} from "../utils/authValidation.js";

let dummyPasswordHash;

export function isDuplicateEmailError(error) {
  return Boolean(
    error?.code === 11000 &&
      error?.keyPattern &&
      Object.prototype.hasOwnProperty.call(error.keyPattern, "email")
  );
}

export function getRegistrationAcknowledgement() {
  return {
    status: 201,
    body: {
      success: true,
      message: "Registration received. Please log in to continue.",
    },
  };
}

async function getDummyPasswordHash() {
  if (!dummyPasswordHash) {
    dummyPasswordHash = await hashPassword(
      "unused-placeholder-password-for-timing-safety"
    );
  }
  return dummyPasswordHash;
}

function sendUserSession(res, user, statusCode = 200) {
  const safeUser = {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };

  return res.status(statusCode).json({
    success: true,
    data: {
      user: safeUser,
      token: createAccessToken(user),
    },
  });
}

export async function register(req, res, next) {
  const validationError = validateRegistrationInput(req.body);
  if (validationError) {
    return res.status(400).json({ success: false, message: validationError });
  }

  const name = req.body.name.trim();
  const email = req.body.email.trim().toLowerCase();

  try {
    const passwordHash = await hashPassword(req.body.password);
    await User.create({
      name,
      email,
      passwordHash,
      role: req.body.role,
    });

    const acknowledgement = getRegistrationAcknowledgement();
    return res.status(acknowledgement.status).json(acknowledgement.body);
  } catch (error) {
    if (isDuplicateEmailError(error)) {
      const acknowledgement = getRegistrationAcknowledgement();
      return res.status(acknowledgement.status).json(acknowledgement.body);
    }
    return next(error);
  }
}

export async function login(req, res, next) {
  const validationError = validateLoginInput(req.body);
  if (validationError) {
    return res.status(400).json({ success: false, message: validationError });
  }

  const email = req.body.email.trim().toLowerCase();

  try {
    const user = await User.findOne({ email }).select("+passwordHash");
    const passwordHash = user
      ? user.passwordHash
      : await getDummyPasswordHash();
    const passwordMatches = await comparePassword(
      req.body.password,
      passwordHash
    );

    if (!user || !passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Email or password is incorrect.",
      });
    }

    return sendUserSession(res, user);
  } catch (error) {
    return next(error);
  }
}

export function getCurrentUser(req, res) {
  return res.status(200).json({
    success: true,
    data: { user: req.user },
  });
}
