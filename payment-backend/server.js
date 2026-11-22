
"use strict";

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const multer = require("multer");
const crypto = require("crypto");

const cloudinary = require("./cloudinary");
const { db, auth } = require("./firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");

const app = express();
const PORT = process.env.PORT || 5000;

const MAX_FILE_SIZE = 5 * 1024 * 1024;

/* =====================================
   AVAILABLE PLANS
===================================== */

const PLANS = {
    creator: {
        name: "Creator",
        amount: 99
    },
    premium: {
        name: "Premium",
        amount: 299
    }
};

/* =====================================
   CONFIGURATION
===================================== */

const allowedOrigins = (
    process.env.FRONTEND_ORIGINS ||
    "http://localhost:5500,http://127.0.0.1:5500"
)
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean);

app.disable("x-powered-by");

app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(new Error("Origin not allowed by CORS."));
    }
}));

app.use(express.json({ limit: "1mb" }));

/* =====================================
   MULTER CONFIGURATION
===================================== */

const upload = multer({
    storage: multer.memoryStorage(),

    limits: {
        fileSize: MAX_FILE_SIZE,
        files: 1
    },

    fileFilter(req, file, callback) {
        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.mimetype)) {
            return callback(
                new Error("Only JPG, PNG and WEBP receipts are allowed.")
            );
        }

        callback(null, true);
    }
});


/* =====================================
   PORTFOLIO UPLOAD CONFIGURATION
===================================== */

const MAX_PORTFOLIO_FILE_SIZE = 50 * 1024 * 1024;

const portfolioUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: MAX_PORTFOLIO_FILE_SIZE,
        files: 1
    },
    fileFilter(req, file, callback) {
        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp",
            "video/mp4",
            "video/webm"
        ];

        if (!allowedTypes.includes(file.mimetype)) {
            return callback(
                new Error("Portfolio files must be JPG, PNG, WEBP, MP4 or WEBM.")
            );
        }

        callback(null, true);
    }
});
/* =====================================
   FILE SIGNATURE VALIDATION
===================================== */

function validateFileSignature(file) {
    if (!file || !file.buffer) {
        return false;
    }

    const buffer = file.buffer;

    if (file.mimetype === "image/jpeg") {
        return (
            buffer.length >= 3 &&
            buffer[0] === 0xff &&
            buffer[1] === 0xd8 &&
            buffer[2] === 0xff
        );
    }

    if (file.mimetype === "image/png") {
        return buffer.subarray(0, 8).equals(
            Buffer.from([
                0x89, 0x50, 0x4e, 0x47,
                0x0d, 0x0a, 0x1a, 0x0a
            ])
        );
    }

    if (file.mimetype === "image/webp") {
        return (
            buffer.toString("ascii", 0, 4) === "RIFF" &&
            buffer.toString("ascii", 8, 12) === "WEBP"
        );
    }

    return false;
}


/* =====================================
   ADMIN AUTHORIZATION
===================================== */

async function requireAdmin(req, res, next) {
    try {
        const adminRef = db.collection("users").doc(req.user.uid);
        const adminSnapshot = await adminRef.get();

        if (!adminSnapshot.exists) {
            return res.status(403).json({
                success: false,
                message: "Admin access denied."
            });
        }

        const adminData = adminSnapshot.data();

        if (adminData.role !== "admin") {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to access this resource."
            });
        }

        return next();

    } catch (error) {
        console.error("Admin authorization error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to verify admin permissions."
        });
    }
}


/* =====================================
   FIREBASE AUTHENTICATION
===================================== */

async function requireAuth(req, res, next) {
    try {
        const authorization = req.headers.authorization || "";

        if (!authorization.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication token is required."
            });
        }

        const token = authorization.substring(7);

        const decodedToken = await auth.verifyIdToken(token, true);

        req.user = decodedToken;

        return next();

    } catch (error) {
        console.error("Authentication error:", error.message);

        return res.status(401).json({
            success: false,
            message: "Invalid or expired authentication token."
        });
    }
}

/* =====================================
   CLOUDINARY RECEIPT UPLOAD
===================================== */

function uploadReceipt(file) {
    return new Promise((resolve, reject) => {
        const publicId = `receipt_${crypto.randomUUID()}`;

        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "creative-hub/receipts",
                public_id: publicId,
                resource_type: "image",
                type: "authenticated",
                overwrite: false,
                unique_filename: false,
                use_filename: false
            },

            (error, result) => {
                if (error) {
                    return reject(error);
                }

                if (!result || !result.public_id) {
                    return reject(
                        new Error("Cloudinary did not return a receipt ID.")
                    );
                }

                resolve(result);
            }
        );

        stream.end(file.buffer);
    });
}

