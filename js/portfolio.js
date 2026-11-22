
import { auth } from "./firebase-config.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

/* =====================================
   ETHIOPIAN CREATIVE HUB
   PORTFOLIO FRONTEND API
===================================== */

const API_BASE_URL = "http://localhost:5000";

const form = document.getElementById("portfolio-form");
const grid = document.getElementById("portfolio-grid");
const message = document.getElementById("portfolio-message");
const accountInput = document.getElementById("account-id");

const saveSkillsButton = document.getElementById("save-skills");
const skillsMessage = document.getElementById("skills-message");

const fileInput = document.getElementById("project-file");
const driveInput = document.getElementById("project-drive-link");

const params = new URLSearchParams(window.location.search);

let currentUser = null;
let authReady = false;

/* =====================================
   INITIAL ACCOUNT
===================================== */

if (accountInput && params.get("account")) {
  accountInput.value = params.get("account");
}

/* =====================================
   AUTHENTICATION
===================================== */

onAuthStateChanged(auth, async user => {
  currentUser = user;
  authReady = true;

  if (user && accountInput?.value.trim()) {
    await loadPortfolio(accountInput.value.trim());
  } else if (!user && grid) {
    grid.textContent = "Please login to view your portfolio.";
  }
});

/* =====================================
   AUTH TOKEN
===================================== */

async function getAuthToken() {
  if (!currentUser) {
    throw new Error("Please login first.");
  }

  return await currentUser.getIdToken();
}

/* =====================================
   API REQUEST
===================================== */

async function apiRequest(endpoint, options = {}) {
  const token = await getAuthToken();

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers || {})
    }
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error("Invalid response from server.");
  }

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Request failed.");
  }

  return result;
}

/* =====================================
   HTML ELEMENT HELPER
===================================== */

function createElement(tag, className, text) {
  const element = document.createElement(tag);

  if (className) {
    element.className = className;
  }

  if (text !== undefined) {
    element.textContent = text;
  }

  return element;
}

/* =====================================
   PROJECT SOURCE TOGGLE
===================================== */

function updateProjectSource() {
  const source = form?.querySelector(
    'input[name="projectSource"]:checked'
  )?.value || "file";

  if (fileInput) {
    fileInput.disabled = source !== "file";
  }

  if (driveInput) {
    driveInput.disabled = source !== "drive";
  }
}

form?.querySelectorAll(
  'input[name="projectSource"]'
).forEach(radio => {
  radio.addEventListener("change", updateProjectSource);
});

updateProjectSource();

/* =====================================
   SAVE CREATOR SKILLS
===================================== */

saveSkillsButton?.addEventListener("click", async event => {
  event.preventDefault();

  if (!currentUser) {
    if (skillsMessage) {
      skillsMessage.textContent = "Please login first.";
    }
    return;
  }

  const accountId = accountInput?.value.trim();

  if (!accountId) {
    skillsMessage.textContent = "Professional Account ID is required.";
    return;
  }

  const skills = Array.from(
    document.querySelectorAll(
      '#creator-skills input[name="skills"]:checked'
    )
  ).map(input => input.value);

  if (!skills.length) {
    skillsMessage.textContent = "Please select at least one skill.";
    return;
  }

  try {
    saveSkillsButton.disabled = true;
    skillsMessage.textContent = "Saving skills...";

    const result = await apiRequest("/api/portfolio/skills", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        accountId,
        skills
      })
    });

    skillsMessage.textContent =
      result.message || "Skills saved successfully.";

  } catch (error) {
    skillsMessage.textContent = error.message;
    console.error("Skills error:", error);

  } finally {
    saveSkillsButton.disabled = false;
  }
});

/* =====================================
   UPLOAD PORTFOLIO PROJECT
===================================== */

