
"use strict";

import { auth, db } from "../js/firebase-config.js";

import {
    signInWithEmailAndPassword,
    signOut,
    setPersistence,
    browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const loginForm = document.getElementById("admin-login-form");
const emailInput = document.getElementById("admin-email");
const passwordInput = document.getElementById("admin-password");
const loginButton = document.getElementById("admin-login-button");
const message = document.getElementById("admin-form-message");

function showMessage(text, type = "error") {
    message.textContent = text;
    message.style.color = type === "success" ? "#16834a" : "#dc2626";
}

function setLoading(loading) {
    loginButton.disabled = loading;
    loginButton.textContent = loading
        ? "Verifying..."
        : "Sign In as Admin";
}

function getFriendlyError(error) {
    switch (error.code) {
        case "auth/invalid-email":
            return "Please enter a valid email address.";

        case "auth/invalid-credential":
        case "auth/wrong-password":
        case "auth/user-not-found":
            return "Incorrect admin email or password.";

        case "auth/too-many-requests":
            return "Too many attempts. Please try again later.";

        case "auth/network-request-failed":
            return "Network error. Check your internet connection.";

        default:
            return "Login failed. Please try again.";
    }
}

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
        showMessage("Enter your email and password.");
        return;
    }

    setLoading(true);
    showMessage("");

    let signedInUser = null;

    try {
        await setPersistence(auth, browserSessionPersistence);

        const credential = await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

        signedInUser = credential.user;

console.log("Signed-in email:", signedInUser.email);
console.log("Signed-in UID:", signedInUser.uid);
console.log("Firebase Project:", db.app.options.projectId);

const userRef = doc(db, "users", signedInUser.uid);
console.log("Looking for document:", userRef.path);

const userSnapshot = await getDoc(userRef);

console.log("Profile exists:", userSnapshot.exists());

        if (!userSnapshot.exists()) {
            await signOut(auth);
            showMessage("Admin profile was not found.");
            return;
        }

        const userData = userSnapshot.data();

        if (userData.role !== "admin") {
            await signOut(auth);
            showMessage("Access denied. This account is not an administrator.");
            return;
        }

        showMessage("Admin verified. Redirecting...", "success");

        window.location.replace("./dashboard.html");

    } catch (error) {
        console.error("Admin login error:", error);

        if (signedInUser && auth.currentUser) {
            try {
                await signOut(auth);
            } catch (signOutError) {
                console.error("Sign-out error:", signOutError);
            }
        }

        showMessage(getFriendlyError(error));

    } finally {
        setLoading(false);
    }
});
