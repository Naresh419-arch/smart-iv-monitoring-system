
const mongoose = require("mongoose");

const patientSchema = new mongoose.Schema(
  {
    patientId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    bedNumber: {
      type: String,
      required: true,
      trim: true
    },
    ward: {
      type: String,
      default: "General",
      trim: true
    },
    status: {
      type: String,
      enum: ["active", "discharged"],
      default: "active"
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Patient", patientSchema);
