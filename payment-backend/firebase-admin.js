"use strict";

const { initializeApp, getApps, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");

const serviceAccount = require("./service-account.json");

const firebaseApp = getApps().length
    ? getApps()[0]
    : initializeApp({
        credential: cert(serviceAccount)
    });

const db = getFirestore(firebaseApp);
const auth = getAuth(firebaseApp);

module.exports = {
    firebaseApp,
    db,
    auth
};
