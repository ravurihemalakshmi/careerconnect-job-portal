const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const nodemailer = require("nodemailer");
const { GoogleGenerativeAI } = require("@google/generative-ai");



const app = express();
app.use(cors());
app.use(bodyParser.json());

let otpStore = {}; // Temporary store for OTPs
let users = []; // Mock database for users
let applications = []; // Mock database for applications

// Initial Jobs Database
let jobs = [
  { id: 1, title: "Frontend Developer", skill: "javascript", city: "hyderabad", company: "TechCorp" },
  { id: 2, title: "Backend Engineer", skill: "node", city: "hyderabad", company: "ServerPro" },
  { id: 3, title: "Data Analyst", skill: "python", city: "bangalore", company: "DataX" },
  { id: 4, title: "UI/UX Designer", skill: "figma", city: "pune", company: "Creative Minds" },
  { id: 5, title: "Full Stack Developer", skill: "javascript", city: "bangalore", company: "GlobalTech" }
];

// Email setup (using the credentials provided by user)
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: "hemalakshmi.ravuri@gmail.com",
    pass: "gvsvofgxrqimqsuy"
  }
});

// ================= AUTHENTICATION =================

// Send OTP
app.post("/register", async (req, res) => {
  const { email, name, password, branch, cgpa, skills, city } = req.body;

  if (!email || !name || !password) {
    return res.status(400).send("Missing mandatory fields.");
  }

  // Check if user already exists
  if (users.find(u => u.email === email)) {
    return res.status(400).send("User already exists. Please login.");
  }

  const otp = Math.floor(1000 + Math.random() * 9000).toString();
  
  // Store user pending details
  otpStore[email] = {
    otp: otp,
    details: { email, name, password, branch, cgpa, skills, city, role: "student" },
    expires: Date.now() + 5 * 60000 // 5 mins expiry
  };

  const mailOptions = {
    from: "hemalakshmi.ravuri@gmail.com", // Assuming this is valid
    to: email,
    subject: "OTP Verification for CareerConnect",
    text: `Your OTP for registration is ${otp}. It is valid for 5 minutes.`
  };

  try {
    await transporter.sendMail(mailOptions);
    res.send("OTP sent to email");
  } catch (err) {
    console.log(err);
    // If mail fails, we might still want to allow proceeding for local dev/testing
    console.log(`[DEV MODE] OTP for ${email} is ${otp}`);
    res.status(500).send("Error sending OTP email, but OTP was generated locally (check server console).");
  }
});

// Verify OTP
app.post("/verify-otp", (req, res) => {
  const { email, otp } = req.body;

  const record = otpStore[email];

  if (record && record.otp === otp && record.expires > Date.now()) {
    // Save to users DB
    users.push(record.details);
    delete otpStore[email]; // clean up
    res.json({ message: "OTP verified", user: record.details });
  } else {
    res.status(400).send("Invalid or expired OTP");
  }
});

// Login
app.post("/login", (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email && u.password === password);
  
  if (user) {
    res.json({ message: "Login successful", user });
  } else {
    res.status(401).send("Invalid email or password");
  }
});

// Recruiter Login Handle (Mock)
app.post("/recruiter-login", (req, res) => {
  const { email, password } = req.body;
  if(email && password) {
    res.json({ message: "Recruiter login successful", user: { email, role: "recruiter" } });
  } else {
    res.status(400).send("Invalid details");
  }
});

// ================= JOBS =================

// Add Job
app.post("/add-job", (req, res) => {
  const { title, skill, city, company } = req.body;
  if(!title || !skill || !city) return res.status(400).send("Invalid job details");
  
  const newJob = {
    id: jobs.length + 1,
    title,
    skill,
    city,
    company: company || "Unknown"
  };
  jobs.push(newJob);
  res.send("Job Added");
});

// Get all Jobs
app.get("/jobs", (req, res) => {
  res.json(jobs);
});

// Get Recommendations
app.post("/recommend", (req, res) => {
  const user = req.body;
  
  if(!user.skills || !user.city) {
    return res.json(jobs); // match all if missing
  }

  const userSkills = user.skills.toLowerCase();
  const userCity = user.city.toLowerCase();

  let recommended = jobs.filter(job => {
    // Recommend if skill matches or city matches
    const matchesSkill = userSkills.includes(job.skill.toLowerCase());
    const matchesCity = userCity === job.city.toLowerCase();
    // CGPA criteria might be strict, keeping it flexible
    const cgpaValid = (!user.cgpa || parseFloat(user.cgpa) >= 6.0);
    
    return cgpaValid && (matchesSkill || matchesCity);
  });

  res.json(recommended.length > 0 ? recommended : jobs); // fallback to all jobs
});

// ================= APPLICATIONS =================

// Apply Job
app.post("/apply", (req, res) => {
  const { jobId, email, date } = req.body;
  
  const existingApply = applications.find(a => a.jobId === jobId && a.email === email);
  if (existingApply) {
    return res.status(400).send("Already applied to this job.");
  }

  applications.push({
    id: applications.length + 1,
    jobId,
    email,
    date: date || new Date().toISOString(),
    status: "Under Review"
  });
  
  res.send("Applied Successfully");
});

// Get User Applications
app.get("/applications/:email", (req, res) => {
  const email = req.params.email;
  const userApps = applications.filter(a => a.email === email);
  
  // Attach job details
  const result = userApps.map(app => {
    const job = jobs.find(j => j.id === app.jobId);
    return { ...app, jobTitle: job ? job.title : "Unknown Job", company: job ? job.company : "Unknown" };
  });

  res.json(result);
});

// ================= AI ASSISTANT =================
// Note: You must replace 'YOUR_GEMINI_API_KEY' with an actual Google Gemini API key
const genAI = new GoogleGenerativeAI("AIzaSyBv9rwW4bnUnHXgCHAx-lIkNT_YErcga18");

app.post("/api/chat", async (req, res) => {
  console.log("CHAT ROUTE HIT");
  const { question } = req.body;
  
  if(!question) return res.status(400).send("No question provided.");

  try {
    console.log("REquest body:",req.body);
    const message=req.body.message;
    console.log("User Message:",message);
    const genAI = new GoogleGenerativeAI(process.env.AIzaSyBv9rwW4bnUnHXgCHAx-lIkNT_YErcga18);
    const prompt = `You are an AI Career Assistant for a job portal called CareerConnect. Answer the student's question concisely in 1-2 paragraphs. Keep the tone professional, encouraging, and helpful. Question: "${question}"`;
    
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const responseText = response.text();
    
    res.json({ answer: responseText });
  } catch (error) {
  console.error("FULL ERROR:", error);
  res.status(500).json({ answer: "ERROR: " + error.message });
}
});


const mongoose = require("mongoose");

require("dotenv").config();



app.use(cors());
app.use(express.json());
const path = require("path");
app.use(express.static(path.join(__dirname, "public")));
console.log(__dirname);
console.log(path.join(__dirname, "../public"));
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});
console.log(process.env.MONGO_URI);

mongoose.connect(process.env.MONGO_URI)
.then(() => console.log("MongoDB connected"))
.catch(err => console.log(err));

app.get("/api/test", (req, res) => {
    res.json({ message: "Backend working" });
});

const PORT = process.env.PORT || 5000;


app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
