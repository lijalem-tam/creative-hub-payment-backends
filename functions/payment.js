
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");

const db = admin.firestore();

// Initiate payment
exports.initiatePayment = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Please login first."
    );
  }

  const {
    planId,
    amount,
    paymentMethod,
  } = request.data || {};

  if (!planId || !amount || !paymentMethod) {
    throw new HttpsError(
      "invalid-argument",
      "Plan, amount and payment method are required."
    );
  }

  const allowedMethods = [
    "telebirr",
    "cbe",
    "bank",
  ];

  if (!allowedMethods.includes(paymentMethod)) {
    throw new HttpsError(
      "invalid-argument",
      "Invalid payment method."
    );
  }

  if (Number(amount) <= 0) {
    throw new HttpsError(
      "invalid-argument",
      "Invalid payment amount."
    );
  }

  const paymentRef = db.collection("payments").doc();

  await paymentRef.set({
    paymentId: paymentRef.id,
    userId: request.auth.uid,
    planId,
    amount: Number(amount),
    currency: "ETB",
    paymentMethod,
    status: "pending",
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  return {
    success: true,
    paymentId: paymentRef.id,
    status: "pending",
    message: "Payment created. Awaiting confirmation.",
  };
});

// Verify payment
exports.verifyPayment = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Please login first."
    );
  }

  const { paymentId } = request.data || {};

  if (!paymentId) {
    throw new HttpsError(
      "invalid-argument",
      "Payment ID is required."
    );
  }

  const paymentRef = db
    .collection("payments")
    .doc(paymentId);

  const paymentDoc = await paymentRef.get();

  if (!paymentDoc.exists) {
    throw new HttpsError(
      "not-found",
      "Payment not found."
    );
  }

  const payment = paymentDoc.data();

  if (payment.userId !== request.auth.uid) {
    throw new HttpsError(
      "permission-denied",
      "You cannot access this payment."
    );
  }

  return {
    success: true,
    paymentId,
    status: payment.status,
    amount: payment.amount,
    message:
      payment.status === "successful"
        ? "Payment completed."
        : "Payment is not yet confirmed.",
  };
});
