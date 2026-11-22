"use strict";

/* =========================================
   SUBSCRIPTION MANAGEMENT
========================================= */

const SUBSCRIPTION_STORAGE =
    "creative_hub_admin_subscriptions";

const SUBSCRIPTIONS_PER_PAGE = 8;

let subscriptions = [];

let subscriptionPage = 1;


/* =========================================
   DEMO DATA
========================================= */

const demoSubscriptions = [

    {
        id: "SUB001",
        name: "Lijalem Tamire",
        email: "lijalem@example.com",
        plan: "Premium",
        amount: 299,
        billing: "Monthly",
        startDate: "2026-11-01",
        endDate: "2026-12-01",
        status: "active",
        paymentMethod: "Telebirr"
    },

    {
        id: "SUB002",
        name: "Sara Mohammed",
        email: "sara@example.com",
        plan: "Creator",
        amount: 99,
        billing: "Monthly",
        startDate: "2026-11-05",
        endDate: "2026-12-05",
        status: "active",
        paymentMethod: "CBE"
    },

    {
        id: "SUB003",
        name: "Dawit Solomon",
        email: "dawit@example.com",
        plan: "Premium",
        amount: 299,
        billing: "Monthly",
        startDate: "2026-10-01",
        endDate: "2026-11-01",
        status: "expired",
        paymentMethod: "Bank Transfer"
    },

    {
        id: "SUB004",
        name: "Mekdes Alemu",
        email: "mekdes@example.com",
        plan: "Free",
        amount: 0,
        billing: "Free",
        startDate: "2026-11-10",
        endDate: "Lifetime",
        status: "active",
        paymentMethod: "None"
    },

    {
        id: "SUB005",
        name: "Henok Girma",
        email: "henok@example.com",
        plan: "Creator",
        amount: 99,
        billing: "Monthly",
        startDate: "2026-11-02",
        endDate: "2026-12-02",
        status: "cancelled",
        paymentMethod: "Telebirr"
    },

    {
        id: "SUB006",
        name: "Rahel Tesfaye",
        email: "rahel@example.com",
        plan: "Premium",
        amount: 299,
        billing: "Monthly",
        startDate: "2026-11-12",
        endDate: "2026-12-12",
        status: "active",
        paymentMethod: "Card"
    },

    {
        id: "SUB007",
        name: "Yohannes Bekele",
        email: "yohannes@example.com",
        plan: "Creator",
        amount: 99,
        billing: "Monthly",
        startDate: "2026-11-15",
        endDate: "2026-12-15",
        status: "pending",
        paymentMethod: "Bank Transfer"
    },

    {
        id: "SUB008",
        name: "Hana Worku",
        email: "hana@example.com",
        plan: "Free",
        amount: 0,
        billing: "Free",
        startDate: "2026-11-16",
        endDate: "Lifetime",
        status: "active",
        paymentMethod: "None"
    },

    {
        id: "SUB009",
        name: "Abebe Kebede",
        email: "abebe@example.com",
        plan: "Creator",
        amount: 99,
        billing: "Monthly",
        startDate: "2026-11-17",
        endDate: "2026-12-17",
        status: "active",
        paymentMethod: "CBE"
    },

    {
        id: "SUB010",
        name: "Tigist Workneh",
        email: "tigist@example.com",
        plan: "Premium",
        amount: 299,
        billing: "Monthly",
        startDate: "2026-11-18",
        endDate: "2026-12-18",
        status: "active",
        paymentMethod: "Telebirr"
    }

];


/* =========================================
   INITIALIZATION
========================================= */

document.addEventListener("DOMContentLoaded", () => {

    loadSubscriptions();

    setupSubscriptionEvents();

    renderSubscriptions();

    updateSubscriptionStatistics();

    setupSubscriptionSidebar();

    refreshSubscriptionIcons();

});


/* =========================================
   STORAGE
========================================= */

function loadSubscriptions() {

    const saved = localStorage.getItem(
        SUBSCRIPTION_STORAGE
    );


    if (saved) {

        try {

            subscriptions = JSON.parse(saved);

        } catch {

            subscriptions = [...demoSubscriptions];

            saveSubscriptions();

        }

    } else {

        subscriptions = [...demoSubscriptions];

        saveSubscriptions();

    }

}


function saveSubscriptions() {

    localStorage.setItem(
        SUBSCRIPTION_STORAGE,
        JSON.stringify(subscriptions)
    );

}


/* =========================================
   EVENTS
========================================= */

