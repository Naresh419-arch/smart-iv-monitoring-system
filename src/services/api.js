
import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json",
  },
});

export const getPatients = async () => {
  const response = await api.get("/patients");
  return response.data;
};

export const createPatient = async (patientData) => {
  const response = await api.post("/patients", patientData);
  return response.data;
};

export const updatePatientRecord = async (id, patientData) => {
  const response = await api.put(`/patients/${id}`, patientData);
  return response.data;
};

export const deletePatientRecord = async (id) => {
  const response = await api.delete(`/patients/${id}`);
  return response.data;
};


export const saveMonitoringReading = async (readingData) => {
  const response = await api.post("/monitoring", readingData);
  return response.data;
};

export const getMonitoringHistory = async (patientId) => {
  const response = await api.get(`/monitoring/${patientId}`);
  return response.data;
};

export default api;
