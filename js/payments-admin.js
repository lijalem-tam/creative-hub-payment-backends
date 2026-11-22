
"use strict";

import { auth } from "./firebase-config.js";

/* =========================================
   CONFIGURATION
========================================= */

const API_BASE = "http://localhost:5000";
const PAYMENTS_PER_PAGE = 8;

let payments = [];
let paymentPage = 1;
let activePaymentId = null;


/* =========================================
   INITIALIZATION
========================================= */

document.addEventListener("DOMContentLoaded", async () => {
    setupPaymentEvents();
    setupPaymentSidebar();

    try {
        await loadPayments();
        renderPayments();
    } catch (error) {
        console.error("Payment initialization:", error);
        showPaymentToast(error.message);
    }
});


/* =========================================
   AUTHENTICATED API REQUEST
========================================= */

async function apiRequest(endpoint, options = {}) {
    await auth.authStateReady();

    const user = auth.currentUser;

    if (!user) {
        throw new Error("Please sign in to access payments.");
    }

    const token = await user.getIdToken();

    const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers: {
            ...(options.headers || {}),
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
        }
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
        throw new Error(
            result.message || "The payment request failed."
        );
    }

    return result;
}


/* =========================================
   LOAD REAL PAYMENTS
========================================= */

async function loadPayments() {
    const result = await apiRequest("/api/admin/payments");

    payments = (result.payments || []).map(payment => ({
        id: payment.id,
        uid: payment.uid,
        applicationId: payment.applicationId,
        customer: payment.creatorName || "Unknown creator",
        email: payment.userEmail || "",
        plan: payment.plan || "",
        amount: Number(payment.amount) || 0,
        method: payment.method || "",
        date: payment.submittedAt || "",
        status: payment.status || "pending",
        reference: payment.transactionId || "",
        senderPhone: payment.senderPhone || "",
        currency: payment.currency || "ETB",
        receipt: payment.receipt || {},
        rejectionReason: payment.rejectionReason || "",
        reviewedAt: payment.reviewedAt || null
    }));

    payments.sort((a, b) =>
        new Date(b.date || 0) - new Date(a.date || 0)
    );

    updatePaymentStatistics();
}


/* =========================================
   EVENTS
========================================= */

function setupPaymentEvents() {
    document.getElementById("paymentSearch")
        ?.addEventListener("input", () => {
            paymentPage = 1;
            renderPayments();
        });

    document.getElementById("paymentStatusFilter")
        ?.addEventListener("change", () => {
            paymentPage = 1;
            renderPayments();
        });

    document.getElementById("paymentMethodFilter")
        ?.addEventListener("change", () => {
            paymentPage = 1;
            renderPayments();
        });

    document.getElementById("exportPayments")
        ?.addEventListener("click", exportPaymentsCSV);

    document.getElementById("paymentPrev")
        ?.addEventListener("click", () => {
            if (paymentPage > 1) {
                paymentPage--;
                renderPayments();
            }
        });

    document.getElementById("paymentNext")
        ?.addEventListener("click", () => {
            if (paymentPage < paymentTotalPages()) {
                paymentPage++;
                renderPayments();
            }
        });

    document.getElementById("paymentsTableBody")
        ?.addEventListener("click", event => {
            const button = event.target.closest("[data-action]");

            if (button?.dataset.action === "view") {
                viewPayment(button.dataset.id);
            }
        });

    document.getElementById("paymentDetails")
        ?.addEventListener("click", event => {
            const button = event.target.closest("[data-action]");

            if (!button) return;

            if (button.dataset.action === "receipt") {
                loadReceipt(button.dataset.id);
            }

            if (button.dataset.action === "approve") {
                decidePayment(button.dataset.id, "approve");
            }

            if (button.dataset.action === "reject") {
                decidePayment(button.dataset.id, "reject");
            }
        });

    document.getElementById("closePaymentModal")
        ?.addEventListener("click", closePaymentModal);

    document.getElementById("paymentModal")
        ?.addEventListener("click", event => {
            if (event.target.id === "paymentModal") {
                closePaymentModal();
            }
        });

    document.getElementById("notificationBtn")
        ?.addEventListener("click", () => {
            showPaymentToast("No new notifications.");
        });
}


/* =========================================
   FILTER PAYMENTS
========================================= */

function filteredPayments() {
    const search = (
        document.getElementById("paymentSearch")?.value || ""
    ).toLowerCase().trim();

    const status =
        document.getElementById("paymentStatusFilter")?.value || "all";

    const method =
        document.getElementById("paymentMethodFilter")?.value || "all";

    return payments.filter(payment => {
        const searchable = [
            payment.id,
            payment.customer,
            payment.email,
            payment.reference,
            payment.senderPhone
        ].join(" ").toLowerCase();

        return (
            searchable.includes(search) &&
            (status === "all" || payment.status === status) &&
            (method === "all" || payment.method === method)
        );
    });
}


/* =========================================
   RENDER PAYMENTS
========================================= */

