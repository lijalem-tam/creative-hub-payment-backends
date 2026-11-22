
"use strict";

/* =========================================
   ETHIOPIAN CREATIVE HUB
   CREATOR APPROVAL SYSTEM
   PAYMENT + ADMIN APPROVAL + PUBLIC PROFILE
========================================= */

import { auth, db } from "./firebase-config.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
    doc,
    getDoc,
    collection,
    query,
    orderBy,
    getDocs,
    where,
    runTransaction,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";


const APPROVALS_PER_PAGE = 8;

let applications = [];
let approvalPage = 1;
let isLoading = false;


/* =========================================
   INITIALIZATION
========================================= */

document.addEventListener("DOMContentLoaded", initializeApprovalSystem);


async function initializeApprovalSystem() {

    setupApprovalEvents();
    setupApprovalSidebar();

    onAuthStateChanged(auth, async (user) => {

        if (!user) {
            window.location.href = "../login.html";
            return;
        }

        try {

            await verifyAdminAccess(user);
            console.log("Admin access verified.");

            await loadApplications();

        } catch (error) {

            console.error("Admin initialization error:", error);

            showApprovalToast(
                error.message || "Admin access denied.",
                "error"
            );

        }

    });

}


/* =========================================
   VERIFY ADMIN
========================================= */

async function verifyAdminAccess(user) {

    const userSnapshot = await getDoc(
        doc(db, "users", user.uid)
    );

    if (!userSnapshot.exists()) {
        throw new Error("Admin account does not exist.");
    }

    if (userSnapshot.data().role !== "admin") {

        window.location.href = "../dashboard.html";

        throw new Error("You are not authorized.");

    }

}


/* =========================================
   LOAD APPLICATIONS
========================================= */

async function loadApplications() {

    if (isLoading) return;

    isLoading = true;

    const tbody = document.getElementById("approvalTableBody");

    if (tbody) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="table-empty">
                    Loading applications...
                </td>
            </tr>
        `;
    }

    try {

        const applicationsQuery = query(
            collection(db, "applications"),
            orderBy("submittedAt", "desc")
        );

        const snapshot = await getDocs(applicationsQuery);

        applications = snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        approvalPage = 1;

        renderApplications();

    } catch (error) {

        console.error("Load applications error:", error);

        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="table-empty">
                        Failed to load applications.
                    </td>
                </tr>
            `;
        }

        showApprovalToast(
            "Failed to load applications.",
            "error"
        );

    } finally {

        isLoading = false;

    }

}


/* =========================================
   EVENTS
========================================= */

function setupApprovalEvents() {

    safeEvent("approvalSearch", "input", () => {
        approvalPage = 1;
        renderApplications();
    });

    safeEvent("categoryFilter", "change", () => {
        approvalPage = 1;
        renderApplications();
    });

    safeEvent("approvalFilter", "change", () => {
        approvalPage = 1;
        renderApplications();
    });

    safeEvent("approvalPrev", "click", () => {

        if (approvalPage > 1) {
            approvalPage--;
            renderApplications();
        }

    });

    safeEvent("approvalNext", "click", () => {

        if (approvalPage < approvalTotalPages()) {
            approvalPage++;
            renderApplications();
        }

    });

    safeEvent("approvalTableBody", "click", (event) => {

        const button = event.target.closest("[data-action]");

        if (!button) return;

        const id = button.dataset.id;
        const action = button.dataset.action;

        if (action === "view") viewApplication(id);
        if (action === "approve") approveApplication(id);
        if (action === "reject") openRejectionModal(id);

    });

    safeEvent("rejectionForm", "submit", submitRejection);

    safeEvent("closeApplicationModal", "click", () => {
        closeApprovalModal("applicationModal");
    });

    safeEvent("closeRejectionModal", "click", () => {
        closeApprovalModal("rejectionModal");
    });

    safeEvent("cancelRejection", "click", () => {
        closeApprovalModal("rejectionModal");
    });

    safeEvent("adminLogout", "click", async () => {

        if (confirm("Are you sure you want to logout?")) {

            await signOut(auth);
            window.location.href = "../login.html";

        }

    });

    safeEvent("notificationBtn", "click", () => {
        showApprovalToast("No new notifications.");
    });

    document.querySelectorAll(".admin-modal-overlay").forEach(modal => {

        modal.addEventListener("click", event => {

            if (event.target === modal) {
                modal.classList.remove("active");
            }

        });

    });

}


