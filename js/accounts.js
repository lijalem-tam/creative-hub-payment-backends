
"use strict";

import { auth, db } from "./firebase-config.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  addDoc,
  collection,
  getDocs,
  query,
  where,
  limit,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";


/* =========================================
   AUTHENTICATION HELPER
========================================= */

function waitForCurrentUser() {

  return new Promise((resolve, reject) => {

    let unsubscribe = null;

    try {

      unsubscribe = onAuthStateChanged(
        auth,

        (user) => {

          if (unsubscribe) {
            unsubscribe();
          }

          resolve(user);

        },

        (error) => {

          if (unsubscribe) {
            unsubscribe();
          }

          reject(error);

        }
      );

    } catch (error) {

      reject(error);

    }

  });

}


/* =========================================
   CREATE PROFESSIONAL ACCOUNT
========================================= */

const createForm = document.getElementById(
  "create-account-form"
);

if (createForm) {

  createForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const message = document.getElementById("form-message");

    const submitButton = createForm.querySelector(
      'button[type="submit"], input[type="submit"]'
    );

    const originalButtonText = submitButton
      ? submitButton.textContent
      : "";

    try {

      if (message) {
        message.textContent = "Checking your account...";
        message.className = "form-message";
      }

      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "Creating account...";
      }

      // Wait until Firebase authentication is ready.
      const user = await waitForCurrentUser();

      if (!user) {

        if (message) {
          message.textContent = "Please login first.";
          message.className = "form-message error";
        }

        window.location.href = "login.html";
        return;

      }

      const form = new FormData(createForm);

      const profession = String(
        form.get("profession") || ""
      ).trim();

      const displayName = String(
        form.get("displayName") || ""
      ).trim();

      const bio = String(
        form.get("bio") || ""
      ).trim();

      const skillsValue = String(
        form.get("skills") || ""
      );

      const skills = skillsValue
        .split(",")
        .map(skill => skill.trim())
        .filter(Boolean);

      // Basic validation.
      if (!profession || !displayName) {

        if (message) {
          message.textContent =
            "Please enter your profession and display name.";

          message.className = "form-message error";
        }

        return;

      }

      console.log("Creating professional account...");
      console.log("Current UID:", user.uid);
      console.log("Firebase Project:", db.app.options.projectId);

      // Save account to Firestore.
      const accountRef = await addDoc(
        collection(db, "creatorAccounts"),
        {

          ownerId: user.uid,

          profession: profession,

          displayName: displayName,

          bio: bio,

          skills: skills,

          approvalStatus: "pending",

          paymentStatus: "unpaid",

          subscriptionStatus: "inactive",

          isPublic: false,

          createdAt: serverTimestamp()

        }
      );

      // Important debugging information.
      console.log("Professional account created successfully:", {

        accountId: accountRef.id,

        ownerId: user.uid,

        projectId: db.app.options.projectId

      });

      if (message) {

        message.textContent =
          "Professional account created successfully!";

        message.className = "form-message success";

      }

      createForm.reset();

    } catch (error) {

      console.error("Create account error:", error);

      if (message) {

        message.textContent =
          error.message || "Unable to create professional account.";

        message.className = "form-message error";

      }

    } finally {

      if (submitButton) {

        submitButton.disabled = false;

        submitButton.textContent =
          originalButtonText || "Create Account";

      }

    }

  });

}


/* =========================================
   CREATOR DASHBOARD
========================================= */

const accountList = document.getElementById(
  "my-accounts"
);


/* =========================================
   SUBSCRIPTION NAVIGATION
========================================= */

const subscriptionLinks = document.querySelectorAll(
  "#subscription-link, .subscription-link"
);


subscriptionLinks.forEach((subscriptionLink) => {

  subscriptionLink.addEventListener("click", async (event) => {

    event.preventDefault();

    const originalTexts = Array.from(subscriptionLinks).map(
      link => link.textContent
    );

    subscriptionLinks.forEach(link => {

      link.style.pointerEvents = "none";

      link.textContent = "Checking application...";

    });

    try {

      const user = await waitForCurrentUser();

      if (!user) {

        window.location.href = "login.html";
        return;

      }

      console.log(
        "Checking application for UID:",
        user.uid
      );

      const applicationQuery = query(

        collection(db, "applications"),

        where("uid", "==", user.uid),

        limit(1)

      );

      const applicationSnapshot = await getDocs(
        applicationQuery
      );

      if (applicationSnapshot.empty) {

        window.location.href = "create-account.html";
        return;

      }

      const applicationId =
        applicationSnapshot.docs[0].id;

      console.log(
        "Creator application found:",
        applicationId
      );

      window.location.href =
        `pricing.html?applicationId=${encodeURIComponent(applicationId)}`;

    } catch (error) {

      console.error(
        "Subscription navigation error:",
        error
      );

      alert(
        "Unable to find your creator application. Please try again."
      );

      subscriptionLinks.forEach((link, index) => {

        link.style.pointerEvents = "";

        link.textContent =
          originalTexts[index] || "Subscription";

      });

    }

  });

});


/* =========================================
   COPY ACCOUNT ID
========================================= */

async function copyAccountId(accountId, button) {

  try {

    await navigator.clipboard.writeText(accountId);

    const originalText = button.textContent;

    button.textContent = "Copied!";

    button.disabled = true;

    setTimeout(() => {

      button.textContent = originalText;

      button.disabled = false;

    }, 1500);

  } catch (error) {

    console.error(
      "Copy account ID error:",
      error
    );

    alert(
      "Unable to copy Account ID. Please copy it manually."
    );

  }

}


