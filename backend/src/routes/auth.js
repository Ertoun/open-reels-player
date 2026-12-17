"use strict";

const express = require("express");
const { HttpError } = require("../services/errors");

function authRouter({ auth, limiter }) {
  const router = express.Router();

  router.post("/login", limiter, (req, res) => {
    const password = req.body?.password;
    if (typeof password !== "string" || !password) {
      throw new HttpError(400, "PASSWORD_REQUIRED", "Password is required.");
    }
    const session = auth.login(password);
    if (!session) throw new HttpError(401, "INVALID_PASSWORD", "Wrong password.");
    res.json({ success: true, ...session });
  });

  return router;
}

module.exports = { authRouter };
