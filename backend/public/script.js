const API_URL = "http://localhost:5000";
let currentUser = null; // store role, email, name, skills, city, etc.
console.log("Script loaded");

/* =========================================
   UI & NAVIGATION
========================================== */
function showForm(formId) {
  // Hide all sections
  document.querySelectorAll('.form-section').forEach(el => el.classList.add('hidden'));
  // Show target section
  document.getElementById(formId).classList.remove('hidden');
}

function navigate(tabId) {
  // Update sidebar active states
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  const navId = tabId.replace('tab-', 'nav-');
  document.getElementById(navId).classList.add('active');

  // Show correct tab content
  document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));
  document.getElementById(tabId).classList.remove('hidden');

  // Trigger loads based on tab
  if(tabId === 'tab-jobs') fetchJobs();
  if(tabId === 'tab-apps') fetchApplications();
}

function loginSuccess(user) {
  currentUser = user;
  document.getElementById('auth-view').classList.add('hidden');
  document.getElementById('dashboard-view').classList.remove('hidden');
  
  const name = user.name || user.email.split('@')[0];
  document.getElementById('welcomeText').innerText = `Welcome back, ${name}! 👋`;
  document.getElementById('userNameDisplay').innerText = user.role === 'recruiter' ? 'Recruiter' : 'Student';
  
  navigate('tab-jobs');
}

function logout() {
  currentUser = null;
  document.getElementById('dashboard-view').classList.add('hidden');
  document.getElementById('auth-view').classList.remove('hidden');
  showForm('roleSelect');
}

/* =========================================
   AUTHENTICATION
========================================== */
async function registerUser() {
  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value.trim();
  const branch = document.getElementById("branch").value.trim();
  const cgpa = document.getElementById("cgpa").value.trim();
  const skills = document.getElementById("skills").value.trim();
  const city = document.getElementById("city").value.trim();

  if (!name || !email || !password || !branch || !cgpa || !skills || !city) {
    alert("Please fill all fields!");
    return;
  }

  const btnText = document.getElementById("regText");
  const btnLoader = document.getElementById("regLoader");
  
  btnText.classList.add('hidden');
  btnLoader.classList.remove('hidden');

  try {
    const res = await fetch(`${API_URL}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, branch, cgpa, skills, city })
    });

    const msg = await res.text();
    if(res.ok) {
      // Temporarily store email for OTP verification
      sessionStorage.setItem("pendingVerifyEmail", email);
      showForm("otpSection");
    } else {
      alert("Error: " + msg);
    }
  } catch (err) {
    alert("Could not connect to server. Ensure backend is running!");
  } finally {
    btnText.classList.remove('hidden');
    btnLoader.classList.add('hidden');
  }
}

async function verifyOTP() {
  const email = sessionStorage.getItem("pendingVerifyEmail");
  const otp = document.getElementById("otpInput").value.trim();
  const otpMsg = document.getElementById("otpMsg");

  if (!email || otp.length !== 4) {
    otpMsg.innerText = "Please enter the 4 digit OTP";
    otpMsg.classList.remove('hidden');
    return;
  }

  try {
    const res = await fetch(`${API_URL}/verify-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, otp })
    });

    if (res.ok) {
      const data = await res.json();
      sessionStorage.removeItem("pendingVerifyEmail");
      loginSuccess(data.user);
    } else {
      const msg = await res.text();
      otpMsg.innerText = "Error: " + msg;
      otpMsg.classList.remove('hidden');
    }
  } catch (err) {
    otpMsg.innerText = "Server connection error.";
    otpMsg.classList.remove('hidden');
  }
}