/* =========================================
   LOAD CREATOR DASHBOARD
========================================= */

onAuthStateChanged(auth, async (user) => {

  if (!accountList) {
    return;
  }

  if (!user) {

    window.location.href = "login.html";

    return;

  }

  const welcomeMessage = document.getElementById(
    "welcome-message"
  );

  if (welcomeMessage) {

    welcomeMessage.textContent =
      `Welcome, ${user.email || "Creator"}`;

  }

  try {

    /* =====================================
       FIREBASE DEBUG INFORMATION
    ===================================== */

    console.log("Creator dashboard loaded.");

    console.log("Current authenticated UID:", user.uid);

    console.log(
      "Current Firebase Project:",
      db.app.options.projectId
    );


    /* =====================================
       GET CREATOR ACCOUNTS
    ===================================== */

    const accountQuery = query(

      collection(db, "creatorAccounts"),

      where("ownerId", "==", user.uid)

    );

    const snapshot = await getDocs(accountQuery);


    /* =====================================
       DEBUG QUERY RESULTS
    ===================================== */

    console.log(
      "Creator accounts found:",
      snapshot.size
    );

    console.log(
      "Creator account documents:",
      snapshot.docs.map(document => ({

        id: document.id,

        ownerId: document.data().ownerId,

        displayName: document.data().displayName,

        approvalStatus: document.data().approvalStatus,

        paymentStatus: document.data().paymentStatus,

        isPublic: document.data().isPublic

      }))
    );


    /* =====================================
       FORMAT ACCOUNT DATA
    ===================================== */

    const accounts = snapshot.docs.map(document => ({

      id: document.id,

      ...document.data()

    }));


    /* =====================================
       UPDATE DASHBOARD STATISTICS
    ===================================== */

    const accountCount = document.getElementById(
      "account-count"
    );

    const approvedCount = document.getElementById(
      "approved-count"
    );

    const pendingCount = document.getElementById(
      "pending-count"
    );


    if (accountCount) {

      accountCount.textContent = accounts.length;

    }

    if (approvedCount) {

      approvedCount.textContent =
        accounts.filter(account =>
          account.approvalStatus === "approved"
        ).length;

    }

    if (pendingCount) {

      pendingCount.textContent =
        accounts.filter(account =>
          account.approvalStatus === "pending"
        ).length;

    }


    /* =====================================
       NO ACCOUNTS FOUND
    ===================================== */

    if (accounts.length === 0) {

      console.warn(
        "No creator accounts found for current UID:",
        user.uid
      );

      accountList.innerHTML = `
        <div class="empty-account-message">

          <h3>No Professional Account Found</h3>

          <p>
            You have not created a professional account yet.
          </p>

          <a href="create-account.html">
            Create Professional Account
          </a>

        </div>
      `;

      return;

    }


    /* =====================================
       DISPLAY ACCOUNTS
    ===================================== */

    accountList.innerHTML = accounts.map(account => `

      <div class="account-row">

        <div class="account-info">

          <h3>
            ${escapeHTML(account.displayName || "Unnamed Creator")}
          </h3>

          <p>
            ${escapeHTML(account.profession || "Profession not specified")}
          </p>

          <div class="account-id-wrapper">

            <p>

              <strong>Account ID:</strong>

              <span class="account-id">
                ${escapeHTML(account.id)}
              </span>

            </p>

            <button
              type="button"
              class="copy-account-id"
              data-account-id="${escapeHTML(account.id)}"
            >
              Copy ID
            </button>

          </div>

        </div>

        <div class="account-status-wrapper">

          <span class="status">
            ${escapeHTML(account.approvalStatus || "pending")}
          </span>

          <p>
            Payment:
            ${escapeHTML(account.paymentStatus || "unpaid")}
          </p>

        </div>

      </div>

    `).join("");


    /* =====================================
       COPY BUTTON EVENTS
    ===================================== */

    accountList
      .querySelectorAll(".copy-account-id")
      .forEach(button => {

        button.addEventListener("click", () => {

          const accountId = button.dataset.accountId;

          if (accountId) {

            copyAccountId(accountId, button);

          }

        });

      });


    /* =====================================
       PUBLIC PORTFOLIO AVAILABILITY
    ===================================== */

    const publicAccounts = accounts.filter(account =>

      account.approvalStatus === "approved" &&

      account.paymentStatus === "successful" &&

      account.isPublic === true &&

      Boolean(account.publicProfileUrl)

    );

    console.log(
      "Public portfolio available:",
      publicAccounts.length > 0
    );

    console.log(
      "Eligible public accounts:",
      publicAccounts.map(account => ({

        accountId: account.id,

        publicProfileUrl: account.publicProfileUrl

      }))
    );


  } catch (error) {

    console.error(
      "Dashboard loading error:",
      error
    );

    accountList.textContent =
      error.message || "Unable to load creator accounts.";

  }

});


/* =========================================
   HTML SECURITY HELPER
========================================= */

function escapeHTML(value = "") {

  return String(value).replace(/[&<>"']/g, char => ({

    "&": "&amp;",

    "<": "&lt;",

    ">": "&gt;",

    '"': "&quot;",

    "'": "&#39;"

  })[char]);

}
