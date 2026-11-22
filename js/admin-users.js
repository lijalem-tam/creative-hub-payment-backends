/* =========================================
   ETHIOPIAN CREATIVE HUB
   ADMIN USER MANAGEMENT
========================================= */

"use strict";

/* =========================================
   STORAGE
========================================= */

const STORAGE_KEY = "creative_hub_admin_users";

const USERS_PER_PAGE = 8;

let currentPage = 1;

let currentUsers = [];

let selectedUserId = null;


/* =========================================
   DEMO USERS
========================================= */

const demoUsers = [

    {
        id: "USR001",
        name: "Lijalem Tamire",
        email: "lijalem@example.com",
        role: "creator",
        status: "active",
        joined: "2026-10-20",
        location: "Addis Ababa",
        phone: "+251911000001"
    },

    {
        id: "USR002",
        name: "Abebe Kebede",
        email: "abebe@example.com",
        role: "creator",
        status: "active",
        joined: "2026-10-19",
        location: "Addis Ababa",
        phone: "+251911000002"
    },

    {
        id: "USR003",
        name: "Sara Mohammed",
        email: "sara@example.com",
        role: "client",
        status: "active",
        joined: "2026-10-18",
        location: "Adama",
        phone: "+251911000003"
    },

    {
        id: "USR004",
        name: "Dawit Solomon",
        email: "dawit@example.com",
        role: "creator",
        status: "pending",
        joined: "2026-10-17",
        location: "Bahir Dar",
        phone: "+251911000004"
    },

    {
        id: "USR005",
        name: "Mekdes Alemu",
        email: "mekdes@example.com",
        role: "client",
        status: "active",
        joined: "2026-10-16",
        location: "Hawassa",
        phone: "+251911000005"
    },

    {
        id: "USR006",
        name: "Henok Girma",
        email: "henok@example.com",
        role: "creator",
        status: "suspended",
        joined: "2026-10-15",
        location: "Addis Ababa",
        phone: "+251911000006"
    },

    {
        id: "USR007",
        name: "Rahel Tesfaye",
        email: "rahel@example.com",
        role: "creator",
        status: "active",
        joined: "2026-10-14",
        location: "Dire Dawa",
        phone: "+251911000007"
    },

    {
        id: "USR008",
        name: "Admin User",
        email: "admin@example.com",
        role: "admin",
        status: "active",
        joined: "2026-10-10",
        location: "Addis Ababa",
        phone: "+251911000008"
    },

    {
        id: "USR009",
        name: "Yohannes Bekele",
        email: "yohannes@example.com",
        role: "creator",
        status: "pending",
        joined: "2026-10-09",
        location: "Jimma",
        phone: "+251911000009"
    },

    {
        id: "USR010",
        name: "Hana Worku",
        email: "hana@example.com",
        role: "client",
        status: "active",
        joined: "2026-10-08",
        location: "Addis Ababa",
        phone: "+251911000010"
    }

];


/* =========================================
   INITIALIZATION
========================================= */

document.addEventListener("DOMContentLoaded", () => {

    initializeUsers();

    setupEventListeners();

    renderUsers();

    updateStatistics();

    setupSidebar();

    updateIcons();

});


/* =========================================
   INITIALIZE USERS
========================================= */

function initializeUsers() {

    const storedUsers = localStorage.getItem(STORAGE_KEY);

    if (storedUsers) {

        try {

            currentUsers = JSON.parse(storedUsers);

        } catch (error) {

            console.error("Failed to load users:", error);

            currentUsers = [...demoUsers];

            saveUsers();

        }

    } else {

        currentUsers = [...demoUsers];

        saveUsers();

    }

}


/* =========================================
   SAVE USERS
========================================= */

function saveUsers() {

    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(currentUsers)
    );

}


/* =========================================
   EVENT LISTENERS
========================================= */