/* =====================================
   CLOUDINARY RECEIPT CLEANUP
===================================== */

async function deleteReceipt(publicId) {
    try {
        await cloudinary.uploader.destroy(publicId, {
            resource_type: "image",
            type: "authenticated",
            invalidate: true
        });

    } catch (error) {
        console.error("Receipt cleanup error:", error.message);
    }
}


/* =====================================
   PORTFOLIO API - START
===================================== */

const ALLOWED_SKILLS = [
    "Video Editing",
    "Graphic Design",
    "Web Development",
    "Photography",
    "Content Creation",
    "Digital Marketing",
    "UI/UX Design",
    "Animation"
];

const ALLOWED_CATEGORIES = [
    ...ALLOWED_SKILLS,
    "Other"
];

/* FIND AND VERIFY APPROVED ACCOUNT */


/* FIND AND VERIFY ELIGIBLE CREATOR ACCOUNT */

async function resolveApprovedCreatorAccount(uid, accountId) {
    let accountDoc;

    if (accountId) {
        const snapshot = await db
            .collection("creatorAccounts")
            .doc(accountId)
            .get();

        if (!snapshot.exists) {
            throw new Error("ACCOUNT_NOT_FOUND");
        }

        accountDoc = snapshot;
    } else {
        const snapshot = await db
            .collection("creatorAccounts")
            .where("ownerId", "==", uid)
            .get();

        const eligible = snapshot.docs.filter(document => {
            const account = document.data();

            return (
                account.approvalStatus === "approved" &&
                account.paymentStatus === "successful"
            );
        });

        if (eligible.length === 0) {
            throw new Error("NO_APPROVED_ACCOUNT");
        }

        if (eligible.length > 1) {
            throw new Error("ACCOUNT_ID_REQUIRED");
        }

        accountDoc = eligible[0];
    }

    const account = accountDoc.data();

    if (account.ownerId !== uid) {
        throw new Error("ACCOUNT_NOT_OWNED");
    }

    if (account.approvalStatus !== "approved") {
        throw new Error("ACCOUNT_NOT_APPROVED");
    }

    if (account.paymentStatus !== "successful") {
        throw new Error("PAYMENT_NOT_VERIFIED");
    }

    return {
        id: accountDoc.id,
        data: account
    };
}


/* VALIDATE FILE SIGNATURE */

function validatePortfolioFile(file) {

    if (!file || !file.buffer) return false;

    const buffer = file.buffer;

    if (file.mimetype === "image/jpeg") {
        return (
            buffer.length >= 3 &&
            buffer[0] === 0xff &&
            buffer[1] === 0xd8 &&
            buffer[2] === 0xff
        );
    }

    if (file.mimetype === "image/png") {
        return buffer.subarray(0, 8).equals(
            Buffer.from([
                0x89, 0x50, 0x4e, 0x47,
                0x0d, 0x0a, 0x1a, 0x0a
            ])
        );
    }

    if (file.mimetype === "image/webp") {
        return (
            buffer.toString("ascii", 0, 4) === "RIFF" &&
            buffer.toString("ascii", 8, 12) === "WEBP"
        );
    }

    if (file.mimetype === "video/mp4") {
        return (
            buffer.length >= 12 &&
            buffer.toString("ascii", 4, 8) === "ftyp"
        );
    }

    if (file.mimetype === "video/webm") {
        return (
            buffer.length >= 4 &&
            buffer.subarray(0, 4).equals(
                Buffer.from([0x1a, 0x45, 0xdf, 0xa3])
            )
        );
    }

    return false;
}


/* CLOUDINARY UPLOAD */

function uploadPortfolioToCloudinary(file, uid) {

    return new Promise((resolve, reject) => {

        const publicId = `project_${crypto.randomUUID()}`;

        const stream = cloudinary.uploader.upload_stream(
            {
                folder: `creative-hub/portfolios/${uid}`,
                public_id: publicId,
                resource_type: "auto",
                overwrite: false,
                unique_filename: false
            },
            (error, result) => {

                if (error) return reject(error);

                if (!result || !result.secure_url || !result.public_id) {
                    return reject(
                        new Error("Cloudinary upload failed.")
                    );
                }

                resolve(result);
            }
        );

        stream.end(file.buffer);
    });
}


/* GOOGLE DRIVE LINK VALIDATION */

function validateDriveLink(value) {

    try {
        const url = new URL(value);

        return (
            url.protocol === "https:" &&
            [
                "drive.google.com",
                "docs.google.com"
            ].includes(url.hostname)
        );

    } catch {
        return false;
    }
}


