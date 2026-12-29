
const MonitoringReading = require("../models/MonitoringReading");
const Patient = require("../models/Patient");

// Save a new monitoring reading
exports.createReading = async (req, res) => {
  try {
    const {
      patientId,
      fluidLevel,
      fluidPercentage,
      dripRate,
      estimatedMinutes,
      source,
    } = req.body;

    if (
      !patientId ||
      fluidLevel === undefined ||
      fluidPercentage === undefined ||
      dripRate === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "Patient ID, fluid level, fluid percentage and drip rate are required.",
      });
    }

    const patient = await Patient.findOne({
      patientId: patientId.trim().toUpperCase(),
      status: "active",
    });

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Active patient not found.",
      });
    }

    const reading = await MonitoringReading.create({
      patientId: patient.patientId,
      fluidLevel,
      fluidPercentage,
      dripRate,
      estimatedMinutes:
        estimatedMinutes === undefined || estimatedMinutes === null
          ? null
          : estimatedMinutes,
      source: source || "simulation",
    });

    return res.status(201).json({
      success: true,
      message: "Monitoring reading saved successfully.",
      data: reading,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get monitoring history for one patient
exports.getPatientReadings = async (req, res) => {
  try {
    const patientId = req.params.patientId.trim().toUpperCase();

    const readings = await MonitoringReading.find({ patientId })
      .sort({ createdAt: -1 })
      .limit(100);

    return res.status(200).json({
      success: true,
      count: readings.length,
      data: readings,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
