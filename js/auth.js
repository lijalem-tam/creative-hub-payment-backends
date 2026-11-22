
"use strict";

/* =====================================
   FIREBASE IMPORTS
===================================== */

import { auth, db } from "./firebase-config.js";

import {
  createUserWithEmailAndPassword,
  updateProfile,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  doc,
  setDoc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";


/* =====================================
   HELPER FUNCTIONS
===================================== */

const $ = (selector) => document.querySelector(selector);

function showMessage(message, type = "error") {
  const element =
    $("#form-message") ||
    $("#admin-form-message");

  if (!element) return;

  element.textContent = message;

  element.style.color =
    type === "success" ? "#16834a" : "#dc2626";
}

function setLoading(button, loading, defaultText = "Submit") {
  if (!button) return;

  button.disabled = loading;

  button.textContent = loading
    ? "Please wait..."
    : defaultText;
}

function friendlyError(error) {
  switch (error.code) {
    case "auth/email-already-in-use":
      return "This email is already registered.";

    case "auth/invalid-email":
      return "Please enter a valid email address.";

    case "auth/weak-password":
      return "Password must contain at least 6 characters.";

    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password.";

    case "auth/too-many-requests":
      return "Too many attempts. Please try again later.";

    case "auth/network-request-failed":
      return "Network error. Check your internet connection.";

    case "permission-denied":
    case "firestore/permission-denied":
      return "Firestore permission denied. Check your database rules.";

    default:
      return error.message || "Something went wrong. Please try again.";
  }
}


/* =====================================
   DASHBOARD DOM HELPERS
===================================== */

function setText(id, value) {
  const element = document.getElementById(id);

  if (element) {
    element.textContent = value;
  }
}

function formatStatus(value) {
  if (!value) return "Not submitted";

  return String(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getTimestampValue(value) {
  if (!value) return 0;

  if (typeof value.toMillis === "function") {
    return value.toMillis();
  }

  if (value instanceof Date) {
    return value.getTime();
  }

  return 0;
}


/* =====================================
   CREATOR DASHBOARD INFORMATION
===================================== */

function updateDashboardInformation(user, userData, account) {

  const displayName =
    account?.displayName ||
    account?.name ||
    userData.name ||
    user.displayName ||
    "Creator";

  const email =
    userData.email ||
    user.email ||
    "No email available";

  const applicationStatus =
    userData.applicationStatus ||
    account?.applicationStatus ||
    account?.approvalStatus ||
    "not_submitted";

  const paymentStatus =
    account?.paymentStatus ||
    userData.paymentStatus ||
    "not_submitted";

  const approvalStatus =
    account?.approvalStatus ||
    "pending";

  const isPaid =
    paymentStatus === "successful";

  const isApproved =
    approvalStatus === "approved";

  const isPublic =
    account?.isPublic === true;


  /* CREATOR NAME */

  setText("creator-name", displayName);
  setText("profile-name", displayName);

  /* EMAIL */

  setText("profile-email", email);

  /* ACCOUNT TYPE */

  setText(
    "account-type",
    account?.profession ||
    account?.category ||
    "Creator"
  );

  /* APPLICATION STATUS */

  setText(
    "application-status",
    formatStatus(applicationStatus)
  );

  setText(
    "application-badge",
    formatStatus(applicationStatus)
  );

  /* PAYMENT STATUS */

  setText(
    "payment-status",
    formatStatus(paymentStatus)
  );

  setText(
    "payment-verification",
    formatStatus(paymentStatus)
  );

  /* ACCOUNT STATUS */

  let accountStatusText = "Creator Account";

  if (isApproved && isPaid && isPublic) {
    accountStatusText = "Verified Creator";
  } else if (isPaid && !isApproved) {
    accountStatusText = "Awaiting Approval";
  } else if (paymentStatus === "pending") {
    accountStatusText = "Payment Under Review";
  } else if (paymentStatus === "failed") {
    accountStatusText = "Payment Rejected";
  } else if (approvalStatus === "rejected") {
    accountStatusText = "Application Rejected";
  }

  setText("account-status", accountStatusText);

  /* PUBLIC PROFILE STATUS */

  setText(
    "profile-status",
    isPaid && isApproved && isPublic
      ? "Published"
      : "Not published"
  );

  setText(
    "portfolio-badge",
    isPaid && isApproved && isPublic
      ? "Published"
      : "Not published"
  );

  /* SUBSCRIPTION */

  setText(
    "current-plan",
    account?.plan ||
    userData.plan ||
    "No plan selected"
  );

  setText(
    "subscription-badge",
    userData.subscriptionStatus === "active"
      ? "Active Plan"
      : "No active plan"
  );

  /* VERIFICATION */

  setText(
    "creator-verification",
    isApproved
      ? "Approved Creator"
      : "Not verified"
  );

  /* PROFILE IMAGE */

  const avatar = document.getElementById("creator-avatar");

  const profileImage =
    account?.profileImage ||
    userData.profileImage ||
    user.photoURL;

  if (avatar && profileImage) {
    avatar.innerHTML = "";

    const image = document.createElement("img");

    image.src = profileImage;
    image.alt = "Creator profile image";
    image.style.width = "100%";
    image.style.height = "100%";
    image.style.objectFit = "cover";
    image.style.borderRadius = "inherit";

    image.onerror = () => {
      avatar.textContent =
        displayName.charAt(0).toUpperCase();
    };

    avatar.appendChild(image);

  } else if (avatar) {

    avatar.textContent =
      displayName.charAt(0).toUpperCase();

  }

}


/* =====================================
   LOAD CREATOR ACCOUNT FROM FIRESTORE
===================================== */

async function loadCreatorAccount(uid) {

  const accountsQuery = query(
    collection(db, "creatorAccounts"),
    where("ownerId", "==", uid)
  );

  const snapshot = await getDocs(accountsQuery);

  if (snapshot.empty) {
    return [];
  }

  return snapshot.docs.map((accountDoc) => ({
    id: accountDoc.id,
    ...accountDoc.data()
  }));

}


/* =====================================
   FIND PUBLIC CREATOR ACCOUNT
===================================== */

function findPublicCreatorAccount(accounts, userData) {

  const eligibleAccounts = accounts.filter((account) => {

    return (
      account.paymentStatus === "successful" &&
      account.approvalStatus === "approved" &&
      account.isPublic === true &&
      typeof account.publicProfileUrl === "string" &&
      account.publicProfileUrl.trim() !== ""
    );

  });


  /*
    If a specific creator account is saved
    on the user document, prefer that account.
  */

  const preferredAccountId =
    userData.creatorAccountId;

  if (preferredAccountId) {

    const preferredAccount = eligibleAccounts.find(
      (account) => account.id === preferredAccountId
    );

    if (preferredAccount) {
      return preferredAccount;
    }

  }


  /*
    Do not guess when multiple public accounts exist.
  */

  if (eligibleAccounts.length === 1) {
    return eligibleAccounts[0];
  }

  if (eligibleAccounts.length > 1) {
    return null;
  }

  return null;

}


/* =====================================
   UPDATE PUBLIC PORTFOLIO STATUS
===================================== */

function updatePortfolioStatus(account, accounts = []) {

  /*
    Dashboard HTML provides this function.
    It displays the real URL only when all
    required conditions are satisfied.
  */

  if (typeof window.updatePublicPortfolio === "function") {

    window.updatePublicPortfolio(account);

  }


  /*
    Handle multiple eligible accounts safely.
  */

  const eligibleAccounts = accounts.filter((item) => {

    return (
      item.paymentStatus === "successful" &&
      item.approvalStatus === "approved" &&
      item.isPublic === true &&
      typeof item.publicProfileUrl === "string" &&
      item.publicProfileUrl.trim() !== ""
    );

  });

  if (eligibleAccounts.length > 1) {

    const statusTitle =
      document.getElementById("portfolio-status-title");

    const statusDescription =
      document.getElementById("portfolio-status-description");

    const statusIcon =
      document.getElementById("portfolio-status-icon");

    const publicContent =
      document.getElementById("public-portfolio-content");

    if (statusIcon) {
      statusIcon.textContent = "⚠️";
    }

    if (statusTitle) {
      statusTitle.textContent =
        "Multiple Public Accounts Found";
    }

    if (statusDescription) {
      statusDescription.textContent =
        "More than one public creator account is linked to your profile. Please contact support to confirm which portfolio link to share.";
    }

    if (publicContent) {
      publicContent.hidden = true;
    }

  }

}


/* =====================================
   LOAD CREATOR DASHBOARD
===================================== */

async function loadCreatorDashboard(user, userData) {

  try {

    /*
      1. Load all creator accounts belonging
         to the currently authenticated user.
    */

    const accounts = await loadCreatorAccount(user.uid);


    /*
      2. Find the account eligible for public access.
    */

    const publicAccount = findPublicCreatorAccount(
      accounts,
      userData
    );


    /*
      3. Select an account for dashboard information.
         Prefer the public account. Otherwise use the
         most recently updated account.
    */

    let selectedAccount = publicAccount;

    if (!selectedAccount && accounts.length > 0) {

      selectedAccount = [...accounts].sort((a, b) => {

        return (
          getTimestampValue(b.updatedAt) -
          getTimestampValue(a.updatedAt)
        );

      })[0];

    }


    /*
      4. Update dashboard information.
    */

    updateDashboardInformation(
      user,
      userData,
      selectedAccount
    );


    /*
      5. Update real public portfolio link.
    */

    updatePortfolioStatus(
      publicAccount,
      accounts
    );


    /*
      6. Log safe account information.
    */

    console.log("Creator dashboard loaded.");

    console.log(
      "Creator accounts found:",
      accounts.length
    );

    console.log(
      "Public portfolio available:",
      Boolean(publicAccount)
    );


  } catch (error) {

    console.error(
      "Creator dashboard loading error:",
      error
    );

    /*
      Do not sign the user out just because
      creatorAccounts could not be loaded.
    */

    if (typeof window.updatePublicPortfolio === "function") {
      window.updatePublicPortfolio(null);
    }

    setText(
      "account-status",
      "Unable to load account information"
    );

  }

}


/* =====================================
   CREATOR REGISTRATION
===================================== */

const registerForm = $("#register-form");

if (registerForm) {

  registerForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const form = new FormData(registerForm);

    const fullName = String(
      form.get("fullName") || form.get("name") || ""
    ).trim();

    const email = String(form.get("email") || "")
      .trim()
      .toLowerCase();

    const phone = String(form.get("phone") || "").trim();

    const password = String(form.get("password") || "");

    const confirmPassword = String(
      form.get("confirmPassword") || ""
    );

    const button = registerForm.querySelector(
      'button[type="submit"]'
    );


    /* VALIDATE REQUIRED FIELDS */

    if (!fullName || !email || !password) {

      showMessage("Please complete all required fields.");

      return;

    }


    /* VALIDATE PASSWORD */

    if (password.length < 8) {

      showMessage(
        "Password must contain at least 8 characters."
      );

      return;

    }


    /* CONFIRM PASSWORD */

    if (password !== confirmPassword) {

      showMessage("Passwords do not match.");

      return;

    }


    setLoading(button, true, "Create Account");

    showMessage("");


    try {

      /*
        1. Create Firebase Authentication account.
      */

      const credential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      const user = credential.user;


      /*
        2. Update creator display name.
      */

      await updateProfile(user, {
        displayName: fullName
      });


      /*
        3. Create Firestore creator profile.
      */

      await setDoc(doc(db, "users", user.uid), {

        uid: user.uid,

        name: fullName,

        email: email,

        phone: phone,

        role: "creator",

        accountStatus: "active",

        applicationStatus: "not_submitted",

        paymentStatus: "not_submitted",

        subscriptionStatus: "inactive",

        plan: null,

        createdAt: serverTimestamp(),

        updatedAt: serverTimestamp()

      });


      console.log(
        "Creator account created:",
        user.uid
      );


      /*
        4. Redirect to creator dashboard.
      */

      window.location.replace("dashboard.html");


    } catch (error) {

      console.error(
        "Registration error:",
        error
      );

      showMessage(
        friendlyError(error)
      );

      setLoading(
        button,
        false,
        "Create Account"
      );

    }

  });

}


/* =====================================
   CREATOR LOGIN
===================================== */

const loginForm = $("#login-form");

if (loginForm) {

  loginForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const form = new FormData(loginForm);

    const email = String(form.get("email") || "")
      .trim()
      .toLowerCase();

    const password = String(
      form.get("password") || ""
    );

    const rememberMe = Boolean(
      form.get("rememberMe")
    );

    const button = $("#login-button");


    setLoading(button, true, "Login");

    showMessage("");


    try {

      /*
        1. Set authentication persistence.
      */

      await setPersistence(
        auth,
        rememberMe
          ? browserLocalPersistence
          : browserSessionPersistence
      );


      /*
        2. Authenticate creator.
      */

      const result = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );


      /*
        3. Find Firestore profile.
      */

      const userDoc = await getDoc(
        doc(db, "users", result.user.uid)
      );


      if (!userDoc.exists()) {

        await signOut(auth);

        throw new Error(
          "Your account profile was not found. Please contact support."
        );

      }


      const userData = userDoc.data();


      /*
        4. Only creator accounts can use Creator Login.
      */

      if (userData.role !== "creator") {

        await signOut(auth);

        throw new Error(
          "This account is not a Creator account. Please use the correct login page."
        );

      }


      /*
        5. Redirect to dashboard.
      */

      window.location.replace("dashboard.html");


    } catch (error) {

      console.error(
        "Login error:",
        error
      );

      showMessage(
        friendlyError(error)
      );

      setLoading(
        button,
        false,
        "Login"
      );

    }

  });

}