/* ERROR HANDLING */

function portfolioErrorResponse(res, error) {

    const errors = {
        ACCOUNT_NOT_FOUND: [404, "Professional account not found."],
        ACCOUNT_NOT_OWNED: [403, "You do not own this account."],
        ACCOUNT_NOT_APPROVED: [403, "Your professional account must be approved."],
        NO_APPROVED_ACCOUNT: [403, "You do not have an approved professional account."],
        ACCOUNT_ID_REQUIRED: [400, "Please provide your Professional Account ID."]
    };

    const known = errors[error.message];

    if (known) {
        return res.status(known[0]).json({
            success: false,
            message: known[1]
        });
    }

    console.error("PORTFOLIO ERROR:", error);

    return res.status(500).json({
        success: false,
        message: "Portfolio request failed. Please try again."
    });
}
PAYMENT_NOT_VERIFIED: [
    403,
    "Your payment must be verified before managing your portfolio."
],


/* =====================================
   SAVE CREATOR SKILLS
===================================== */

app.put(
    "/api/portfolio/skills",
    requireAuth,
    async (req, res) => {

        try {
            const uid = req.user.uid;

            const accountId = String(
                req.body?.accountId || ""
            ).trim();

            const skills = req.body?.skills;

            if (!Array.isArray(skills) || skills.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: "Please select at least one skill."
                });
            }

            const validSkills = [...new Set(skills)];

            if (
                validSkills.length !== skills.length ||
                validSkills.some(skill => !ALLOWED_SKILLS.includes(skill))
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid skills selected."
                });
            }

            const account = await resolveApprovedCreatorAccount(
                uid,
                accountId
            );

            await db
                .collection("creatorAccounts")
                .doc(account.id)
                .update({
                    skills: validSkills,
                    updatedAt: FieldValue.serverTimestamp()
                });

            return res.json({
                success: true,
                message: "Skills saved successfully.",
                accountId: account.id,
                skills: validSkills
            });

        } catch (error) {
            return portfolioErrorResponse(res, error);
        }
    }
);


/* =====================================
   UPLOAD PORTFOLIO PROJECT
===================================== */

app.post(
    "/api/portfolio/upload",
    requireAuth,

    (req, res, next) => {

        portfolioUpload.single("projectFile")(
            req,
            res,
            error => {

                if (error) {
                    return res.status(400).json({
                        success: false,
                        message: error.code === "LIMIT_FILE_SIZE"
                            ? "Portfolio file must not exceed 50 MB."
                            : error.message
                    });
                }

                next();
            }
        );
    },

    async (req, res) => {

        let uploadedAsset = null;

        try {
            const uid = req.user.uid;
            const body = req.body || {};

            const accountId = String(body.accountId || "").trim();
            const title = String(body.title || "").trim();
            const category = String(body.category || "").trim();
            const description = String(body.description || "").trim();
            const source = String(body.projectSource || "file").trim().toLowerCase();

            if (!title || title.length > 150) {
                return res.status(400).json({
                    success: false,
                    message: "Project title is required and must be under 150 characters."
                });
            }

            if (!ALLOWED_CATEGORIES.includes(category)) {
                return res.status(400).json({
                    success: false,
                    message: "Please select a valid project category."
                });
            }

            if (description.length > 3000) {
                return res.status(400).json({
                    success: false,
                    message: "Description must not exceed 3000 characters."
                });
            }

            if (!["file", "drive"].includes(source)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid project source."
                });
            }

            const account = await resolveApprovedCreatorAccount(
                uid,
                accountId
            );

            let projectData = {
                ownerId: uid,
                accountId: account.id,
                title,
                category,
                description,
                source,
                createdAt: FieldValue.serverTimestamp()
            };

            if (source === "file") {

                if (!req.file) {
                    return res.status(400).json({
                        success: false,
                        message: "Please select an image or video."
                    });
                }

                if (!validatePortfolioFile(req.file)) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid uploaded file."
                    });
                }

                uploadedAsset = await uploadPortfolioToCloudinary(
                    req.file,
                    uid
                );

                projectData = {
                    ...projectData,
                    fileURL: uploadedAsset.secure_url,
                    fileType: req.file.mimetype.startsWith("video/")
                        ? "video"
                        : "image",
                    resourceType: uploadedAsset.resource_type,
                    cloudinaryPublicId: uploadedAsset.public_id,
                    format: uploadedAsset.format,
                    bytes: uploadedAsset.bytes
                };
            }

            if (source === "drive") {

                const driveLink = String(body.driveLink || "").trim();

                if (!validateDriveLink(driveLink)) {
                    return res.status(400).json({
                        success: false,
                        message: "Please provide a valid HTTPS Google Drive link."
                    });
                }

                projectData = {
                    ...projectData,
                    fileURL: driveLink,
                    fileType: "drive"
                };
            }

            const projectRef = await db
                .collection("portfolioItems")
                .add(projectData);

            return res.status(201).json({
                success: true,
                message: "Project uploaded successfully.",
                projectId: projectRef.id,
                accountId: account.id
            });

        } catch (error) {

            if (uploadedAsset?.public_id) {
                try {
                    await cloudinary.uploader.destroy(
                        uploadedAsset.public_id,
                        {
                            resource_type: uploadedAsset.resource_type
                        }
                    );
                } catch (cleanupError) {
                    console.error("Portfolio cleanup error:", cleanupError);
                }
            }

            return portfolioErrorResponse(res, error);
        }
    }
);