function setupEventListeners() {

    const searchInput =
        document.getElementById("userSearch");

    const roleFilter =
        document.getElementById("roleFilter");

    const statusFilter =
        document.getElementById("statusFilter");

    const exportButton =
        document.getElementById("exportUsers");

    const previousButton =
        document.getElementById("previousPage");

    const nextButton =
        document.getElementById("nextPage");

    const usersTable =
        document.getElementById("usersTableBody");

    const editForm =
        document.getElementById("editUserForm");

    const closeUserModal =
        document.getElementById("closeUserModal");

    const closeEditModal =
        document.getElementById("closeEditModal");

    const cancelEdit =
        document.getElementById("cancelEdit");

    const logoutButton =
        document.getElementById("adminLogout");

    const notificationButton =
        document.getElementById("notificationBtn");


    /* SEARCH */

    searchInput.addEventListener("input", () => {

        currentPage = 1;

        renderUsers();

    });


    /* ROLE FILTER */

    roleFilter.addEventListener("change", () => {

        currentPage = 1;

        renderUsers();

    });


    /* STATUS FILTER */

    statusFilter.addEventListener("change", () => {

        currentPage = 1;

        renderUsers();

    });


    /* EXPORT */

    exportButton.addEventListener(
        "click",
        exportUsersCSV
    );


    /* PAGINATION */

    previousButton.addEventListener("click", () => {

        if (currentPage > 1) {

            currentPage--;

            renderUsers();

        }

    });


    nextButton.addEventListener("click", () => {

        const totalPages = getTotalPages();

        if (currentPage < totalPages) {

            currentPage++;

            renderUsers();

        }

    });


    /* TABLE ACTIONS */

    usersTable.addEventListener("click", (event) => {

        const button = event.target.closest(
            "[data-action]"
        );

        if (!button) return;

        const action = button.dataset.action;

        const userId = button.dataset.id;

        if (action === "view") {

            viewUser(userId);

        }

        if (action === "edit") {

            editUser(userId);

        }

        if (action === "toggle") {

            toggleUserStatus(userId);

        }

        if (action === "delete") {

            deleteUser(userId);

        }

    });


    /* EDIT FORM */

    editForm.addEventListener("submit", (event) => {

        event.preventDefault();

        saveEditedUser();

    });


    /* MODAL CLOSING */

    closeUserModal.addEventListener(
        "click",
        () => closeModal("userModal")
    );

    closeEditModal.addEventListener(
        "click",
        () => closeModal("editUserModal")
    );

    cancelEdit.addEventListener(
        "click",
        () => closeModal("editUserModal")
    );


    /* CLOSE MODAL OUTSIDE */

    document.querySelectorAll(
        ".admin-modal-overlay"
    ).forEach((overlay) => {

        overlay.addEventListener("click", (event) => {

            if (event.target === overlay) {

                overlay.classList.remove("active");

            }

        });

    });


    /* LOGOUT */

    logoutButton.addEventListener("click", () => {

        const confirmed = confirm(
            "Are you sure you want to logout?"
        );

        if (confirmed) {

            window.location.href = "../login.html";

        }

    });


    /* NOTIFICATIONS */

    notificationButton.addEventListener("click", () => {

        showToast("No new notifications.");

    });

}


/* =========================================
   FILTER USERS
========================================= */

function getFilteredUsers() {

    const searchTerm = document
        .getElementById("userSearch")
        .value
        .toLowerCase()
        .trim();

    const selectedRole = document
        .getElementById("roleFilter")
        .value;

    const selectedStatus = document
        .getElementById("statusFilter")
        .value;


    return currentUsers.filter((user) => {

        const matchesSearch =

            user.name.toLowerCase().includes(searchTerm) ||

            user.email.toLowerCase().includes(searchTerm) ||

            user.id.toLowerCase().includes(searchTerm);


        const matchesRole =

            selectedRole === "all" ||

            user.role === selectedRole;


        const matchesStatus =

            selectedStatus === "all" ||

            user.status === selectedStatus;


        return (
            matchesSearch &&
            matchesRole &&
            matchesStatus
        );

    });

}


/* =========================================
   RENDER USERS
========================================= */

