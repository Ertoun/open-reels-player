"use strict";

const crypto = require("crypto");
const mongoose = require("mongoose");

// Collection and field names match the data already in MongoDB Atlas.
const toJSON = {
  versionKey: false,
  transform: (_doc, ret) => {
    delete ret._id;
    return ret;
  },
};

// Stored copy of the video (see services/ingest.js).
const mediaSchema = new mongoose.Schema(
  {
    status: { type: String, enum: ["none", "processing", "ready", "failed"], default: "none" },
    key: String,
    thumbKey: String,
    sourceUrl: String,
    size: Number,
    width: Number,
    height: Number,
    duration: Number,
    error: String,
    message: String,
    updatedAt: Date,
  },
  { _id: false },
);

const videoSchema = new mongoose.Schema(
  {
    id: { type: String, default: () => crypto.randomUUID(), index: true },
    title: { type: String, required: true },
    url: { type: String, required: true },
    tags: { type: String, default: "" },
    addedAt: { type: Date, default: Date.now },
    media: { type: mediaSchema, default: undefined },
  },
  { toJSON },
);

const submissionSchema = new mongoose.Schema(
  {
    id: { type: String, default: () => crypto.randomUUID(), index: true },
    title: { type: String, required: true },
    url: { type: String, required: true },
    tags: { type: String, default: "" },
    submittedAt: { type: Date, default: Date.now },
  },
  { toJSON },
);

function createMongoStore({ uri, log = console }) {
  const conn = mongoose.createConnection();
  const Video = conn.model("Video", videoSchema);
  const Submission = conn.model("Submission", submissionSchema);
  const json = (doc) => (doc ? doc.toJSON() : null);

  return {
    kind: "mongo",
    async connect() {
      await conn.openUri(uri, { serverSelectionTimeoutMS: 10_000 });
      log.info("[store] Connected to MongoDB");
    },
    status: () => (conn.readyState === 1 ? "connected" : "disconnected"),

    async listVideos() {
      return (await Video.find().sort({ addedAt: -1 })).map(json);
    },
    async getVideo(id) {
      return json(await Video.findOne({ id }));
    },
    async findVideoByUrl(url) {
      return json(await Video.findOne({ url }));
    },
    async createVideo(data) {
      return json(await Video.create(data));
    },
    async updateVideo(id, data) {
      return json(await Video.findOneAndUpdate({ id }, { $set: data }, { returnDocument: "after", runValidators: true }));
    },
    async deleteVideo(id) {
      return (await Video.deleteOne({ id })).deletedCount > 0;
    },

    async listSubmissions() {
      return (await Submission.find().sort({ submittedAt: -1 })).map(json);
    },
    async findSubmissionByUrl(url) {
      return json(await Submission.findOne({ url }));
    },
    async createSubmission(data) {
      return json(await Submission.create(data));
    },
    async deleteSubmission(id) {
      return (await Submission.deleteOne({ id })).deletedCount > 0;
    },
    async approveSubmission(id) {
      const sub = await Submission.findOne({ id });
      if (!sub) return null;
      // Create first, then delete: a failure never loses the submission.
      const video = await Video.create({ id: sub.id, title: sub.title, url: sub.url, tags: sub.tags });
      await Submission.deleteOne({ id });
      return json(video);
    },
  };
}

module.exports = { createMongoStore };