/* =====================================
   LOAD PORTFOLIO PROJECTS
===================================== */

app.get(
    "/api/portfolio",
    requireAuth,
    async (req, res) => {

        try {
            const uid = req.user.uid;

            const accountId = String(
                req.query.accountId || ""
            ).trim();

            const account = await resolveApprovedCreatorAccount(
                uid,
                accountId
            );

            const snapshot = await db
                .collection("portfolioItems")
                .where("accountId", "==", account.id)
                .get();

            const projects = snapshot.docs.map(document => {

                const project = document.data();

                return {
                    id: document.id,
                    title: project.title || "",
                    category: project.category || "",
                    description: project.description || "",
                    fileURL: project.fileURL || "",
                    fileType: project.fileType || "",
                    source: project.source || "file",
                    createdAt: project.createdAt?.toDate?.()?.toISOString() || null
                };
            });

            projects.sort((a, b) =>
                (b.createdAt || "").localeCompare(a.createdAt || "")
            );

            return res.json({
                success: true,
                accountId: account.id,
                projects
            });

        } catch (error) {
            return portfolioErrorResponse(res, error);
        }
    }
);


/* =====================================
   PORTFOLIO API - END
===================================== */


/* =====================================
   PUBLIC CREATOR PORTFOLIO
===================================== */

app.get(
    "/api/public/creators/:slug",
    async (req, res) => {
        try {
            const slug = String(req.params.slug || "")
                .trim()
                .toLowerCase();

            if (!/^[a-z0-9-]{3,80}$/.test(slug)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid public portfolio address."
                });
            }

            // Find creator account by its public slug.
            const accountSnapshot = await db
                .collection("creatorAccounts")
                .where("publicSlug", "==", slug)
                .limit(1)
                .get();

            if (accountSnapshot.empty) {
                return res.status(404).json({
                    success: false,
                    message: "Creator portfolio not found."
                });
            }

            const accountDoc = accountSnapshot.docs[0];
            const account = accountDoc.data();

            // Require payment, admin approval and public activation.
            if (
                account.approvalStatus !== "approved" ||
                account.paymentStatus !== "successful" ||
                account.isPublic !== true
            ) {
                return res.status(404).json({
                    success: false,
                    message: "This creator portfolio is not publicly available."
                });
            }

            // Read the owner's main profile.
            const userSnapshot = await db
                .collection("users")
                .doc(account.ownerId)
                .get();

            const user = userSnapshot.exists
                ? userSnapshot.data()
                : {};

            // Load projects belonging only to this creator account.
            const projectsSnapshot = await db
                .collection("portfolioItems")
                .where("accountId", "==", accountDoc.id)
                .get();

            const projects = projectsSnapshot.docs.map(document => {
                const project = document.data();

                return {
                    id: document.id,
                    title: project.title || "",
                    category: project.category || "",
                    description: project.description || "",
                    fileURL: project.fileURL || "",
                    fileType: project.fileType || "",
                    source: project.source || "file",
                    createdAt:
                        project.createdAt?.toDate?.()?.toISOString() || null
                };
            });

            projects.sort((a, b) =>
                (b.createdAt || "").localeCompare(a.createdAt || "")
            );

            // Return only fields intended for public viewing.
            return res.json({
                success: true,
                creator: {
                    accountId: accountDoc.id,
                    slug,
                    name:
                        account.displayName ||
                        user.name ||
                        user.displayName ||
                        "Creator",
                    profession: account.profession || "",
                    category: user.category || account.profession || "",
                    bio: account.bio || user.bio || "",
                    profileImage: user.profileImage || "",
                    skills: Array.isArray(account.skills)
                        ? account.skills
                        : [],
                    website: user.website || "",
                    instagram: user.instagram || "",
                    facebook: user.facebook || "",
                    youtube: user.youtube || "",
                    tiktok: user.tiktok || ""
                },
                projects
            });

        } catch (error) {
            console.error("PUBLIC PORTFOLIO ERROR:", error);

            return res.status(500).json({
                success: false,
                message: "Unable to load this creator portfolio."
            });
        }
    }
);