function renderUsers() {

    const tableBody =
        document.getElementById("usersTableBody");

    const filteredUsers = getFilteredUsers();

    const totalPages = Math.max(
        1,
        Math.ceil(filteredUsers.length / USERS_PER_PAGE)
    );


    if (currentPage > totalPages) {

        currentPage = totalPages;

    }


    const startIndex =
        (currentPage - 1) * USERS_PER_PAGE;


    const pageUsers = filteredUsers.slice(
        startIndex,
        startIndex + USERS_PER_PAGE
    );


    if (pageUsers.length === 0) {

        tableBody.innerHTML = `
            <tr>
                <td colspan="5" class="table-empty">
                    No users found.
                </td>
            </tr>
        `;

    } else {

        tableBody.innerHTML = pageUsers
            .map(createUserRow)
            .join("");

    }


    updatePagination(filteredUsers.length);

    updateStatistics();

    updateIcons();

}


/* =========================================
   USER ROW
========================================= */

function createUserRow(user) {

    const initials = getInitials(user.name);

    const safeName = escapeHTML(user.name);

    const safeEmail = escapeHTML(user.email);

    const safeId = escapeHTML(user.id);

    const formattedDate = formatDate(user.joined);


    return `

        <tr>

            <td>

                <div class="user-table-profile">

                    <div class="user-table-avatar">
                        ${initials}
                    </div>

                    <div class="user-table-info">

                        <strong>${safeName}</strong>

                        <span>${safeEmail}</span>

                    </div>

                </div>

            </td>


            <td>

                <span class="role-badge role-${user.role}">
                    ${escapeHTML(user.role)}
                </span>

            </td>


            <td>

                <span class="status-badge status-${user.status}">
                    ${escapeHTML(user.status)}
                </span>

            </td>


            <td>${formattedDate}</td>


            <td>

                <div class="user-actions">

                    <button
                        class="user-action-btn"
                        data-action="view"
                        data-id="${safeId}"
                        title="View Details"
                    >
                        <i data-lucide="eye"></i>
                    </button>


                    <button
                        class="user-action-btn"
                        data-action="edit"
                        data-id="${safeId}"
                        title="Edit User"
                    >
                        <i data-lucide="pencil"></i>
                    </button>


                    <button
                        class="user-action-btn"
                        data-action="toggle"
                        data-id="${safeId}"
                        title="${
                            user.status === "suspended"
                                ? "Activate User"
                                : "Suspend User"
                        }"
                    >
                        <i data-lucide="${
                            user.status === "suspended"
                                ? "user-check"
                                : "user-x"
                        }"></i>
                    </button>


                    <button
                        class="user-action-btn delete"
                        data-action="delete"
                        data-id="${safeId}"
                        title="Delete User"
                    >
                        <i data-lucide="trash-2"></i>
                    </button>

                </div>

            </td>

        </tr>

    `;

}


/* =========================================
   STATISTICS
========================================= */

function updateStatistics() {

    const totalUsers = currentUsers.length;

    const creators = currentUsers.filter(
        user => user.role === "creator"
    ).length;

    const activeUsers = currentUsers.filter(
        user => user.status === "active"
    ).length;

    const suspendedUsers = currentUsers.filter(
        user => user.status === "suspended"
    ).length;


    document.getElementById("usersTotal").textContent =
        totalUsers;


    document.getElementById("creatorsTotal").textContent =
        creators;


    document.getElementById("activeTotal").textContent =
        activeUsers;


    document.getElementById("suspendedTotal").textContent =
        suspendedUsers;

}


/* =========================================
   VIEW USER
========================================= */

