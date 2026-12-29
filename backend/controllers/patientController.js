
const Patient = require("../models/Patient");

// Register a patient
exports.createPatient = async (req, res) => {
  try {
    const { patientId, name, bedNumber, ward } = req.body;

    if (!patientId || !name || !bedNumber) {
      return res.status(400).json({
        success: false,
        message: "Patient ID, name and bed number are required"
      });
    }

    const patient = await Patient.create({
      patientId,
      name,
      bedNumber,
      ward
    });

    res.status(201).json({
      success: true,
      message: "Patient registered successfully",
      data: patient
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Patient ID already exists"
      });
    }

    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get all patients
exports.getPatients = async (req, res) => {
  try {
    const patients = await Patient.find().sort({ createdAt: -1 });

    res.json({
      success: true,
      count: patients.length,
      data: patients
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get one patient
exports.getPatientById = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient not found"
      });
    }

    res.json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Invalid patient ID"
    });
  }
};

// Update patient
exports.updatePatient = async (req, res) => {
  try {
    const allowedFields = ["patientId", "name", "bedNumber", "ward", "status"];
    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update"
      });
    }

    const patient = await Patient.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient not found"
      });
    }

    res.json({
      success: true,
      message: "Patient updated successfully",
      data: patient
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.code === 11000
        ? "Patient ID already exists"
        : error.message
    });
  }
};

// Delete patient
exports.deletePatient = async (req, res) => {
  try {
    const patient = await Patient.findByIdAndDelete(req.params.id);

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient not found"
      });
    }

    res.json({
      success: true,
      message: "Patient deleted successfully"
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Invalid patient ID"
    });
  }
};