/* =====================================
   HEALTH CHECK
===================================== */

app.get("/health", (req, res) => {
    return res.status(200).json({
        success: true,
        message: "Ethiopian Creative Hub Payment API is running"
    });
});

/* =====================================
   PAYMENT SUBMISSION
===================================== */

/* =====================================
   PAYMENT SUBMISSION
===================================== */

app.post(
    "/api/payments/submit",
    requireAuth,

    (req, res, next) => {
        upload.single("receipt")(req, res, (error) => {
            if (error) {
                console.error("PAYMENT UPLOAD ERROR:", error);

                if (error instanceof multer.MulterError) {
                    return res.status(400).json({
                        success: false,
                        message: error.code === "LIMIT_FILE_SIZE"
                            ? "Receipt must not exceed 5 MB."
                            : "Receipt upload failed."
                    });
                }

                return res.status(400).json({
                    success: false,
                    message: error.message
                });
            }

            next();
        });
    },

    async (req, res) => {
        let uploadedReceipt = null;

        try {
            const uid = req.user.uid;
            const body = req.body || {};

            console.log("\n========== PAYMENT REQUEST ==========");
            console.log("User UID:", uid);
            console.log("Received fields:", Object.keys(body));
            console.log("Receipt received:", Boolean(req.file));

            const applicationId = String(
                body.applicationId || ""
            ).trim();

            const rawPlan =
                body.plan ??
                body.selectedPlan ??
                body.planId ??
                "";

            const plan = String(rawPlan).trim().toLowerCase();

            const method = String(body.method || "").trim();
            const transactionId = String(body.transactionId || "").trim();
            const senderPhone = String(body.senderPhone || "").trim();

            /* VALIDATE REQUIRED FIELDS */

            if (!applicationId) {
                return res.status(400).json({
                    success: false,
                    message: "Creator application ID is missing."
                });
            }

            if (!plan) {
                return res.status(400).json({
                    success: false,
                    message: "Payment plan is missing. Please select a plan again."
                });
            }

            if (!method || !transactionId || !senderPhone || !req.file) {
                return res.status(400).json({
                    success: false,
                    message: "All payment fields and receipt are required."
                });
            }

            /* VALIDATE PLAN */

            const selectedPlan = PLANS[plan];

            if (!selectedPlan) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid payment plan."
                });
            }

            /* VALIDATE PAYMENT METHOD */

            if (!["Telebirr", "CBE"].includes(method)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid payment method."
                });
            }

            /* VALIDATE TRANSACTION ID */

            if (
                transactionId.length < 4 ||
                transactionId.length > 50
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid transaction ID."
                });
            }

            /* VALIDATE PHONE */

            if (!/^[+0-9\s-]{9,20}$/.test(senderPhone)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid sender phone number."
                });
            }

            /* VALIDATE RECEIPT */

            if (!validateFileSignature(req.file)) {
                return res.status(400).json({
                    success: false,
                    message: "The uploaded receipt file is invalid."
                });
            }

            console.log("Plan:", selectedPlan.name);
            console.log("Amount:", selectedPlan.amount);
            console.log("Method:", method);

            /* TRANSACTION HASH */

            const transactionHash = crypto
                .createHash("sha256")
                .update(
                    transactionId.toUpperCase().replace(/\s+/g, "")
                )
                .digest("hex");

            /* FIRESTORE REFERENCES */

            const transactionRef = db
                .collection("paymentTransactions")
                .doc(transactionHash);

            const userRef = db
                .collection("users")
                .doc(uid);

            const applicationRef = db
                .collection("applications")
                .doc(applicationId);

            const paymentRef = db
                .collection("payments")
                .doc();

            const applicationLockId = crypto
                .createHash("sha256")
                .update(applicationId)
                .digest("hex");

            const applicationLockRef = db
                .collection("applicationPaymentLocks")
                .doc(applicationLockId);

            /* UPLOAD RECEIPT */

            console.log("Uploading receipt to Cloudinary...");

            uploadedReceipt = await uploadReceipt(req.file);

            console.log("Cloudinary upload successful.");

            /* FIRESTORE TRANSACTION */

            await db.runTransaction(async (transaction) => {

                console.log("Starting Firestore transaction...");

                /* ALL READS BEFORE WRITES */

                const userSnapshot =
                    await transaction.get(userRef);

                const applicationSnapshot =
                    await transaction.get(applicationRef);

                const duplicateSnapshot =
                    await transaction.get(transactionRef);

                const lockSnapshot =
                    await transaction.get(applicationLockRef);

                const existingPaymentsQuery = db
                    .collection("payments")
                    .where("applicationId", "==", applicationId);

                const existingPaymentsSnapshot =
                    await transaction.get(existingPaymentsQuery);

                /* VALIDATE USER */

                if (
                    !userSnapshot.exists ||
                    userSnapshot.data().role !== "creator"
                ) {
                    throw new Error("Creator account not found.");
                }

                /* VALIDATE APPLICATION */

                if (!applicationSnapshot.exists) {
                    throw new Error("Creator application was not found.");
                }

                const applicationData = applicationSnapshot.data();

                if (
                    applicationData.uid !== uid ||
                    applicationData.status !== "pending"
                ) {
                    throw new Error(
                        "Your application is not eligible for payment."
                    );
                }

                /* PREVENT DUPLICATE TRANSACTIONS */

                if (duplicateSnapshot.exists) {
                    throw new Error(
                        "This transaction ID has already been submitted."
                    );
                }

                /* PREVENT DUPLICATE APPLICATION PAYMENTS */

                if (lockSnapshot.exists) {
                    throw new Error(
                        "A payment for this application already exists."
                    );
                }

                const existingPayment =
                    existingPaymentsSnapshot.docs.find(document => {
                        const status = document.data().status;

                        return (
                            status === "pending" ||
                            status === "approved"
                        );
                    });

                if (existingPayment) {
                    throw new Error(
                        "A payment for this application already exists."
                    );
                }

                /* PAYMENT DATA */

                const paymentData = {
                    uid,
                    applicationId,
                    userEmail: req.user.email || "",
                    plan: selectedPlan.name,
                    amount: selectedPlan.amount,
                    currency: "ETB",
                    method,
                    transactionId,
                    senderPhone,
                    status: "pending",

                    receipt: {
                        publicId: uploadedReceipt.public_id,
                        assetId: uploadedReceipt.asset_id,
                        resourceType: uploadedReceipt.resource_type,
                        deliveryType: uploadedReceipt.type,
                        format: uploadedReceipt.format,
                        bytes: uploadedReceipt.bytes,
                        originalName: req.file.originalname
                    },

                    submittedAt: FieldValue.serverTimestamp()
                };

                /* SAVE PAYMENT */

                transaction.create(paymentRef, paymentData);

                transaction.create(transactionRef, {
                    paymentId: paymentRef.id,
                    uid,
                    applicationId,
                    createdAt: FieldValue.serverTimestamp()
                });

                transaction.create(applicationLockRef, {
                    paymentId: paymentRef.id,
                    status: "pending",
                    createdAt: FieldValue.serverTimestamp()
                });

                transaction.update(applicationRef, {
                    paymentStatus: "pending",
                    paymentId: paymentRef.id
                });
            });

            console.log("PAYMENT SAVED SUCCESSFULLY:", paymentRef.id);

            return res.status(201).json({
                success: true,
                message: "Payment submitted successfully. Waiting for admin verification.",
                paymentId: paymentRef.id,
                status: "pending"
            });

        } catch (error) {

            console.error("\n========== PAYMENT SUBMISSION ERROR ==========");
            console.error("Message:", error.message);
            console.error("Code:", error.code);
            console.error("Stack:", error.stack);
            console.error("===============================================\n");

            /* CLEAN UP CLOUDINARY RECEIPT */

            if (uploadedReceipt?.public_id) {
                await deleteReceipt(uploadedReceipt.public_id);
            }

            /* VALIDATION ERRORS */

            const knownErrors = [
                "Creator account not found.",
                "Creator application was not found.",
                "Your application is not eligible for payment.",
                "This transaction ID has already been submitted.",
                "A payment for this application already exists."
            ];

            if (knownErrors.includes(error.message)) {
                return res.status(409).json({
                    success: false,
                    message: error.message
                });
            }

            /* SERVER ERROR */

            return res.status(500).json({
                success: false,
                message: "Payment submission failed. Please try again.",
                ...(process.env.NODE_ENV === "development"
                    ? { debug: error.message }
                    : {})
            });
        }
    }
);

