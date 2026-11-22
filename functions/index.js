"use strict";

const admin = require("firebase-admin");

const { setGlobalOptions } = require("firebase-functions");

if (admin.apps.length === 0) {
    admin.initializeApp();
}

setGlobalOptions({ maxInstances: 10 });

// Export creator approval functions
const approval = require("./approval");

exports.approvePortfolio = approval.approvePortfolio;
exports.rejectPortfolio = approval.rejectPortfolio;