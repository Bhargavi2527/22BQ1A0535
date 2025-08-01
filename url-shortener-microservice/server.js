const express = require("express")
const mongoose = require("mongoose")
const path = require("path")
const shortid = require("shortid") // For generating short codes
const bodyParser = require("body-parser") // For parsing request bodies
const cors = require("cors") // For enabling Cross-Origin Resource Sharing

const app = express()
const PORT = process.env.PORT || 3001 // Using a different port for the microservice
// UPDATED: Using local MongoDB URI for 'affordmed_project' database
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/affordmed_project" // Changed to local URI

// Middleware
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(bodyParser.json()) // Use body-parser for JSON request bodies
app.use(cors()) // Enable CORS for all origins (adjust as needed for production)
app.use(express.static(path.join(__dirname, "public"))) // Serve static files from 'public' directory

// MongoDB connection
mongoose
  .connect(MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("MongoDB connected for URL Shortener (using 'affordmed_project' database)"))
  .catch((err) => console.error("MongoDB connection error:", err))

// URL Schema
const urlSchema = new mongoose.Schema({
  originalUrl: {
    type: String,
    required: true,
  },
  shortCode: {
    type: String,
    required: true,
    unique: true,
  },
  clicks: {
    type: Number,
    default: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  expiryDate: {
    type: Date,
    required: false, // Optional expiry
  },
  source: {
    type: String,
    required: false, // Optional source
  },
})

const ShortUrl = mongoose.model("ShortUrl", urlSchema)

// API Endpoint to create a shortened URL
app.post("/api/shorten", async (req, res) => {
  // Renamed parameters to match screenshot: url, short, expiry
  const { url, short, expiry, source } = req.body

  if (!url) {
    return res.status(400).json({ error: "Long URL is required" })
  }

  // Basic URL validation (can be enhanced)
  const urlRegex = /^(ftp|http|https):\/\/[^ "]+$/
  if (!urlRegex.test(url)) {
    return res.status(400).json({ error: "Invalid URL format" })
  }

  try {
    let shortCodeToUse = shortid.generate()
    if (short) {
      const existingCustomUrl = await ShortUrl.findOne({ shortCode: short })
      if (existingCustomUrl) {
        return res.status(409).json({ error: "Custom short code already in use" })
      }
      shortCodeToUse = short
    }

    let expiryDate = null
    if (expiry) {
      // Assuming expiry is in minutes as per previous understanding
      expiryDate = new Date(Date.now() + expiry * 60 * 1000)
    }

    const newUrl = new ShortUrl({
      originalUrl: url,
      shortCode: shortCodeToUse,
      expiryDate: expiryDate,
      source: source,
    })

    await newUrl.save()

    // Renamed response key to match screenshot: short_url
    res.json({ short_url: `${req.protocol}://${req.get("host")}:${PORT}/${newUrl.shortCode}` })
  } catch (error) {
    console.error("Error shortening URL:", error)
    res.status(500).json({ error: "Server error" })
  }
})

// API Endpoint to redirect from shortened URL to original URL
app.get("/:shortCode", async (req, res) => {
  const { shortCode } = req.params

  try {
    const url = await ShortUrl.findOne({ shortCode })

    if (url) {
      if (url.expiryDate && url.expiryDate < new Date()) {
        // URL has expired
        return res.status(404).sendFile(path.join(__dirname, "public", "404.html"))
      }
      // Increment click count
      url.clicks++
      await url.save()
      return res.redirect(url.originalUrl)
    } else {
      return res.status(404).sendFile(path.join(__dirname, "public", "404.html"))
    }
  } catch (error) {
    console.error("Error redirecting URL:", error)
    res.status(500).json({ error: "Server error" })
  }
})

// API Endpoint to get details of a shortened URL (e.g., for analytics)
app.get("/api/shorten/:shortCode/details", async (req, res) => {
  const { shortCode } = req.params
  try {
    const url = await ShortUrl.findOne({ shortCode })
    if (url) {
      // Renamed response keys to match screenshot: original_url, short_url, created_at
      res.json({
        original_url: url.originalUrl,
        short_url: `${req.protocol}://${req.get("host")}:${PORT}/${url.shortCode}`, // Full URL
        clicks: url.clicks,
        created_at: url.createdAt,
        expiryDate: url.expiryDate, // Keeping this as it's a new feature
        source: url.source,
      })
    } else {
      res.status(404).json({ error: "Short URL not found" })
    }
  } catch (error) {
    console.error("Error fetching URL details:", error)
    res.status(500).json({ error: "Server error" })
  }
})

// API Endpoint to get overall URL shortener statistics
app.get("/api/shorten/statistics", async (req, res) => {
  try {
    const totalUrls = await ShortUrl.countDocuments()
    const totalClicks =
      (await ShortUrl.aggregate([{ $group: { _id: null, total: { $sum: "$clicks" } } }]))[0]?.total || 0

    // Optional: breakdown by creation date (example for last 7 days)
    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

    const urlsLast7Days = await ShortUrl.countDocuments({ createdAt: { $gte: sevenDaysAgo } })

    res.json({
      totalUrls,
      totalClicks,
      urlsCreatedLast7Days: urlsLast7Days,
      // Add more statistics as needed
    })
  } catch (error) {
    console.error("Error fetching statistics:", error)
    res.status(500).json({ error: "Server error" })
  }
})

// New API Endpoint to get a list of all shortened URLs with details
app.get("/api/shorten/all-urls", async (req, res) => {
  try {
    const allUrls = await ShortUrl.find({}).sort({ createdAt: -1 }) // Sort by most recent
    const formattedUrls = allUrls.map((url) => ({
      original_url: url.originalUrl,
      short_url: `${req.protocol}://${req.get("host")}:${PORT}/${url.shortCode}`,
      clicks: url.clicks,
      created_at: url.createdAt,
      expiryDate: url.expiryDate,
      source: url.source,
    }))
    res.json(formattedUrls)
  } catch (error) {
    console.error("Error fetching all URLs:", error)
    res.status(500).json({ error: "Server error" })
  }
})

// Serve the main HTML page for the shortener
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"))
})

app.listen(PORT, () => {
  console.log(`URL Shortener Microservice running on port ${PORT}`)
})