/* =====================================
   ADMIN PAYMENT API
===================================== */

/* -------------------------------------
   GET ALL PAYMENTS
------------------------------------- */

app.get(
    "/api/admin/payments",
    requireAuth,
    requireAdmin,
    async (req, res) => {
        try {
            const snapshot = await db
                .collection("payments")
                .orderBy("submittedAt", "desc")
                .limit(100)
                .get();

            const payments = await Promise.all(
                snapshot.docs.map(async (document) => {
                    const payment = document.data();

                    const userSnapshot = await db
                        .collection("users")
                        .doc(payment.uid)
                        .get();

                    const userData = userSnapshot.exists
                        ? userSnapshot.data()
                        : {};

                    return {
                        id: document.id,
                        uid: payment.uid,
                        applicationId: payment.applicationId,
                        userEmail: payment.userEmail || "",
                        creatorName:
                            userData.name ||
                            userData.displayName ||
                            payment.userEmail ||
                            "Unknown creator",
                        plan: payment.plan,
                        amount: payment.amount,
                        currency: payment.currency,
                        method: payment.method,
                        transactionId: payment.transactionId,
                        senderPhone: payment.senderPhone,
                        status: payment.status,
                        submittedAt: payment.submittedAt
                            ?.toDate?.()
                            .toISOString() || null,
                        receipt: {
                            originalName:
                                payment.receipt?.originalName || "",
                            format: payment.receipt?.format || "",
                            bytes: payment.receipt?.bytes || 0
                        },
                        reviewedAt: payment.reviewedAt
                            ?.toDate?.()
                            .toISOString() || null,
                        rejectionReason:
                            payment.rejectionReason || ""
                    };
                })
            );

            return res.json({
                success: true,
                count: payments.length,
                payments
            });

        } catch (error) {
            console.error(
                "ADMIN PAYMENT LIST ERROR:",
                error.message
            );

            return res.status(500).json({
                success: false,
                message: "Unable to load payments."
            });
        }
    }
);


