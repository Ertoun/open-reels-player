"use strict";

/** An error that maps to an HTTP status and a stable machine-readable code. */
class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

module.exports = { HttpError };