async function loginUser() {
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value.trim();

  try {
    const res = await fetch(`${API_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });
    
    if (res.ok) {
      const data = await res.json();
      loginSuccess(data.user);
    } else {
      alert("Invalid credentials. Try again.");
    }
  } catch (err) {
    alert("Connection error.");
  }
}

async function recruiterLogin() {
  const email = document.getElementById("rEmail").value.trim();
  const password = document.getElementById("rPassword").value.trim();

  // Simple mock login for recruiter
  if (email && password) {
    loginSuccess({ email, role: "recruiter", name: "Recruiter" });
  } else {
    alert("Please enter credentials");
  }
}

/* =========================================
   DASHBOARD FEATURES
========================================== */
async function fetchJobs() {
  const list = document.getElementById("jobList");
  list.innerHTML = `<div class="empty-state">Loading...</div>`;

  if(!currentUser) return;

  try {
    const res = await fetch(`${API_URL}/recommend`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ 
        skills: currentUser.skills || "", 
        city: currentUser.city || "",
        cgpa: currentUser.cgpa || 0
      })
    });
    const jobs = await res.json();

    list.innerHTML = "";
    if(jobs.length === 0) {
      list.innerHTML = `<div class="empty-state">No jobs found for your profile yet.</div>`;
      return;
    }

    jobs.forEach(job => {
      list.innerHTML += `
        <div class="job-card">
          <div class="job-card-header">
            <div>
              <div class="job-card-title">${job.title}</div>
              <div class="job-card-company">${job.company} • ${job.city}</div>
            </div>
            <i class="fa-solid fa-bookmark" style="color:var(--border)"></i>
          </div>
          <div class="job-badges">
            <span class="badge primary-bg">${job.skill}</span>
            <span class="badge">Full-time</span>
          </div>
          <button class="primary-btn w-100" onclick="applyJob(${job.id})">1-Click Apply</button>
        </div>
      `;
    });
  } catch (err) {
    list.innerHTML = `<div class="empty-state error-text">Could not fetch jobs. Check backend.</div>`;
  }
}

async function applyJob(jobId) {
  if(!currentUser) return;
  
  try {
    const res = await fetch(`${API_URL}/apply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId, email: currentUser.email })
    });
    
    if(res.ok) {
      alert("Successfully applied!");
    } else {
      const text = await res.text();
      alert("Notice: " + text);
    }
  } catch (err) {
    alert("Error applying to job.");
  }
}

async function fetchApplications() {
  const list = document.getElementById("appsList");
  
  if(!currentUser) return;

  try {
    const res = await fetch(`${API_URL}/applications/${currentUser.email}`);
    const apps = await res.json();

    if(apps.length === 0) {
      list.innerHTML = `<div class="empty-state">No applications found. Apply to some jobs first!</div>`;
      return;
    }

    let rows = apps.map(app => `
      <tr>
        <td><strong>${app.jobTitle}</strong><br><small style="color:var(--text-muted)">${app.company}</small></td>
        <td>${new Date(app.date).toLocaleDateString()}</td>
        <td><span class="status-badge status-review">${app.status}</span></td>
      </tr>
    `).join("");

    list.innerHTML = `
      <table class="app-table">
        <thead>
          <tr>
            <th>Job Role / Company</th>
            <th>Date Applied</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    `;
  } catch (err) {
    list.innerHTML = `<div class="empty-state error-text">Error fetching applications.</div>`;
  }
}

function saveResume() {
  alert("Resume saved successfully! Your profile is updated.");
}

/* =========================================
   AI ASSISTANT
========================================== */
function handleAIEnter(e) {
  if (e.key === 'Enter') {
    askAI();
  }
}

async function askAI() {
  const inputEl = document.getElementById("aiInput");
  const chatbox = document.getElementById("aiChatbox");
  const q = inputEl.value.trim();

  if(!q) return;

  // Add User Message
  chatbox.innerHTML += `<div class="chat-bubble user">${q}</div>`;
  inputEl.value = "";
  chatbox.scrollTop = chatbox.scrollHeight;

  // Show a typing indicator
  const typingId = "typing-" + Date.now();
  chatbox.innerHTML += `<div id="${typingId}" class="chat-bubble ai">Thinking...</div>`;
  chatbox.scrollTop = chatbox.scrollHeight;

  try {
    const res = await fetch('http://localhost:5000/api/chat', {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: q })
    });

    const data = await res.json();
    
    // Remove typing indicator and add final response
    document.getElementById(typingId).remove();
    
    // Format the response text so newlines become <br> and bold markdown becomes <strong>
    const formattedResponse = data.answer
      .replace(/\\n/g, '<br>')
      .replace(/\\*\\*(.*?)\\*\\*/g, '<strong>$1</strong>');
      
    chatbox.innerHTML += `<div class="chat-bubble ai">${formattedResponse}</div>`;
    chatbox.scrollTop = chatbox.scrollHeight;
  } catch (error) {
    document.getElementById(typingId).remove();
    chatbox.innerHTML += `<div class="chat-bubble ai" style="color:red;">Error connecting to the AI brain.</div>`;
    chatbox.scrollTop = chatbox.scrollHeight;
  }
}