/* -------------------------------------
   GET SECURE RECEIPT URL
------------------------------------- */

app.get(
    "/api/admin/payments/:paymentId/receipt",
    requireAuth,
    requireAdmin,
    async (req, res) => {
        try {
            const paymentSnapshot = await db
                .collection("payments")
                .doc(req.params.paymentId)
                .get();

            if (!paymentSnapshot.exists) {
                return res.status(404).json({
                    success: false,
                    message: "Payment not found."
                });
            }

            const receipt = paymentSnapshot.data().receipt;

            if (
                !receipt ||
                !receipt.publicId ||
                !receipt.format
            ) {
                return res.status(404).json({
                    success: false,
                    message: "Receipt is unavailable."
                });
            }

            const expiresAt =
                Math.floor(Date.now() / 1000) + 300;

            const receiptUrl =
                cloudinary.utils.private_download_url(
                    receipt.publicId,
                    receipt.format,
                    {
                        resource_type: "image",
                        type: receipt.deliveryType || "authenticated",
                        expires_at: expiresAt
                    }
                );

            return res.json({
                success: true,
                receiptUrl,
                expiresAt
            });

        } catch (error) {
            console.error(
                "ADMIN RECEIPT ERROR:",
                error.message
            );

            return res.status(500).json({
                success: false,
                message: "Unable to access payment receipt."
            });
        }
    }
);


/* -------------------------------------
   APPROVE OR REJECT PAYMENT
------------------------------------- */

