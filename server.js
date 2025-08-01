const express = require("express")
const mongoose = require("mongoose")
const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const path = require("path")
const cookieParser = require("cookie-parser")

const app = express()
const PORT = process.env.PORT || 3000
const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key"
// UPDATED: Using local MongoDB URI for 'affordmed_project' database
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/affordmed_project" // Changed to local URI

// Middleware
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(cookieParser())
app.use(express.static("public"))

// MongoDB connection
mongoose
  .connect(MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("MongoDB connected for Doctor/Patient System (using 'affordmed_project' database)"))
  .catch((err) => console.error("MongoDB connection error for Doctor/Patient System:", err))

// User Schema
const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ["doctor", "patient"], required: true },
  phone: String,
  specialization: String, // for doctors
  dateOfBirth: Date, // for patients
  address: String,
  createdAt: { type: Date, default: Date.now },
})

const User = mongoose.model("User", userSchema)

// Appointment Schema
const appointmentSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  date: { type: Date, required: true },
  time: { type: String, required: true },
  status: { type: String, enum: ["scheduled", "completed", "cancelled"], default: "scheduled" },
  notes: String,
  createdAt: { type: Date, default: Date.now },
})

const Appointment = mongoose.model("Appointment", appointmentSchema)

// Medical Record Schema
const medicalRecordSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment" },
  diagnosis: String,
  prescription: String,
  notes: String,
  date: { type: Date, default: Date.now },
})

const MedicalRecord = mongoose.model("MedicalRecord", medicalRecordSchema)

// Authentication middleware
const authenticateToken = (req, res, next) => {
  const token = req.cookies.token

  if (!token) {
    return res.redirect("/login.html")
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.redirect("/login.html")
    }
    req.user = user
    next()
  })
}

// Routes
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"))
})

// Authentication routes
app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password, role, phone, specialization, dateOfBirth, address } = req.body

    const existingUser = await User.findOne({ email })
    if (existingUser) {
      return res.status(400).json({ error: "User already exists" })
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const user = new User({
      name,
      email,
      password: hashedPassword,
      role,
      phone,
      specialization,
      dateOfBirth,
      address,
    })

    await user.save()
    res.json({ message: "User registered successfully" })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body

    const user = await User.findOne({ email })
    if (!user) {
      return res.status(400).json({ error: "Invalid credentials" })
    }

    const isValidPassword = await bcrypt.compare(password, user.password)
    if (!isValidPassword) {
      return res.status(400).json({ error: "Invalid credentials" })
    }

    const token = jwt.sign({ userId: user._id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: "24h" })

    res.cookie("token", token, { httpOnly: true, maxAge: 24 * 60 * 60 * 1000 })
    res.json({
      message: "Login successful",
      role: user.role,
      redirectUrl: user.role === "doctor" ? "/doctor-dashboard.html" : "/patient-dashboard.html",
    })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

app.post("/api/logout", (req, res) => {
  res.clearCookie("token")
  res.json({ message: "Logged out successfully" })
})

// User info route
app.get("/api/user", authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select("-password")
    res.json(user)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Doctor routes
app.get("/api/doctors", async (req, res) => {
  try {
    const doctors = await User.find({ role: "doctor" }).select("-password")
    res.json(doctors)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

app.get("/api/doctor/patients", authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== "doctor") {
      return res.status(403).json({ error: "Access denied" })
    }

    const appointments = await Appointment.find({ doctorId: req.user.userId })
      .populate("patientId", "name email phone")
      .distinct("patientId")

    res.json(appointments)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Appointment routes
app.post("/api/appointments", authenticateToken, async (req, res) => {
  try {
    const { doctorId, date, time, notes } = req.body

    const appointment = new Appointment({
      patientId: req.user.userId,
      doctorId,
      date,
      time,
      notes,
    })

    await appointment.save()
    res.json({ message: "Appointment booked successfully" })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

app.get("/api/appointments", authenticateToken, async (req, res) => {
  try {
    const query = {}

    if (req.user.role === "patient") {
      query.patientId = req.user.userId
    } else if (req.user.role === "doctor") {
      query.doctorId = req.user.userId
    }

    const appointments = await Appointment.find(query)
      .populate("patientId", "name email phone")
      .populate("doctorId", "name specialization")
      .sort({ date: 1 })

    res.json(appointments)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

app.put("/api/appointments/:id", authenticateToken, async (req, res) => {
  try {
    const { status } = req.body

    await Appointment.findByIdAndUpdate(req.params.id, { status })
    res.json({ message: "Appointment updated successfully" })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Medical records routes
app.post("/api/medical-records", authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== "doctor") {
      return res.status(403).json({ error: "Access denied" })
    }

    const { patientId, appointmentId, diagnosis, prescription, notes } = req.body

    const record = new MedicalRecord({
      patientId,
      doctorId: req.user.userId,
      appointmentId,
      diagnosis,
      prescription,
      notes,
    })

    await record.save()
    res.json({ message: "Medical record created successfully" })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

app.get("/api/medical-records", authenticateToken, async (req, res) => {
  try {
    const query = {}

    if (req.user.role === "patient") {
      query.patientId = req.user.userId
    } else if (req.user.role === "doctor") {
      const { patientId } = req.query
      if (patientId) {
        query.patientId = patientId
      } else {
        query.doctorId = req.user.userId
      }
    }

    const records = await MedicalRecord.find(query)
      .populate("patientId", "name email")
      .populate("doctorId", "name specialization")
      .sort({ date: -1 })

    res.json(records)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})