form?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentUser) {
    message.textContent = "Please login before uploading.";
    return;
  }

  const accountId = accountInput?.value.trim();

  const title = form.elements.namedItem("title")?.value.trim() || "";

  const category =
    form.elements.namedItem("category")?.value || "";

  const description =
    form.elements.namedItem("description")?.value.trim() || "";

  const source =
    form.querySelector(
      'input[name="projectSource"]:checked'
    )?.value || "file";

  const file = fileInput?.files?.[0];

  const driveLink = driveInput?.value.trim() || "";

  if (!accountId) {
    message.textContent = "Professional Account ID is required.";
    return;
  }

  if (!title) {
    message.textContent = "Please enter a project title.";
    return;
  }

  if (!category) {
    message.textContent = "Please select a project category.";
    return;
  }

  if (source === "file" && !file) {
    message.textContent = "Please select an image or video.";
    return;
  }

  if (source === "file" && file.size > 50 * 1024 * 1024) {
    message.textContent = "Maximum file size is 50 MB.";
    return;
  }

  if (source === "drive" && !driveLink) {
    message.textContent = "Please enter your Google Drive link.";
    return;
  }

  try {
    const submitButton = form.querySelector(
      'button[type="submit"], input[type="submit"]'
    );

    if (submitButton) {
      submitButton.disabled = true;
    }

    message.textContent = "Uploading project...";

    const formData = new FormData();

    formData.append("accountId", accountId);
    formData.append("title", title);
    formData.append("category", category);
    formData.append("description", description);
    formData.append("projectSource", source);

    if (source === "file") {
      formData.append("projectFile", file);
    }

    if (source === "drive") {
      formData.append("driveLink", driveLink);
    }

    const result = await apiRequest("/api/portfolio/upload", {
      method: "POST",
      body: formData
    });

    message.textContent =
      result.message || "Project uploaded successfully.";

    form.reset();

    if (accountInput) {
      accountInput.value = accountId;
    }

    updateProjectSource();

    await loadPortfolio(accountId);

  } catch (error) {
    message.textContent = error.message;
    console.error("Portfolio upload error:", error);

  } finally {
    const submitButton = form.querySelector(
      'button[type="submit"], input[type="submit"]'
    );

    if (submitButton) {
      submitButton.disabled = false;
    }
  }
});

/* =====================================
   DISPLAY PORTFOLIO PROJECT
===================================== */

function createProjectCard(project) {
  const card = createElement("article", "creator-card");

  const heading = createElement(
    "h3",
    "",
    project.title || "Untitled project"
  );

  const category = createElement(
    "p",
    "project-category",
    project.category || ""
  );

  const description = createElement(
    "p",
    "",
    project.description || ""
  );

  card.append(heading, category, description);

  if (project.fileType === "image" && project.fileURL) {
    const image = createElement("img");

    image.src = project.fileURL;
    image.alt = project.title || "Portfolio image";
    image.loading = "lazy";
    image.style.width = "100%";
    image.style.borderRadius = "10px";

    card.append(image);
  }

  else if (project.fileType === "video" && project.fileURL) {
    const video = createElement("video");

    video.src = project.fileURL;
    video.controls = true;
    video.preload = "metadata";
    video.style.width = "100%";
    video.style.borderRadius = "10px";

    card.append(video);
  }

  else if (project.fileType === "drive" && project.fileURL) {
    const link = createElement(
      "a",
      "project-drive-link",
      "View Google Drive Project"
    );

    link.href = project.fileURL;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    card.append(link);
  }

  if (project.createdAt) {
    const date = createElement(
      "small",
      "project-date",
      new Date(project.createdAt).toLocaleDateString()
    );

    card.append(date);
  }

  return card;
}

/* =====================================
   LOAD PORTFOLIO PROJECTS
===================================== */

async function loadPortfolio(accountId) {
  if (!grid) return;

  if (!accountId) {
    grid.textContent =
      "Select a professional account to view projects.";
    return;
  }

  if (!currentUser) {
    grid.textContent = "Please login to view portfolio projects.";
    return;
  }

  try {
    grid.textContent = "Loading portfolio projects...";

    const result = await apiRequest(
      `/api/portfolio?accountId=${encodeURIComponent(accountId)}`
    );

    grid.innerHTML = "";

    const projects = result.projects || [];

    if (!projects.length) {
      grid.textContent = "No projects uploaded yet.";
      return;
    }

    projects.forEach(project => {
      grid.append(createProjectCard(project));
    });

  } catch (error) {
    grid.textContent = error.message;
    console.error("Load portfolio error:", error);
  }
}

/* =====================================
   AUTH READY
===================================== */

if (params.get("account")) {
  // Account is loaded after Firebase confirms authentication.
  // No direct Firestore access is required here.
}
