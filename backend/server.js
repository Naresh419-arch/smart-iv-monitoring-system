
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const http = require("http");
const { Server } = require("socket.io");

dotenv.config();

const connectDB = require("./config/database");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5175",
    methods: ["GET", "POST", "PUT", "DELETE"]
  }
});

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Smart IV Backend is running"
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    status: "healthy",
    service: "Smart IV API"
  });
});

// Patient management API

app.use("/api/patients", require("./routes/patientRoutes"));
app.use("/api/monitoring", require("./routes/monitoringRoutes"));

io.on("connection", (socket) => {
  console.log("Dashboard connected:", socket.id);

  socket.on("monitoring:update", (reading) => {
    console.log("Real-time monitoring update received:", reading);

    socket.broadcast.emit("monitoring:update", reading);
  });

  socket.on("disconnect", () => {
    console.log("Dashboard disconnected:", socket.id);
  });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  server.listen(PORT, () => {
    console.log(`Smart IV Backend running on port ${PORT}`);
  });
};

startServer();