function viewUser(userId) {

    const user = findUser(userId);

    if (!user) return;


    const modalContent =
        document.getElementById("userModalContent");


    modalContent.innerHTML = `

        <div class="user-details-grid">

            <div class="user-detail-item">

                <span>Full Name</span>

                <strong>${escapeHTML(user.name)}</strong>

            </div>


            <div class="user-detail-item">

                <span>User ID</span>

                <strong>${escapeHTML(user.id)}</strong>

            </div>


            <div class="user-detail-item">

                <span>Email</span>

                <strong>${escapeHTML(user.email)}</strong>

            </div>


            <div class="user-detail-item">

                <span>Account Type</span>

                <strong>${escapeHTML(user.role)}</strong>

            </div>


            <div class="user-detail-item">

                <span>Status</span>

                <strong>${escapeHTML(user.status)}</strong>

            </div>


            <div class="user-detail-item">

                <span>Registration Date</span>

                <strong>${formatDate(user.joined)}</strong>

            </div>


            <div class="user-detail-item">

                <span>Location</span>

                <strong>${escapeHTML(user.location || "Not provided")}</strong>

            </div>


            <div class="user-detail-item">

                <span>Phone</span>

                <strong>${escapeHTML(user.phone || "Not provided")}</strong>

            </div>

        </div>

    `;


    openModal("userModal");

}


/* =========================================
   EDIT USER
========================================= */

function editUser(userId) {

    const user = findUser(userId);

    if (!user) return;


    document.getElementById("editUserId").value =
        user.id;


    document.getElementById("editName").value =
        user.name;


    document.getElementById("editEmail").value =
        user.email;


    document.getElementById("editRole").value =
        user.role;


    document.getElementById("editStatus").value =
        user.status;


    openModal("editUserModal");

}


/* =========================================
   SAVE EDITED USER
========================================= */

function saveEditedUser() {

    const userId = document
        .getElementById("editUserId")
        .value;


    const name = document
        .getElementById("editName")
        .value
        .trim();


    const email = document
        .getElementById("editEmail")
        .value
        .trim();


    const role = document
        .getElementById("editRole")
        .value;


    const status = document
        .getElementById("editStatus")
        .value;


    const user = findUser(userId);

    if (!user) {

        showToast("User not found.");

        return;

    }


    /* CHECK DUPLICATE EMAIL */

    const duplicateEmail = currentUsers.some(
        existingUser =>

            existingUser.id !== userId &&

            existingUser.email.toLowerCase() ===
                email.toLowerCase()

    );


    if (duplicateEmail) {

        showToast("Email already exists.");

        return;

    }


    user.name = name;

    user.email = email;

    user.role = role;

    user.status = status;


    saveUsers();

    closeModal("editUserModal");

    renderUsers();

    showToast("User updated successfully.");

}


/* =========================================
   TOGGLE USER STATUS
========================================= */

function toggleUserStatus(userId) {

    const user = findUser(userId);

    if (!user) return;


    if (user.role === "admin") {

        showToast("Admin accounts cannot be suspended.");

        return;

    }


    if (user.status === "suspended") {

        user.status = "active";

        showToast("User activated successfully.");

    } else {

        const confirmed = confirm(
            `Suspend ${user.name}?`
        );

        if (!confirmed) return;

        user.status = "suspended";

        showToast("User suspended.");

    }


    saveUsers();

    renderUsers();

}


/* =========================================
   DELETE USER
========================================= */

function deleteUser(userId) {

    const user = findUser(userId);

    if (!user) return;


    if (user.role === "admin") {

        showToast("Admin accounts cannot be deleted.");

        return;

    }


    const confirmed = confirm(
        `Are you sure you want to delete ${user.name}? This action cannot be undone.`
    );


    if (!confirmed) return;


    currentUsers = currentUsers.filter(
        existingUser => existingUser.id !== userId
    );


    saveUsers();

    renderUsers();

    showToast("User deleted successfully.");

}


/* =========================================
   EXPORT CSV
========================================= */

function exportUsersCSV() {

    const users = getFilteredUsers();

    if (users.length === 0) {

        showToast("No users available to export.");

        return;

    }


    const headers = [
        "ID",
        "Name",
        "Email",
        "Role",
        "Status",
        "Joined",
        "Location",
        "Phone"
    ];


    const rows = users.map(user => [

        user.id,

        user.name,

        user.email,

        user.role,

        user.status,

        user.joined,

        user.location || "",

        user.phone || ""

    ]);


    const csvContent = [

        headers.join(","),

        ...rows.map(row =>

            row.map(value =>

                `"${String(value).replace(/"/g, '""')}"`

            ).join(",")

        )

    ].join("\n");


    const blob = new Blob(
        ["\uFEFF" + csvContent],
        {
            type: "text/csv;charset=utf-8;"
        }
    );


    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download = "creative-hub-users.csv";

    link.click();

    URL.revokeObjectURL(url);


    showToast("CSV exported successfully.");

}


