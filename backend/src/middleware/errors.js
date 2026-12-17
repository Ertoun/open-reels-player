"use strict";

const { HttpError } = require("../services/errors");

function notFound(req, _res, next) {
  next(new HttpError(404, "NOT_FOUND", `No route for ${req.method} ${req.path}`));
}

function errorHandler(log) {
  return (err, req, res, _next) => {
    if (err.type === "entity.parse.failed") {
      err = new HttpError(400, "INVALID_JSON", "Request body is not valid JSON.");
    } else if (err.type === "entity.too.large") {
      err = new HttpError(413, "BODY_TOO_LARGE", "Request body is too large.");
    }
    const status = err instanceof HttpError ? err.status : 500;
    if (!(err instanceof HttpError)) log.error(`[error] ${req.method} ${req.originalUrl}:`, err);
    else if (status >= 500) log.warn(`[error] ${req.method} ${req.path} -> ${status} ${err.code}`);
    if (res.headersSent) return res.destroy();
    res.status(status).json({
      error: err instanceof HttpError ? err.code : "INTERNAL_ERROR",
      message: err instanceof HttpError ? err.message : "Something went wrong.",
    });
  };
}

module.exports = { notFound, errorHandler };
