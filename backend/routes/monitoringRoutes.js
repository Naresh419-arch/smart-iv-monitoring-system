
const express = require("express");
const router = express.Router();

const {
  createReading,
  getPatientReadings,
} = require("../controllers/monitoringController");

// Save a monitoring reading
router.post("/", createReading);

// Get monitoring history for a patient
router.get("/:patientId", getPatientReadings);

module.exports = router;