function renderPayments() {
    const tbody = document.getElementById("paymentsTableBody");

    if (!tbody) return;

    const filtered = filteredPayments();
    const totalPages = paymentTotalPages();

    paymentPage = Math.min(paymentPage, totalPages);

    const start = (paymentPage - 1) * PAYMENTS_PER_PAGE;

    const visible = filtered.slice(
        start,
        start + PAYMENTS_PER_PAGE
    );

    if (!visible.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="table-empty">
                    No real payment transactions found.
                </td>
            </tr>
        `;
    } else {
        tbody.innerHTML = visible.map(payment => `
            <tr>
                <td>
                    <strong>${escapePayment(payment.id)}</strong>
                </td>

                <td>
                    <div class="user-table-info">
                        <strong>${escapePayment(payment.customer)}</strong>
                        <span>${escapePayment(payment.email)}</span>
                    </div>
                </td>

                <td>${escapePayment(payment.plan)}</td>

                <td>${formatETB(payment.amount)}</td>

                <td>${escapePayment(payment.method)}</td>

                <td>${formatPaymentDate(payment.date)}</td>

                <td>
                    <span class="status-badge status-${safeStatus(payment.status)}">
                        ${escapePayment(payment.status)}
                    </span>
                </td>

                <td>
                    <div class="user-actions">
                        <button
                            class="user-action-btn"
                            data-action="view"
                            data-id="${escapePayment(payment.id)}"
                            title="View Payment"
                        >
                            <i data-lucide="eye"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `).join("");
    }

    updatePaymentPagination(filtered.length);
    updatePaymentStatistics();
    refreshPaymentIcons();
}


/* =========================================
   PAYMENT STATISTICS
========================================= */

function updatePaymentStatistics() {
    const successful = payments.filter(
        payment => payment.status === "successful"
    );

    const pending = payments.filter(
        payment => payment.status === "pending"
    );

    const failed = payments.filter(
        payment => payment.status === "failed"
    );

    const revenue = successful.reduce(
        (total, payment) => total + payment.amount,
        0
    );

    setText("paymentRevenue", formatETB(revenue));
    setText("successfulPayments", successful.length);
    setText("pendingPayments", pending.length);
    setText("failedPayments", failed.length);
}


/* =========================================
   VIEW PAYMENT DETAILS
========================================= */

function viewPayment(id) {
    const payment = payments.find(item => item.id === id);

    if (!payment) return;

    activePaymentId = id;

    const details = document.getElementById("paymentDetails");

    const isPending = payment.status === "pending";

    details.innerHTML = `
        <div class="user-details-grid">

            <div class="user-detail-item">
                <span>Payment Document ID</span>
                <strong>${escapePayment(payment.id)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Transaction Reference</span>
                <strong>${escapePayment(payment.reference)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Creator</span>
                <strong>${escapePayment(payment.customer)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Email</span>
                <strong>${escapePayment(payment.email)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Plan</span>
                <strong>${escapePayment(payment.plan)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Amount</span>
                <strong>${formatETB(payment.amount)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Payment Method</span>
                <strong>${escapePayment(payment.method)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Sender Phone</span>
                <strong>${escapePayment(payment.senderPhone)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Application ID</span>
                <strong>${escapePayment(payment.applicationId)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Submitted</span>
                <strong>${formatPaymentDate(payment.date)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Status</span>
                <strong>${escapePayment(payment.status)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Receipt File</span>
                <strong>${escapePayment(payment.receipt.originalName || "Unavailable")}</strong>
            </div>

        </div>

        <div class="payment-receipt-actions" style="margin-top:20px;">

            <button
                class="admin-btn"
                data-action="receipt"
                data-id="${escapePayment(payment.id)}"
                type="button"
            >
                View Receipt
            </button>

            <div id="receiptLink"></div>

        </div>

        ${
            payment.rejectionReason
                ? `<p style="margin-top:15px;">
                    <strong>Rejection reason:</strong>
                    ${escapePayment(payment.rejectionReason)}
                   </p>`
                : ""
        }

        ${
            isPending
                ? `
                    <div class="payment-review-actions"
                         style="display:flex;gap:12px;flex-wrap:wrap;margin-top:24px;">

                        <button
                            class="admin-btn"
                            data-action="approve"
                            data-id="${escapePayment(payment.id)}"
                            type="button"
                            style="background:#16834a;color:white;"
                        >
                            Approve Payment
                        </button>

                        <button
                            class="admin-btn"
                            data-action="reject"
                            data-id="${escapePayment(payment.id)}"
                            type="button"
                            style="background:#c83d3d;color:white;"
                        >
                            Reject Payment
                        </button>

                    </div>
                `
                : ""
        }
    `;

    document.getElementById("paymentModal")
        ?.classList.add("active");

    refreshPaymentIcons();
}


/* =========================================
   SECURE RECEIPT VIEW
========================================= */

async function loadReceipt(id) {
    const linkContainer = document.getElementById("receiptLink");

    if (!linkContainer) return;

    linkContainer.textContent = "Generating secure receipt link...";

    try {
        const result = await apiRequest(
            `/api/admin/payments/${encodeURIComponent(id)}/receipt`
        );

        const link = document.createElement("a");

        link.href = result.receiptUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Open secure receipt (expires in 5 minutes)";

        linkContainer.replaceChildren(link);

    } catch (error) {
        linkContainer.textContent = error.message;
        showPaymentToast(error.message);
    }
}


/* =========================================
   APPROVE OR REJECT PAYMENT
========================================= */

async function decidePayment(id, action) {
    const payment = payments.find(item => item.id === id);

    if (!payment || payment.status !== "pending") {
        showPaymentToast("This payment is no longer pending.");
        return;
    }

    let reason = "";

    if (action === "approve") {
        if (!confirm(
            `Confirm that you verified transaction ${payment.reference} and received ${formatETB(payment.amount)}?`
        )) {
            return;
        }
    }

    if (action === "reject") {
        reason = prompt(
            "Enter the reason for rejecting this payment:"
        );

        if (reason === null) return;

        reason = reason.trim();

        if (reason.length < 5 || reason.length > 500) {
            showPaymentToast(
                "Enter a rejection reason between 5 and 500 characters."
            );
            return;
        }

        if (!confirm("Are you sure you want to reject this payment?")) {
            return;
        }
    }

    try {
        const result = await apiRequest(
            `/api/admin/payments/${encodeURIComponent(id)}/decision`,
            {
                method: "POST",
                body: JSON.stringify({
                    action,
                    reason
                })
            }
        );

        closePaymentModal();

        await loadPayments();

        renderPayments();

        showPaymentToast(result.message);

    } catch (error) {
        console.error("Payment decision error:", error);
        showPaymentToast(error.message);
    }
}


/* =========================================
   MODAL
========================================= */

function closePaymentModal() {
    document.getElementById("paymentModal")
        ?.classList.remove("active");

    activePaymentId = null;
}


/* =========================================
   CSV EXPORT
========================================= */

function exportPaymentsCSV() {
    const filtered = filteredPayments();

    if (!filtered.length) {
        showPaymentToast("No payments to export.");
        return;
    }

    const headers = [
        "Payment ID",
        "Creator",
        "Email",
        "Plan",
        "Amount",
        "Method",
        "Transaction Reference",
        "Date",
        "Status"
    ];

    const rows = filtered.map(payment => [
        payment.id,
        payment.customer,
        payment.email,
        payment.plan,
        payment.amount,
        payment.method,
        payment.reference,
        payment.date,
        payment.status
    ]);

    const csv = [
        headers,
        ...rows
    ].map(row =>
        row.map(value =>
            `"${String(value ?? "").replace(/"/g, '""')}"`
        ).join(",")
    ).join("\n");

    const blob = new Blob(
        ["\uFEFF" + csv],
        { type: "text/csv;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "creative-hub-payments.csv";
    link.click();

    URL.revokeObjectURL(url);

    showPaymentToast("Payments exported successfully.");
}


/* =========================================
   PAGINATION
========================================= */

function paymentTotalPages() {
    return Math.max(
        1,
        Math.ceil(filteredPayments().length / PAYMENTS_PER_PAGE)
    );
}


function updatePaymentPagination(total) {
    const start = total === 0
        ? 0
        : (paymentPage - 1) * PAYMENTS_PER_PAGE + 1;

    const end = Math.min(
        paymentPage * PAYMENTS_PER_PAGE,
        total
    );

    setText(
        "paymentPaginationInfo",
        `Showing ${start}-${end} of ${total} transactions`
    );

    setText(
        "paymentPage",
        `${paymentPage} / ${paymentTotalPages()}`
    );

    const previous = document.getElementById("paymentPrev");
    const next = document.getElementById("paymentNext");

    if (previous) previous.disabled = paymentPage <= 1;

    if (next) {
        next.disabled = paymentPage >= paymentTotalPages();
    }
}


/* =========================================
   HELPERS
========================================= */

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }
}


function formatETB(amount) {
    return Number(amount).toLocaleString("en-US", {
        style: "currency",
        currency: "ETB",
        maximumFractionDigits: 2
    });
}


function formatPaymentDate(date) {
    if (!date) return "Not available";

    const parsed = new Date(date);

    if (isNaN(parsed.getTime())) {
        return "Not available";
    }

    return parsed.toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}


function escapePayment(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


function safeStatus(status) {
    return ["pending", "successful", "failed"].includes(status)
        ? status
        : "pending";
}


function showPaymentToast(message) {
    const toast = document.getElementById("adminToast");

    if (!toast) {
        alert(message);
        return;
    }

    toast.textContent = message;
    toast.classList.add("show");

    setTimeout(() => {
        toast.classList.remove("show");
    }, 3500);
}


function refreshPaymentIcons() {
    if (window.lucide) {
        window.lucide.createIcons();
    }
}


/* =========================================
   SIDEBAR
========================================= */

function setupPaymentSidebar() {
    const sidebar = document.getElementById("adminSidebar");
    const toggle = document.getElementById("sidebarToggle");
    const overlay = document.getElementById("sidebarOverlay");

    toggle?.addEventListener("click", () => {
        sidebar?.classList.toggle("open");
        overlay?.classList.toggle("active");
    });

    overlay?.addEventListener("click", () => {
        sidebar?.classList.remove("open");
        overlay.classList.remove("active");
    });
}
