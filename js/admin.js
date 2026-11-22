
"use strict";

import { auth, db } from "./firebase-config.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

/* =====================================
   ADMIN SIDEBAR
===================================== */

const adminMenuButton = document.getElementById("sidebarToggle");
const adminSidebar = document.getElementById("adminSidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");
const adminLogoutButton = document.getElementById("adminLogout");

function closeAdminSidebar() {
    adminSidebar?.classList.remove("open");
    sidebarOverlay?.classList.remove("active");
    adminMenuButton?.setAttribute("aria-expanded", "false");
}

if (adminMenuButton && adminSidebar) {
    adminMenuButton.addEventListener("click", () => {
        const opened = adminSidebar.classList.toggle("open");

        sidebarOverlay?.classList.toggle("active", opened);
        adminMenuButton.setAttribute("aria-expanded", String(opened));
    });

    sidebarOverlay?.addEventListener("click", closeAdminSidebar);

    window.addEventListener("resize", () => {
        if (window.innerWidth > 768) {
            closeAdminSidebar();
        }
    });
}

/* =====================================
   ADMIN LOGOUT
===================================== */

adminLogoutButton?.addEventListener("click", async () => {
    adminLogoutButton.disabled = true;

    try {
        await signOut(auth);
        window.location.replace("./login.html");
    } catch (error) {
        console.error("Admin logout error:", error);
        alert("Logout failed. Please try again.");
        adminLogoutButton.disabled = false;
    }
});

/* =====================================
   ADMIN ACCESS VERIFICATION
===================================== */

onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.replace("./login.html");
        return;
    }

    try {
        const userRef = doc(db, "users", user.uid);
        const userSnapshot = await getDoc(userRef);

        if (!userSnapshot.exists()) {
            await signOut(auth);
            window.location.replace("./login.html");
            return;
        }

        const userData = userSnapshot.data();

        if (userData.role !== "admin") {
            await signOut(auth);
            window.location.replace("../login.html");
            return;
        }

        console.log("Admin access verified.");

    } catch (error) {
        console.error("Admin verification failed:", error);

        try {
            await signOut(auth);
        } catch (signOutError) {
            console.error("Sign-out error:", signOutError);
        }

        alert("Unable to verify administrator access.");
        window.location.replace("./login.html");
    }
});
