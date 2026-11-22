
"use strict";

const admin = require("firebase-admin");

const {
    onCall,
    HttpsError
} = require("firebase-functions/v2/https");

const db = admin.firestore();

const serverTimestamp =
    admin.firestore.FieldValue.serverTimestamp;


/* =========================================
   VERIFY ADMIN
========================================= */

async function verifyAdmin(request) {

    if (!request.auth) {
        throw new HttpsError(
            "unauthenticated",
            "Please login first."
        );
    }

    const uid = request.auth.uid;

    const userRef = db
        .collection("users")
        .doc(uid);

    const userDoc = await userRef.get();

    if (!userDoc.exists) {
        throw new HttpsError(
            "permission-denied",
            "Admin account not found."
        );
    }

    const userData = userDoc.data();

    if (userData.role !== "admin") {
        throw new HttpsError(
            "permission-denied",
            "Only administrators can approve creators."
        );
    }

    return uid;
}


/* =========================================
   APPROVE CREATOR APPLICATION
========================================= */

exports.approvePortfolio = onCall(
    async (request) => {

        const adminUid = await verifyAdmin(request);

        const {
            applicationId
        } = request.data || {};

        if (!applicationId) {
            throw new HttpsError(
                "invalid-argument",
                "Application ID is required."
            );
        }

        const applicationRef = db
            .collection("applications")
            .doc(applicationId);

        try {

            const result = await db.runTransaction(
                async (transaction) => {

                    const applicationDoc =
                        await transaction.get(applicationRef);

                    if (!applicationDoc.exists) {
                        throw new HttpsError(
                            "not-found",
                            "Application not found."
                        );
                    }

                    const application =
                        applicationDoc.data();

                    if (application.status !== "pending") {
                        throw new HttpsError(
                            "failed-precondition",
                            "This application has already been reviewed."
                        );
                    }

                    if (!application.userId) {
                        throw new HttpsError(
                            "failed-precondition",
                            "Application does not have a user ID."
                        );
                    }

                    const userRef = db
                        .collection("users")
                        .doc(application.userId);

                    const creatorRef = db
                        .collection("creators")
                        .doc(application.userId);

                    const userDoc =
                        await transaction.get(userRef);

                    if (!userDoc.exists) {
                        throw new HttpsError(
                            "not-found",
                            "Creator account not found."
                        );
                    }

                    const userData = userDoc.data();

                    // Verify successful subscription payment
                    if (
                        application.paymentStatus !== "successful"
                    ) {
                        throw new HttpsError(
                            "failed-precondition",
                            "Creator must complete payment before approval."
                        );
                    }

                    const expiryDate =
                        application.subscriptionExpiry || null;

                    // Update application
                    transaction.update(
                        applicationRef,
                        {
                            status: "approved",
                            approved: true,
                            approvedBy: adminUid,
                            approvedAt: serverTimestamp(),
                            updatedAt: serverTimestamp()
                        }
                    );

                    // Update user
                    transaction.update(
                        userRef,
                        {
                            role: "creator",
                            creatorApproved: true,
                            subscriptionStatus: "active",
                            updatedAt: serverTimestamp()
                        }
                    );

                    // Create public creator profile
                    transaction.set(
                        creatorRef,
                        {
                            userId: application.userId,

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

                            subscriptionStatus: "active",

                            subscriptionExpiry:
                                expiryDate,

                            plan:
                                application.plan ||
                                "creator",

                            createdAt:
                                serverTimestamp(),

                            approvedAt:
                                serverTimestamp(),

                            updatedAt:
                                serverTimestamp()
                        }
                    );

                    return {
                        creatorId: application.userId,
                        creatorName:
                            application.name ||
                            userData.name ||
                            "Creator"
                    };

                }
            );

            return {
                success: true,
                message:
                    `${result.creatorName} approved successfully.`,
                creatorId: result.creatorId
            };

        } catch (error) {

            if (error instanceof HttpsError) {
                throw error;
            }

            console.error(
                "Approve creator error:",
                error
            );

            throw new HttpsError(
                "internal",
                "Failed to approve creator."
            );

        }

    }
);


/* =========================================
   REJECT CREATOR APPLICATION
========================================= */

exports.rejectPortfolio = onCall(
    async (request) => {

        const adminUid = await verifyAdmin(request);

        const {
            applicationId,
            reason
        } = request.data || {};

        if (!applicationId) {
            throw new HttpsError(
                "invalid-argument",
                "Application ID is required."
            );
        }

        if (!reason || !reason.trim()) {
            throw new HttpsError(
                "invalid-argument",
                "Rejection reason is required."
            );
        }

        const applicationRef = db
            .collection("applications")
            .doc(applicationId);

        try {

            await db.runTransaction(
                async (transaction) => {

                    const applicationDoc =
                        await transaction.get(applicationRef);

                    if (!applicationDoc.exists) {
                        throw new HttpsError(
                            "not-found",
                            "Application not found."
                        );
                    }

                    const application =
                        applicationDoc.data();

                    if (application.status !== "pending") {
                        throw new HttpsError(
                            "failed-precondition",
                            "Application has already been reviewed."
                        );
                    }

                    transaction.update(
                        applicationRef,
                        {
                            status: "rejected",
                            approved: false,
                            rejectionReason: reason.trim(),
                            rejectedBy: adminUid,
                            rejectedAt: serverTimestamp(),
                            updatedAt: serverTimestamp()
                        }
                    );

                }
            );

            return {
                success: true,
                message:
                    "Creator application rejected successfully."
            };

        } catch (error) {

            if (error instanceof HttpsError) {
                throw error;
            }

            console.error(
                "Reject creator error:",
                error
            );

            throw new HttpsError(
                "internal",
                "Failed to reject application."
            );

        }

    }
);
