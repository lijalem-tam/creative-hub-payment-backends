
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

app.post(
    "/api/payments/submit",

    requireAuth,

    upload.single("receipt"),

    async (req, res) => {

        let uploadedReceipt = null;

        try {

            /* GET AUTHENTICATED USER */

            const uid = req.user.uid;

            /* =====================================
               READ MULTIPART FORM DATA
            ===================================== */

            const body = req.body || {};

            console.log("PAYMENT REQUEST RECEIVED:", {
                fieldNames: Object.keys(body),
                planReceived: Boolean(body.plan),
                receiptReceived: Boolean(req.file)
            });

            const applicationId = String(
                body.applicationId || ""
            ).trim();

            const rawPlan =
                body.plan ??
                body.selectedPlan ??
                body.planId ??
                "";

            const plan = String(rawPlan).trim().toLowerCase();

            const method = String(
                body.method || ""
            ).trim();

            const transactionId = String(
                body.transactionId || ""
            ).trim();

            const senderPhone = String(
                body.senderPhone || ""
            ).trim();

            /* =====================================
               VALIDATE REQUIRED FIELDS
            ===================================== */

            if (!applicationId) {
                return res.status(400).json({
                    success: false,
                    message: "Creator application ID is missing."
                });
            }

            if (!plan) {
                console.error(
                    "PAYMENT ERROR: Plan field was not received."
                );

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

            /* =====================================
               VALIDATE SELECTED PLAN
            ===================================== */

            const selectedPlan = PLANS[plan];

            if (!selectedPlan) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid payment plan."
                });
            }

            console.log("SELECTED PAYMENT PLAN:", {
                plan: selectedPlan.name,
                amount: selectedPlan.amount
            });

            /* =====================================
               VALIDATE PAYMENT METHOD
            ===================================== */

            if (!["Telebirr", "CBE"].includes(method)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid payment method."
                });
            }

            /* =====================================
               VALIDATE TRANSACTION ID
            ===================================== */

            if (
                transactionId.length < 4 ||
                transactionId.length > 50
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid transaction ID."
                });
            }

            /* =====================================
               VALIDATE SENDER PHONE
            ===================================== */

            if (!/^[+0-9\s-]{9,20}$/.test(senderPhone)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid sender phone number."
                });
            }

            /* =====================================
               VALIDATE RECEIPT FILE
            ===================================== */

            if (!validateFileSignature(req.file)) {
                return res.status(400).json({
                    success: false,
                    message: "The uploaded receipt file is invalid."
                });
            }

            /* =====================================
               GENERATE UNIQUE TRANSACTION HASH
            ===================================== */

            const transactionHash = crypto
                .createHash("sha256")
                .update(
                    transactionId.toUpperCase().replace(/\s+/g, "")
                )
                .digest("hex");

            /* =====================================
               FIRESTORE REFERENCES
            ===================================== */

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

            /* =====================================
               UPLOAD RECEIPT TO CLOUDINARY
            ===================================== */

            uploadedReceipt = await uploadReceipt(req.file);

            /* =====================================
               FIRESTORE TRANSACTION
            ===================================== */

            await db.runTransaction(async (transaction) => {

                /* READ DOCUMENTS */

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

                /* VALIDATE CREATOR */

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
                        "A pending or approved payment already exists for this application."
                    );
                }

                /* =====================================
                   PREPARE PAYMENT DATA
                ===================================== */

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

                /* =====================================
                   SAVE PAYMENT
                ===================================== */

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

            /* =====================================
               SUCCESS RESPONSE
            ===================================== */

            console.log("PAYMENT SAVED SUCCESSFULLY:", {
                paymentId: paymentRef.id,
                plan: selectedPlan.name,
                amount: selectedPlan.amount
            });

            return res.status(201).json({
                success: true,
                message: "Payment submitted successfully. Waiting for admin verification.",
                paymentId: paymentRef.id,
                status: "pending"
            });

        } catch (error) {

            /* =====================================
               DELETE UPLOADED RECEIPT IF SAVE FAILS
            ===================================== */

            if (uploadedReceipt?.public_id) {
                await deleteReceipt(uploadedReceipt.public_id);
            }

            console.error(
                "PAYMENT SUBMISSION ERROR:",
                error.message
            );

            /* KNOWN VALIDATION ERRORS */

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

            return res.status(500).json({
                success: false,
                message: "Payment submission failed. Please try again."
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