/* =========================================
   SAFE EVENT
========================================= */

function safeEvent(elementId, eventName, callback) {

    const element = document.getElementById(elementId);

    if (element) {
        element.addEventListener(eventName, callback);
    }

}


/* =========================================
   FILTER APPLICATIONS
========================================= */

function filteredApplications() {

    const search = (
        document.getElementById("approvalSearch")?.value || ""
    ).toLowerCase().trim();

    const category =
        document.getElementById("categoryFilter")?.value || "all";

    const status =
        document.getElementById("approvalFilter")?.value || "all";

    return applications.filter(application => {

        const name = String(application.name || "").toLowerCase();
        const email = String(application.email || "").toLowerCase();

        const matchesSearch =
            name.includes(search) || email.includes(search);

        const matchesCategory =
            category === "all" || application.category === category;

        const matchesStatus =
            status === "all" ||
            (application.status || "pending") === status;

        return matchesSearch && matchesCategory && matchesStatus;

    });

}


/* =========================================
   RENDER APPLICATIONS
========================================= */

function renderApplications() {

    const tbody = document.getElementById("approvalTableBody");

    if (!tbody) return;

    const filtered = filteredApplications();

    const totalPages = approvalTotalPages();

    if (approvalPage > totalPages) {
        approvalPage = totalPages;
    }

    const start = (approvalPage - 1) * APPROVALS_PER_PAGE;

    const visible = filtered.slice(
        start,
        start + APPROVALS_PER_PAGE
    );

    if (!visible.length) {

        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="table-empty">
                    No applications found.
                </td>
            </tr>
        `;

    } else {

        tbody.innerHTML = visible.map(application => {

            const status = application.status || "pending";

            return `
                <tr>

                    <td>
                        <div class="user-table-profile">
                            <div class="user-table-avatar">
                                ${initials(application.name)}
                            </div>

                            <div class="user-table-info">
                                <strong>${safe(application.name)}</strong>
                                <span>${safe(application.email)}</span>
                            </div>
                        </div>
                    </td>

                    <td>${safe(application.category)}</td>
                    <td>${safe(application.location)}</td>
                    <td>${formatApprovalDate(application.submittedAt)}</td>

                    <td>
                        <span class="status-badge status-${safe(status)}">
                            ${safe(status)}
                        </span>
                    </td>

                    <td>
                        <div class="user-actions">

                            <button
                                class="user-action-btn"
                                data-action="view"
                                data-id="${safe(application.id)}"
                                title="View Application">
                                <i data-lucide="eye"></i>
                            </button>

                            ${
                                status === "pending"
                                ? `
                                    <button
                                        class="user-action-btn"
                                        data-action="approve"
                                        data-id="${safe(application.id)}"
                                        title="Approve">
                                        <i data-lucide="check"></i>
                                    </button>

                                    <button
                                        class="user-action-btn delete"
                                        data-action="reject"
                                        data-id="${safe(application.id)}"
                                        title="Reject">
                                        <i data-lucide="x"></i>
                                    </button>
                                `
                                : ""
                            }

                        </div>
                    </td>

                </tr>
            `;

        }).join("");

    }

    updateApprovalPagination(filtered.length);
    updateApprovalStatistics();
    updateApprovalIcons();

}


/* =========================================
   VIEW APPLICATION
========================================= */

function viewApplication(id) {

    const application = applications.find(item => item.id === id);

    if (!application) return;

    const details = document.getElementById("applicationDetails");

    if (!details) return;

    const portfolioLinks = Array.isArray(application.portfolioLinks)
        ? application.portfolioLinks
        : application.portfolio
            ? [application.portfolio]
            : [];

    details.innerHTML = `

        <div class="user-details-grid">

            <div class="user-detail-item">
                <span>Creator Name</span>
                <strong>${safe(application.name)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Application ID</span>
                <strong>${safe(application.id)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Email</span>
                <strong>${safe(application.email)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Category</span>
                <strong>${safe(application.category)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Location</span>
                <strong>${safe(application.location)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Payment Status</span>
                <strong>${safe(application.paymentStatus || "unknown")}</strong>
            </div>

            <div class="user-detail-item">
                <span>Plan</span>
                <strong>${safe(application.plan || "unknown")}</strong>
            </div>

        </div>

        <div class="admin-form-group">
            <label>Creator Bio</label>
            <p>${safe(application.bio || "No biography provided.")}</p>
        </div>

        <div class="admin-form-group">
            <label>Portfolio Links</label>

            ${
                portfolioLinks.length
                ? portfolioLinks.map(link => `
                    <p>
                        <a
                            href="${safeURL(link)}"
                            target="_blank"
                            rel="noopener noreferrer">
                            View Portfolio
                        </a>
                    </p>
                `).join("")
                : "<p>No portfolio link provided.</p>"
            }

        </div>

        <div class="admin-form-group">
            <label>Instagram</label>
            ${
                application.instagram
                ? `<a href="${safeURL(application.instagram)}"
                     target="_blank" rel="noopener noreferrer">
                     Visit Instagram
                   </a>`
                : "<p>Not provided.</p>"
            }
        </div>

        ${
            application.rejectionReason
            ? `
                <div class="admin-form-group">
                    <label>Rejection Reason</label>
                    <p>${safe(application.rejectionReason)}</p>
                </div>
            `
            : ""
        }

        <div class="admin-modal-actions">

            ${
                application.status === "pending"
                ? `
                    <button
                        class="admin-secondary-button"
                        id="modalRejectApplication">
                        Reject
                    </button>

                    <button
                        class="admin-primary-button"
                        id="modalApproveApplication">
                        Approve Creator
                    </button>
                `
                : ""
            }

        </div>

    `;

    document.getElementById("modalRejectApplication")
        ?.addEventListener("click", () => openRejectionModal(id));

    document.getElementById("modalApproveApplication")
        ?.addEventListener("click", () => approveApplication(id));

    openApprovalModal("applicationModal");
    updateApprovalIcons();

}


/* =========================================
   GET CREATOR ACCOUNTS
========================================= */

async function getCreatorAccountReferences(uid) {

    const accountsQuery = query(
        collection(db, "creatorAccounts"),
        where("ownerId", "==", uid)
    );

    const snapshot = await getDocs(accountsQuery);

    return snapshot.docs.map(item => item.ref);

}


/* =========================================
   VERIFY PAYMENT RECORD
========================================= */

/*
  This function checks existing payment documents.
  It does not create or approve a payment.

  Expected payment fields:
  uid
  applicationId
  status = successful

  Confirm these names against your payment backend.
*/

async function findVerifiedPayment(transaction, applicationId, uid) {

    const paymentsQuery = query(
        collection(db, "payments"),
        where("applicationId", "==", applicationId)
    );

    const paymentSnapshot = await getDocs(paymentsQuery);

    const verifiedPayment = paymentSnapshot.docs.find(paymentDoc => {

        const payment = paymentDoc.data();

        return (
            payment.status === "successful" &&
            (payment.uid === uid || payment.userId === uid)
        );

    });

    if (!verifiedPayment) {
        throw new Error(
            "No successful verified payment was found for this application."
        );
    }

    return verifiedPayment;

}


/* =========================================
   APPROVE APPLICATION
========================================= */

async function approveApplication(id) {

    const appData = applications.find(item => item.id === id);

    if (!appData) return;

    if (appData.status !== "pending") {

        showApprovalToast(
            "Application has already been reviewed.",
            "error"
        );

        return;

    }

    const uid = appData.uid;

    if (!uid) {

        showApprovalToast(
            "Application is missing its user ID.",
            "error"
        );

        return;

    }

    if (!auth.currentUser) {

        showApprovalToast(
            "Admin session expired.",
            "error"
        );

        return;

    }

    if (!confirm(
        `Approve ${appData.name || "this creator"}?`
    )) return;

    try {

        showApprovalToast("Checking payment and approving...", "info");

        const adminUid = auth.currentUser.uid;

        /*
          Verify payment before the transaction.
          The transaction below rechecks application and account state.
        */

        const paymentRecord = await findVerifiedPayment(
            null,
            id,
            uid
        );

        const accountRefs = await getCreatorAccountReferences(uid);

        const applicationRef = doc(db, "applications", id);
        const userRef = doc(db, "users", uid);
        const creatorRef = doc(db, "creators", uid);
        const paymentRef = doc(db, "payments", paymentRecord.id);

        await runTransaction(db, async transaction => {

            // READ DOCUMENTS FIRST

            const applicationSnapshot =
                await transaction.get(applicationRef);

            const userSnapshot =
                await transaction.get(userRef);

            const creatorSnapshot =
                await transaction.get(creatorRef);

            const paymentSnapshot =
                await transaction.get(paymentRef);

            const accountSnapshots = [];

            for (const accountRef of accountRefs) {

                const snapshot = await transaction.get(accountRef);

                accountSnapshots.push({
                    ref: accountRef,
                    snapshot
                });

            }

            // VALIDATE

            if (!applicationSnapshot.exists()) {
                throw new Error("Application not found.");
            }

            if (!userSnapshot.exists()) {
                throw new Error("Creator user account not found.");
            }

            if (!paymentSnapshot.exists()) {
                throw new Error("Payment record not found.");
            }

            const application = applicationSnapshot.data();
            const userData = userSnapshot.data();
            const payment = paymentSnapshot.data();

            if (application.uid !== uid) {
                throw new Error("Application ownership mismatch.");
            }

            if (application.status !== "pending") {
                throw new Error("Application has already been reviewed.");
            }

            if (
                payment.status !== "successful" ||
                payment.applicationId !== id ||
                ![payment.uid, payment.userId].includes(uid)
            ) {
                throw new Error("Payment is not successfully verified.");
            }

            for (const item of accountSnapshots) {

                if (!item.snapshot.exists()) {
                    throw new Error("Creator account not found.");
                }

                if (item.snapshot.data().ownerId !== uid) {
                    throw new Error("Creator account ownership mismatch.");
                }

            }

            const now = serverTimestamp();

            // APPROVE APPLICATION

            transaction.update(applicationRef, {
                status: "approved",
                approved: true,
                approvedBy: adminUid,
                approvedAt: now,
                updatedAt: now
            });

            // UPDATE USER
            // Do not change payment or subscription fields here.

            transaction.update(userRef, {
                creatorApproved: true,
                applicationStatus: "approved",
                updatedAt: now
            });

            // ACTIVATE CREATOR ACCOUNTS

            for (const item of accountSnapshots) {

                const account = item.snapshot.data();

                transaction.update(item.ref, {

                    approvalStatus: "approved",

                    paymentStatus: "successful",

                    isActive: true,

                    isPublic: true,

                    publicProfileUrl:
                        `${window.location.origin}/creator.html?id=${encodeURIComponent(item.ref.id)}`,

                    approvedBy: adminUid,

                    approvedAt: now,

                    updatedAt: now

                });

            }

            // CREATE OR UPDATE PUBLIC CREATOR PROFILE

            const existingCreator = creatorSnapshot.exists()
                ? creatorSnapshot.data()
                : {};

            transaction.set(creatorRef, {

                userId: uid,

                accountIds: accountSnapshots.map(item => item.ref.id),

                name:
                    application.name ||
                    userData.name ||
                    "Creator",

                email:
                    application.email ||
                    userData.email ||
                    "",

                category:
                    application.category ||
                    "Creator",

                location:
                    application.location ||
                    userData.location ||
                    "",

                bio:
                    application.bio ||
                    "",

                profileImage:
                    application.profileImage ||
                    userData.profileImage ||
                    "",

                portfolio:
                    application.portfolio ||
                    application.portfolioLinks ||
                    [],

                portfolioLinks:
                    application.portfolioLinks ||
                    [],

                experience:
                    application.experience ||
                    "",

                instagram:
                    application.instagram ||
                    "",

                website:
                    application.website ||
                    "",

                skills:
                    application.skills ||
                    [],

                verified: true,

                approved: true,

                status: "active",

                isPublic: true,

                publicProfileUrl:
                    `${window.location.origin}/creator.html?id=${encodeURIComponent(uid)}`,

                plan:
                    application.plan ||
                    userData.plan ||
                    "creator",

                createdAt:
                    existingCreator.createdAt || now,

                approvedAt: now,

                updatedAt: now

            }, { merge: true });

        });

        showApprovalToast(
            "Creator approved and public profile activated.",
            "success"
        );

        closeApprovalModal("applicationModal");

        await loadApplications();

    } catch (error) {

        console.error("Approval error:", error);

        showApprovalToast(
            error.message || "Failed to approve creator.",
            "error"
        );

    }

}


/* =========================================
   REJECTION MODAL
========================================= */

function openRejectionModal(id) {

    const application = applications.find(item => item.id === id);

    if (!application) return;

    const idInput = document.getElementById("rejectionUserId");
    const reasonInput = document.getElementById("rejectionReason");

    if (idInput) idInput.value = id;
    if (reasonInput) reasonInput.value = "";

    closeApprovalModal("applicationModal");
    openApprovalModal("rejectionModal");

}


/* =========================================
   REJECT APPLICATION
========================================= */

async function submitRejection(event) {

    event.preventDefault();

    const id = document.getElementById("rejectionUserId")?.value;
    const reason = document.getElementById("rejectionReason")?.value.trim();

    if (!id || !reason) {

        showApprovalToast(
            "Please provide a rejection reason.",
            "error"
        );

        return;

    }

    if (reason.length > 1000) {

        showApprovalToast(
            "Rejection reason is too long.",
            "error"
        );

        return;

    }

    const appData = applications.find(item => item.id === id);

    if (!appData || appData.status !== "pending") {

        showApprovalToast(
            "Application is not pending.",
            "error"
        );

        return;

    }

    const uid = appData.uid;

    if (!uid || !auth.currentUser) {

        showApprovalToast(
            "Invalid user or admin session.",
            "error"
        );

        return;

    }

    if (!confirm(
        `Reject the application from ${appData.name || "this creator"}?`
    )) return;

    try {

        const adminUid = auth.currentUser.uid;

        const applicationRef = doc(db, "applications", id);
        const userRef = doc(db, "users", uid);

        const accountRefs = await getCreatorAccountReferences(uid);

        await runTransaction(db, async transaction => {

            const applicationSnapshot =
                await transaction.get(applicationRef);

            const userSnapshot =
                await transaction.get(userRef);

            const accountSnapshots = [];

            for (const accountRef of accountRefs) {

                const snapshot = await transaction.get(accountRef);

                accountSnapshots.push({
                    ref: accountRef,
                    snapshot
                });

            }

            if (!applicationSnapshot.exists()) {
                throw new Error("Application not found.");
            }

            if (!userSnapshot.exists()) {
                throw new Error("User not found.");
            }

            const application = applicationSnapshot.data();

            if (application.uid !== uid) {
                throw new Error("Application ownership mismatch.");
            }

            if (application.status !== "pending") {
                throw new Error("Application already reviewed.");
            }

            const now = serverTimestamp();

            transaction.update(applicationRef, {

                status: "rejected",
                approved: false,
                rejectionReason: reason,
                rejectedBy: adminUid,
                rejectedAt: now,
                updatedAt: now

            });

            transaction.update(userRef, {

                applicationStatus: "rejected",
                creatorApproved: false,
                updatedAt: now

            });

            for (const item of accountSnapshots) {

                if (!item.snapshot.exists()) continue;

                if (item.snapshot.data().ownerId !== uid) {
                    throw new Error("Creator account ownership mismatch.");
                }

                transaction.update(item.ref, {

                    approvalStatus: "rejected",
                    isPublic: false,
                    updatedAt: now

                });

            }

            const creatorRef = doc(db, "creators", uid);

            // Read creator before writing it.
            const creatorSnapshot = await transaction.get(creatorRef);

            if (creatorSnapshot.exists()) {

                transaction.update(creatorRef, {
                    approved: false,
                    isPublic: false,
                    status: "inactive",
                    updatedAt: now
                });

            }

        });

        showApprovalToast(
            "Creator application rejected.",
            "success"
        );

        closeApprovalModal("rejectionModal");

        await loadApplications();

    } catch (error) {

        console.error("Rejection error:", error);

        showApprovalToast(
            error.message || "Failed to reject application.",
            "error"
        );

    }

}


/* =========================================
   STATISTICS
========================================= */

function updateApprovalStatistics() {

    const pending = applications.filter(
        item => item.status === "pending"
    ).length;

    const approved = applications.filter(
        item => item.status === "approved"
    ).length;

    const rejected = applications.filter(
        item => item.status === "rejected"
    ).length;

    const stats = {
        pendingCount: pending,
        approvedCount: approved,
        rejectedCount: rejected,
        totalApplications: applications.length,
        pendingBadge: pending
    };

    Object.entries(stats).forEach(([id, value]) => {

        const element = document.getElementById(id);

        if (element) {
            element.textContent = value;
        }

    });

}


/* =========================================
   PAGINATION
========================================= */

function approvalTotalPages() {

    return Math.max(
        1,
        Math.ceil(
            filteredApplications().length / APPROVALS_PER_PAGE
        )
    );

}


function updateApprovalPagination(total) {

    const start = total === 0
        ? 0
        : (approvalPage - 1) * APPROVALS_PER_PAGE + 1;

    const end = Math.min(
        approvalPage * APPROVALS_PER_PAGE,
        total
    );

    const info = document.getElementById("approvalPaginationInfo");
    const page = document.getElementById("approvalPage");
    const prev = document.getElementById("approvalPrev");
    const next = document.getElementById("approvalNext");

    if (info) {
        info.textContent = `Showing ${start}-${end} of ${total} applications`;
    }

    if (page) {
        page.textContent = `${approvalPage} / ${approvalTotalPages()}`;
    }

    if (prev) {
        prev.disabled = approvalPage <= 1;
    }

    if (next) {
        next.disabled = approvalPage >= approvalTotalPages();
    }

}


/* =========================================
   HELPERS
========================================= */

function initials(name) {

    return String(name || "Creator")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(word => word[0])
        .join("")
        .toUpperCase();

}


function formatApprovalDate(date) {

    if (!date) return "N/A";

    const parsed = date.toDate
        ? date.toDate()
        : new Date(date);

    if (isNaN(parsed.getTime())) return "N/A";

    return parsed.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric"
    });

}


function safe(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

}


function safeURL(value) {

    try {

        const url = new URL(value);

        if (
            url.protocol === "https:" ||
            url.protocol === "http:"
        ) {
            return url.href;
        }

    } catch {}

    return "#";

}


function openApprovalModal(id) {

    document.getElementById(id)?.classList.add("active");

}


function closeApprovalModal(id) {

    document.getElementById(id)?.classList.remove("active");

}


/* =========================================
   TOAST
========================================= */

function showApprovalToast(message, type = "success") {

    let toast = document.getElementById("adminToast");

    if (!toast) {

        toast = document.createElement("div");

        toast.id = "adminToast";
        toast.className = "admin-toast";

        document.body.appendChild(toast);

    }

    toast.textContent = message;
    toast.className = `admin-toast toast-${type} show`;

    setTimeout(() => {
        toast.classList.remove("show");
    }, 3500);

}


/* =========================================
   ICONS
========================================= */

function updateApprovalIcons() {

    if (window.lucide) {
        window.lucide.createIcons();
    }

}


/* =========================================
   SIDEBAR
========================================= */

function setupApprovalSidebar() {

    const sidebar = document.getElementById("adminSidebar");
    const toggle = document.getElementById("sidebarToggle");
    const overlay = document.getElementById("sidebarOverlay");

    if (!sidebar || !toggle || !overlay) return;

    toggle.addEventListener("click", () => {

        sidebar.classList.toggle("open");
        overlay.classList.toggle("active");

    });

    overlay.addEventListener("click", () => {

        sidebar.classList.remove("open");
        overlay.classList.remove("active");

    });

}


/* =========================================
   EXPOSE FUNCTIONS FOR HTML
========================================= */

window.openRejectionModal = openRejectionModal;
window.approveApplication = approveApplication;