function setupSubscriptionEvents() {

    document.getElementById("subscriptionSearch")
        .addEventListener("input", () => {

            subscriptionPage = 1;

            renderSubscriptions();

        });


    document.getElementById("planFilter")
        .addEventListener("change", () => {

            subscriptionPage = 1;

            renderSubscriptions();

        });


    document.getElementById("subscriptionStatusFilter")
        .addEventListener("change", () => {

            subscriptionPage = 1;

            renderSubscriptions();

        });


    document.getElementById("exportSubscriptions")
        .addEventListener("click", exportSubscriptionsCSV);


    document.getElementById("subscriptionPrev")
        .addEventListener("click", () => {

            if (subscriptionPage > 1) {

                subscriptionPage--;

                renderSubscriptions();

            }

        });


    document.getElementById("subscriptionNext")
        .addEventListener("click", () => {

            if (
                subscriptionPage <
                subscriptionTotalPages()
            ) {

                subscriptionPage++;

                renderSubscriptions();

            }

        });


    document.getElementById("subscriptionsTableBody")
        .addEventListener("click", event => {

            const button = event.target.closest(
                "[data-action]"
            );

            if (!button) return;


            const action = button.dataset.action;

            const id = button.dataset.id;


            if (action === "view") {

                viewSubscription(id);

            }


            if (action === "cancel") {

                cancelSubscription(id);

            }


            if (action === "renew") {

                renewSubscription(id);

            }

        });


    document.getElementById("closeSubscriptionModal")
        .addEventListener("click", closeSubscriptionModal);


    document.getElementById("subscriptionModal")
        .addEventListener("click", event => {

            if (
                event.target.id ===
                "subscriptionModal"
            ) {

                closeSubscriptionModal();

            }

        });


    document.getElementById("adminLogout")
        .addEventListener("click", () => {

            if (confirm("Are you sure you want to logout?")) {

                window.location.href = "../login.html";

            }

        });


    document.getElementById("notificationBtn")
        .addEventListener("click", () => {

            showSubscriptionToast("No new notifications.");

        });

}


/* =========================================
   FILTER
========================================= */

function filteredSubscriptions() {

    const search = document
        .getElementById("subscriptionSearch")
        .value
        .toLowerCase()
        .trim();


    const plan = document
        .getElementById("planFilter")
        .value;


    const status = document
        .getElementById("subscriptionStatusFilter")
        .value;


    return subscriptions.filter(subscription => {

        const matchesSearch =

            subscription.name.toLowerCase().includes(search) ||

            subscription.email.toLowerCase().includes(search) ||

            subscription.id.toLowerCase().includes(search);


        const matchesPlan =

            plan === "all" ||

            subscription.plan === plan;


        const matchesStatus =

            status === "all" ||

            subscription.status === status;


        return (
            matchesSearch &&
            matchesPlan &&
            matchesStatus
        );

    });

}


/* =========================================
   RENDER
========================================= */