/* =====================================
   FORGOT PASSWORD
===================================== */

const resetButton = $("#reset-password");

if (resetButton) {

  resetButton.addEventListener("click", async () => {

    const emailInput = $("#login-email");

    const email = emailInput
      ? emailInput.value.trim().toLowerCase()
      : "";


    if (!email) {

      showMessage(
        "Enter your email address first."
      );

      return;

    }


    resetButton.disabled = true;


    try {

      await sendPasswordResetEmail(
        auth,
        email
      );

      showMessage(
        "Password reset email sent. Check your inbox.",
        "success"
      );


    } catch (error) {

      console.error(
        "Password reset error:",
        error
      );

      showMessage(
        friendlyError(error)
      );


    } finally {

      resetButton.disabled = false;

    }

  });

}


/* =====================================
   LOGOUT
===================================== */

const logoutButtons = [
  $("#logout-button"),
  $("#sidebar-logout")
].filter(Boolean);


logoutButtons.forEach((button) => {

  button.addEventListener("click", async () => {

    button.disabled = true;


    try {

      await signOut(auth);

      window.location.replace("login.html");


    } catch (error) {

      console.error(
        "Logout error:",
        error
      );

      alert(
        "Logout failed. Please try again."
      );

      button.disabled = false;

    }

  });

});


/* =====================================
   CREATOR DASHBOARD ACCESS GUARD
===================================== */

const isCreatorDashboard =
  document.body.classList.contains("dashboard-page") ||
  window.location.pathname.endsWith("/dashboard.html");


if (isCreatorDashboard) {

  onAuthStateChanged(auth, async (user) => {

    /*
      1. Check authentication.
    */

    if (!user) {

      window.location.replace("login.html");

      return;

    }


    try {

      /*
        2. Load main user profile.
      */

      const userDoc = await getDoc(
        doc(db, "users", user.uid)
      );


      if (!userDoc.exists()) {

        await signOut(auth);

        window.location.replace("login.html");

        return;

      }


      const userData = userDoc.data();


      /*
        3. Protect dashboard from admin
           and other account types.
      */

      if (userData.role !== "creator") {

        await signOut(auth);

        window.location.replace("login.html");

        return;

      }


      /*
        4. Load creator dashboard and public link.
      */

      await loadCreatorDashboard(
        user,
        userData
      );


      console.log(
        "Creator access verified."
      );


    } catch (error) {

      console.error(
        "Creator verification error:",
        error
      );

      await signOut(auth);

      window.location.replace("login.html");

    }

  });

}