/* =========================================
   PAGINATION
========================================= */

function getTotalPages() {

    const filteredUsers = getFilteredUsers();

    return Math.max(
        1,
        Math.ceil(
            filteredUsers.length / USERS_PER_PAGE
        )
    );

}


function updatePagination(totalUsers) {

    const totalPages = Math.max(
        1,
        Math.ceil(totalUsers / USERS_PER_PAGE)
    );


    const start = totalUsers === 0
        ? 0
        : (currentPage - 1) * USERS_PER_PAGE + 1;


    const end = Math.min(
        currentPage * USERS_PER_PAGE,
        totalUsers
    );


    document.getElementById("paginationInfo").textContent =

        `Showing ${start}-${end} of ${totalUsers} users`;


    document.getElementById("currentPage").textContent =

        `${currentPage} / ${totalPages}`;


    document.getElementById("previousPage").disabled =

        currentPage <= 1;


    document.getElementById("nextPage").disabled =

        currentPage >= totalPages;

}


/* =========================================
   USER HELPERS
========================================= */

function findUser(userId) {

    return currentUsers.find(
        user => user.id === userId
    );

}


function getInitials(name) {

    return name

        .split(" ")

        .map(word => word.charAt(0))

        .slice(0, 2)

        .join("")

        .toUpperCase();

}


function formatDate(dateString) {

    if (!dateString) return "Unknown";

    const date = new Date(dateString);

    if (isNaN(date.getTime())) {

        return dateString;

    }


    return date.toLocaleDateString(
        "en-US",
        {
            year: "numeric",
            month: "short",
            day: "numeric"
        }
    );

}


/* =========================================
   HTML ESCAPE
========================================= */

function escapeHTML(value) {

    return String(value ?? "")

        .replace(/&/g, "&amp;")

        .replace(/</g, "&lt;")

        .replace(/>/g, "&gt;")

        .replace(/"/g, "&quot;")

        .replace(/'/g, "&#039;");

}


/* =========================================
   MODALS
========================================= */

function openModal(modalId) {

    document
        .getElementById(modalId)
        .classList.add("active");

}


function closeModal(modalId) {

    document
        .getElementById(modalId)
        .classList.remove("active");

}


/* =========================================
   TOAST
========================================= */

let toastTimer;


function showToast(message) {

    const toast = document.getElementById("adminToast");


    if (!toast) {

        alert(message);

        return;

    }


    toast.textContent = message;

    toast.classList.add("show");


    clearTimeout(toastTimer);


    toastTimer = setTimeout(() => {

        toast.classList.remove("show");

    }, 3000);

}


/* =========================================
   SIDEBAR
========================================= */

function setupSidebar() {

    const sidebar =
        document.getElementById("adminSidebar");

    const toggle =
        document.getElementById("sidebarToggle");

    const overlay =
        document.getElementById("sidebarOverlay");


    if (!sidebar || !toggle || !overlay) return;


    toggle.addEventListener("click", () => {

        sidebar.classList.toggle("open");

        overlay.classList.toggle("active");

    });


    overlay.addEventListener("click", () => {

        sidebar.classList.remove("open");

        overlay.classList.remove("active");

    });


    document.querySelectorAll(
        ".admin-nav-link"
    ).forEach(link => {

        link.addEventListener("click", () => {

            if (window.innerWidth <= 900) {

                sidebar.classList.remove("open");

                overlay.classList.remove("active");

            }

        });

    });

}


/* =========================================
   LUCIDE ICONS
========================================= */

function updateIcons() {

    if (window.lucide) {

        lucide.createIcons();

    }

}