function renderSubscriptions() {

    const tbody = document.getElementById(
        "subscriptionsTableBody"
    );


    const filtered = filteredSubscriptions();


    const totalPages = subscriptionTotalPages();


    if (subscriptionPage > totalPages) {

        subscriptionPage = totalPages;

    }


    const start = (
        subscriptionPage - 1
    ) * SUBSCRIPTIONS_PER_PAGE;


    const visible = filtered.slice(
        start,
        start + SUBSCRIPTIONS_PER_PAGE
    );


    if (!visible.length) {

        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="table-empty">
                    No subscriptions found.
                </td>
            </tr>
        `;

    } else {

        tbody.innerHTML = visible.map(subscription => `

            <tr>

                <td>

                    <div class="user-table-info">

                        <strong>${safeSubscription(subscription.name)}</strong>

                        <span>${safeSubscription(subscription.email)}</span>

                    </div>

                </td>

                <td>

                    <span class="role-badge role-${subscription.plan.toLowerCase()}">
                        ${safeSubscription(subscription.plan)}
                    </span>

                </td>

                <td>
                    ${formatSubscriptionETB(subscription.amount)}
                </td>

                <td>
                    ${safeSubscription(subscription.billing)}
                </td>

                <td>
                    ${formatSubscriptionDate(subscription.startDate)}
                </td>

                <td>
                    ${safeSubscription(subscription.endDate)}
                </td>

                <td>

                    <span class="status-badge status-${subscription.status}">
                        ${safeSubscription(subscription.status)}
                    </span>

                </td>

                <td>

                    <div class="user-actions">

                        <button
                            class="user-action-btn"
                            data-action="view"
                            data-id="${safeSubscription(subscription.id)}"
                            title="View Details"
                        >
                            <i data-lucide="eye"></i>
                        </button>

                        ${
                            subscription.status === "active"
                            && subscription.plan !== "Free"
                            ? `
                                <button
                                    class="user-action-btn delete"
                                    data-action="cancel"
                                    data-id="${safeSubscription(subscription.id)}"
                                    title="Cancel Subscription"
                                >
                                    <i data-lucide="x-circle"></i>
                                </button>
                            `
                            : ""
                        }

                        ${
                            subscription.status === "expired"
                            || subscription.status === "cancelled"
                            ? `
                                <button
                                    class="user-action-btn"
                                    data-action="renew"
                                    data-id="${safeSubscription(subscription.id)}"
                                    title="Renew Subscription"
                                >
                                    <i data-lucide="refresh-cw"></i>
                                </button>
                            `
                            : ""
                        }

                    </div>

                </td>

            </tr>

        `).join("");

    }


    updateSubscriptionPagination(filtered.length);

    updateSubscriptionStatistics();

    refreshSubscriptionIcons();

}


/* =========================================
   STATISTICS
========================================= */

function updateSubscriptionStatistics() {

    const active = subscriptions.filter(
        subscription => subscription.status === "active"
    );


    const expired = subscriptions.filter(
        subscription => subscription.status === "expired"
    );


    const free = subscriptions.filter(
        subscription => subscription.plan === "Free"
    );


    const creator = subscriptions.filter(
        subscription => subscription.plan === "Creator"
    );


    const premium = subscriptions.filter(
        subscription => subscription.plan === "Premium"
    );


    const monthlyRevenue = active.reduce(
        (total, subscription) => {

            if (subscription.billing === "Monthly") {

                return total + Number(subscription.amount);

            }

            return total;

        },
        0
    );


    document.getElementById(
        "totalSubscriptions"
    ).textContent = subscriptions.length;


    document.getElementById(
        "activeSubscriptions"
    ).textContent = active.length;


    document.getElementById(
        "expiredSubscriptions"
    ).textContent = expired.length;


    document.getElementById(
        "monthlyRevenue"
    ).textContent = formatSubscriptionETB(monthlyRevenue);


    document.getElementById(
        "freeSubscribers"
    ).textContent = `${free.length} subscribers`;


    document.getElementById(
        "creatorSubscribers"
    ).textContent = `${creator.length} subscribers`;


    document.getElementById(
        "premiumSubscribers"
    ).textContent = `${premium.length} subscribers`;


    document.getElementById(
        "allMembers"
    ).textContent = subscriptions.length;

}


/* =========================================
   VIEW DETAILS
========================================= */

function viewSubscription(id) {

    const subscription = subscriptions.find(
        item => item.id === id
    );

    if (!subscription) return;


    document.getElementById(
        "subscriptionDetails"
    ).innerHTML = `

        <div class="user-details-grid">

            <div class="user-detail-item">
                <span>Subscription ID</span>
                <strong>${safeSubscription(subscription.id)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Subscriber</span>
                <strong>${safeSubscription(subscription.name)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Email</span>
                <strong>${safeSubscription(subscription.email)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Plan</span>
                <strong>${safeSubscription(subscription.plan)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Price</span>
                <strong>${formatSubscriptionETB(subscription.amount)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Billing</span>
                <strong>${safeSubscription(subscription.billing)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Start Date</span>
                <strong>${formatSubscriptionDate(subscription.startDate)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Expiry Date</span>
                <strong>${safeSubscription(subscription.endDate)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Payment Method</span>
                <strong>${safeSubscription(subscription.paymentMethod)}</strong>
            </div>

            <div class="user-detail-item">
                <span>Status</span>
                <strong>${safeSubscription(subscription.status)}</strong>
            </div>

        </div>

    `;


    document.getElementById(
        "subscriptionModal"
    ).classList.add("active");

}


/* =========================================
   CANCEL SUBSCRIPTION
========================================= */

function cancelSubscription(id) {

    const subscription = subscriptions.find(
        item => item.id === id
    );

    if (!subscription) return;


    if (subscription.plan === "Free") {

        showSubscriptionToast(
            "Free subscriptions cannot be cancelled."
        );

        return;

    }


    if (subscription.status !== "active") {

        showSubscriptionToast(
            "This subscription is not active."
        );

        return;

    }


    const confirmed = confirm(
        `Cancel ${subscription.name}'s ${subscription.plan} subscription?`
    );


    if (!confirmed) return;


    subscription.status = "cancelled";

    subscription.cancelledAt =
        new Date().toISOString();


    saveSubscriptions();

    renderSubscriptions();

    showSubscriptionToast(
        "Subscription cancelled."
    );

}


/* =========================================
   RENEW SUBSCRIPTION
========================================= */

function renewSubscription(id) {

    const subscription = subscriptions.find(
        item => item.id === id
    );

    if (!subscription) return;


    if (subscription.plan === "Free") {

        showSubscriptionToast(
            "Free plan does not require renewal."
        );

        return;

    }


    const confirmed = confirm(
        `Renew ${subscription.name}'s ${subscription.plan} subscription?`
    );


    if (!confirmed) return;


    const now = new Date();


    subscription.status = "active";

    subscription.startDate =
        now.toISOString().split("T")[0];


    const nextMonth = new Date(now);

    nextMonth.setMonth(nextMonth.getMonth() + 1);


    subscription.endDate =
        nextMonth.toISOString().split("T")[0];


    saveSubscriptions();

    renderSubscriptions();

    showSubscriptionToast(
        "Subscription renewed."
    );

}


/* =========================================
   EXPORT CSV
========================================= */

function exportSubscriptionsCSV() {

    const filtered = filteredSubscriptions();


    if (!filtered.length) {

        showSubscriptionToast(
            "No subscriptions to export."
        );

        return;

    }


    const headers = [

        "Subscription ID",

        "Name",

        "Email",

        "Plan",

        "Amount",

        "Billing",

        "Start Date",

        "Expiry Date",

        "Status",

        "Payment Method"

    ];


    const rows = filtered.map(subscription => [

        subscription.id,

        subscription.name,

        subscription.email,

        subscription.plan,

        subscription.amount,

        subscription.billing,

        subscription.startDate,

        subscription.endDate,

        subscription.status,

        subscription.paymentMethod

    ]);


    const csv = [

        headers.join(","),

        ...rows.map(row =>

            row.map(value =>

                `"${String(value).replace(/"/g, '""')}"`

            ).join(",")

        )

    ].join("\n");


    const blob = new Blob(
        ["\uFEFF" + csv],
        {
            type: "text/csv;charset=utf-8"
        }
    );


    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download = "creative-hub-subscriptions.csv";

    link.click();

    URL.revokeObjectURL(url);


    showSubscriptionToast(
        "Subscriptions exported successfully."
    );

}


/* =========================================
   PAGINATION
========================================= */

function subscriptionTotalPages() {

    return Math.max(
        1,
        Math.ceil(
            filteredSubscriptions().length /
            SUBSCRIPTIONS_PER_PAGE
        )
    );

}


function updateSubscriptionPagination(total) {

    const start = total === 0
        ? 0
        : (subscriptionPage - 1) *
            SUBSCRIPTIONS_PER_PAGE + 1;


    const end = Math.min(
        subscriptionPage * SUBSCRIPTIONS_PER_PAGE,
        total
    );


    document.getElementById(
        "subscriptionPaginationInfo"
    ).textContent =
        `Showing ${start}-${end} of ${total} subscriptions`;


    document.getElementById(
        "subscriptionPage"
    ).textContent =
        `${subscriptionPage} / ${subscriptionTotalPages()}`;


    document.getElementById(
        "subscriptionPrev"
    ).disabled =
        subscriptionPage <= 1;


    document.getElementById(
        "subscriptionNext"
    ).disabled =
        subscriptionPage >= subscriptionTotalPages();

}


/* =========================================
   HELPERS
========================================= */

function formatSubscriptionETB(amount) {

    return Number(amount).toLocaleString(
        "en-US",
        {
            style: "currency",
            currency: "ETB",
            maximumFractionDigits: 2
        }
    );

}


function formatSubscriptionDate(date) {

    if (!date) return "N/A";

    if (date === "Lifetime") return "Lifetime";


    const parsed = new Date(date);

    if (isNaN(parsed.getTime())) return date;


    return parsed.toLocaleDateString(
        "en-US",
        {
            year: "numeric",
            month: "short",
            day: "numeric"
        }
    );

}


function safeSubscription(value) {

    return String(value ?? "")

        .replace(/&/g, "&amp;")

        .replace(/</g, "&lt;")

        .replace(/>/g, "&gt;")

        .replace(/"/g, "&quot;")

        .replace(/'/g, "&#039;");

}


function showSubscriptionToast(message) {

    const toast = document.getElementById(
        "adminToast"
    );

    toast.textContent = message;

    toast.classList.add("show");


    setTimeout(() => {

        toast.classList.remove("show");

    }, 3000);

}


function closeSubscriptionModal() {

    document.getElementById(
        "subscriptionModal"
    ).classList.remove("active");

}


function refreshSubscriptionIcons() {

    if (window.lucide) {

        lucide.createIcons();

    }

}


/* =========================================
   SIDEBAR
========================================= */

function setupSubscriptionSidebar() {

    const sidebar = document.getElementById(
        "adminSidebar"
    );

    const toggle = document.getElementById(
        "sidebarToggle"
    );

    const overlay = document.getElementById(
        "sidebarOverlay"
    );


    toggle.addEventListener("click", () => {

        sidebar.classList.toggle("open");

        overlay.classList.toggle("active");

    });


    overlay.addEventListener("click", () => {

        sidebar.classList.remove("open");

        overlay.classList.remove("active");

    });

}