app.post(
    "/api/admin/payments/:paymentId/decision",
    requireAuth,
    requireAdmin,
    async (req, res) => {
        try {
            const paymentId = req.params.paymentId;

            const action = String(
                req.body?.action || ""
            ).trim().toLowerCase();

            const reason = String(
                req.body?.reason || ""
            ).trim();

            if (!["approve", "reject"].includes(action)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid payment decision."
                });
            }

            if (
                action === "reject" &&
                (reason.length < 5 || reason.length > 500)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a rejection reason between 5 and 500 characters."
                });
            }

            const paymentRef = db
                .collection("payments")
                .doc(paymentId);

            let applicationId = "";

            await db.runTransaction(async (transaction) => {

                /* READ PAYMENT */

                const paymentSnapshot =
                    await transaction.get(paymentRef);

                if (!paymentSnapshot.exists) {
                    throw new Error("PAYMENT_NOT_FOUND");
                }

                const paymentData = paymentSnapshot.data();

                if (paymentData.status !== "pending") {
                    throw new Error("PAYMENT_ALREADY_REVIEWED");
                }

                applicationId = paymentData.applicationId;

                if (!paymentData.uid || !applicationId) {
                    throw new Error("INVALID_PAYMENT_RECORD");
                }

                /* READ APPLICATION */

                const applicationRef = db
                    .collection("applications")
                    .doc(applicationId);

                const applicationSnapshot =
                    await transaction.get(applicationRef);

                if (!applicationSnapshot.exists) {
                    throw new Error("APPLICATION_NOT_FOUND");
                }

                const applicationData =
                    applicationSnapshot.data();

                if (
                    applicationData.uid !== paymentData.uid ||
                    applicationData.paymentId !== paymentId
                ) {
                    throw new Error("APPLICATION_PAYMENT_MISMATCH");
                }

                if (applicationData.status !== "pending") {
                    throw new Error("APPLICATION_NOT_PENDING");
                }

                /* READ APPLICATION LOCK */

                const lockId = crypto
                    .createHash("sha256")
                    .update(applicationId)
                    .digest("hex");

                const lockRef = db
                    .collection("applicationPaymentLocks")
                    .doc(lockId);

                const lockSnapshot =
                    await transaction.get(lockRef);

                if (
                    lockSnapshot.exists &&
                    lockSnapshot.data().paymentId !== paymentId
                ) {
                    throw new Error("PAYMENT_LOCK_MISMATCH");
                }

                /* APPROVE PAYMENT */

                if (action === "approve") {

                    transaction.update(paymentRef, {
                        status: "successful",
                        reviewedAt: FieldValue.serverTimestamp(),
                        reviewedBy: req.user.uid
                    });

                    transaction.update(applicationRef, {
                        paymentStatus: "successful",
                        paymentVerifiedAt:
                            FieldValue.serverTimestamp(),
                        paymentVerifiedBy: req.user.uid,
                        updatedAt: FieldValue.serverTimestamp()
                    });

                    if (lockSnapshot.exists) {
                        transaction.update(lockRef, {
                            status: "successful",
                            updatedAt: FieldValue.serverTimestamp()
                        });
                    }
                }

                /* REJECT PAYMENT */

                if (action === "reject") {

                    transaction.update(paymentRef, {
                        status: "failed",
                        rejectionReason: reason,
                        reviewedAt: FieldValue.serverTimestamp(),
                        reviewedBy: req.user.uid
                    });

                    transaction.update(applicationRef, {
                        paymentStatus: "failed",
                        paymentRejectedAt:
                            FieldValue.serverTimestamp(),
                        paymentRejectedBy: req.user.uid,
                        paymentRejectionReason: reason,
                        updatedAt: FieldValue.serverTimestamp()
                    });

                    // Release the application lock so a corrected
                    // payment can be submitted.
                    if (lockSnapshot.exists) {
                        transaction.delete(lockRef);
                    }
                }
            });

            return res.json({
                success: true,
                message: action === "approve"
                    ? "Payment successfully verified."
                    : "Payment rejected. The creator can submit a corrected payment.",
                paymentId,
                applicationId,
                status: action === "approve"
                    ? "successful"
                    : "failed"
            });

        } catch (error) {
            console.error(
                "ADMIN PAYMENT DECISION ERROR:",
                error.message
            );

            const knownErrors = {
                PAYMENT_NOT_FOUND: [404, "Payment not found."],
                PAYMENT_ALREADY_REVIEWED: [409, "This payment has already been reviewed."],
                INVALID_PAYMENT_RECORD: [409, "Payment record is incomplete."],
                APPLICATION_NOT_FOUND: [404, "Linked application not found."],
                APPLICATION_PAYMENT_MISMATCH: [409, "Payment does not match the linked application."],
                APPLICATION_NOT_PENDING: [409, "The linked application is no longer pending."],
                PAYMENT_LOCK_MISMATCH: [409, "Payment lock does not match this payment."]
            };

            const knownError = knownErrors[error.message];

            if (knownError) {
                return res.status(knownError[0]).json({
                    success: false,
                    message: knownError[1]
                });
            }

            return res.status(500).json({
                success: false,
                message: "Unable to process payment decision."
            });
        }
    }
);


/* =====================================
   GLOBAL ERROR HANDLER
===================================== */

app.use((error, req, res, next) => {

    console.error("API ERROR:", error.message);

    if (error instanceof multer.MulterError) {

        const message =
            error.code === "LIMIT_FILE_SIZE"
                ? "Receipt must not exceed 5 MB."
                : "Receipt upload failed.";

        return res.status(400).json({
            success: false,
            message
        });
    }

    if (
        error.message.includes("Only JPG") ||
        error.message.includes("Origin not allowed")
    ) {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }

    return res.status(500).json({
        success: false,
        message: "An unexpected server error occurred."
    });
});

/* =====================================
   START SERVER
===================================== */

app.listen(PORT, () => {
    console.log("------------------------------------");
    console.log("ETHIOPIAN CREATIVE HUB PAYMENT API");
    console.log("------------------------------------");
    console.log(`Payment API running on port ${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/health`);
});

