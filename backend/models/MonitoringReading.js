
const mongoose = require("mongoose");

const monitoringReadingSchema = new mongoose.Schema(
  {
    patientId: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      index: true,
    },

    fluidLevel: {
      type: Number,
      required: true,
      min: 0,
    },

    fluidPercentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    dripRate: {
      type: Number,
      required: true,
      min: 0,
    },

    estimatedMinutes: {
      type: Number,
      default: null,
      min: 0,
    },

    source: {
      type: String,
      enum: ["simulation", "sensor"],
      default: "simulation",
    },
  },
  {
    timestamps: true,
  }
);

monitoringReadingSchema.index({ patientId: 1, createdAt: -1 });

module.exports = mongoose.model(
  "MonitoringReading",
  monitoringReadingSchema
);
