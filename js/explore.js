
"use strict";

import { db } from "./firebase-config.js";

import {
  collection,
  getDocs,
  query,
  where
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

/* =====================================
   HTML ELEMENTS
===================================== */

const creatorGrid = document.getElementById("creator-grid");
const exploreMessage = document.getElementById("explore-message");
const searchInput = document.getElementById("creator-search");
const categoryFilter = document.getElementById("category-filter");
const emptyState = document.getElementById("empty-state");
const clearFiltersButton = document.getElementById("clear-filters");

const mobileMenuToggle = document.getElementById("mobile-menu-toggle");
const exploreNav = document.getElementById("explore-nav");

let creators = [];

/* =====================================
   MOBILE NAVIGATION
===================================== */

if (mobileMenuToggle && exploreNav) {

  mobileMenuToggle.addEventListener("click", () => {

    const opened = exploreNav.classList.toggle("open");

    mobileMenuToggle.setAttribute(
      "aria-expanded",
      String(opened)
    );

    mobileMenuToggle.setAttribute(
      "aria-label",
      opened ? "Close navigation" : "Open navigation"
    );

    mobileMenuToggle.textContent = opened ? "×" : "☰";

  });

  exploreNav.querySelectorAll("a").forEach(link => {

    link.addEventListener("click", () => {

      exploreNav.classList.remove("open");

      mobileMenuToggle.setAttribute("aria-expanded", "false");
      mobileMenuToggle.setAttribute("aria-label", "Open navigation");

      mobileMenuToggle.textContent = "☰";

    });

  });

}

/* =====================================
   CREATE HTML ELEMENT
===================================== */

function createElement(tag, className, text = "") {

  const element = document.createElement(tag);

  if (className) {
    element.className = className;
  }

  element.textContent = text;

  return element;

}

/* =====================================
   SAFE TEXT
===================================== */

function safeText(value, fallback = "") {

  if (typeof value !== "string") {
    return fallback;
  }

  return value.trim() || fallback;

}

/* =====================================
   VALIDATE IMAGE URL
===================================== */

function getSafeImageUrl(value) {

  if (typeof value !== "string") return null;

  try {

    const url = new URL(value);

    if (
      url.protocol === "https:" ||
      url.protocol === "http:"
    ) {
      return url.href;
    }

  } catch {
    return null;
  }

  return null;

}

/* =====================================
   CREATE CREATOR CARD
===================================== */

function createCreatorCard(creator) {

  const card = createElement("article", "creator-card");

  const top = createElement("div", "creator-card-top");

  const creatorName = safeText(creator.name, "Creator");

  const avatar = createElement(
    "div",
    "creator-avatar",
    creatorName.charAt(0).toUpperCase()
  );

  const imageUrl = getSafeImageUrl(
    creator.profileImage ||
    creator.photoURL ||
    creator.avatarUrl
  );

  if (imageUrl) {

    const image = document.createElement("img");

    image.src = imageUrl;
    image.alt = `${creatorName} profile`;
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";

    image.addEventListener("error", () => {
      image.remove();
      avatar.textContent = creatorName.charAt(0).toUpperCase();
    });

    avatar.textContent = "";
    avatar.appendChild(image);

  }

  const verified = createElement(
    "span",
    "verified-badge",
    "✓ Verified"
  );

  top.append(avatar, verified);

  const name = createElement(
    "h3",
    "",
    creatorName
  );

  const category = createElement(
    "span",
    "creator-category",
    safeText(creator.category, "Creative Professional")
  );

  const location = createElement(
    "p",
    "creator-location",
    `📍 ${safeText(creator.location, "Ethiopia")}`
  );

  const bio = createElement(
    "p",
    "creator-bio",
    safeText(
      creator.bio,
      "Creative professional showcasing their work."
    )
  );

  const portfolioLink = document.createElement("a");

  portfolioLink.className = "portfolio-button";

  const accountIds = Array.isArray(creator.accountIds)
    ? creator.accountIds
    : [];

const portfolioAccountId = accountIds[0];

if (portfolioAccountId) {

    portfolioLink.href =
        `portfolio.html?account=${encodeURIComponent(portfolioAccountId)}`;

} else {

    portfolioLink.href = "#";
    portfolioLink.textContent = "Portfolio unavailable";
    portfolioLink.setAttribute("aria-disabled", "true");
    portfolioLink.addEventListener("click", event => {
        event.preventDefault();
    });

}

  portfolioLink.textContent = "View Portfolio →";

  card.append(
    top,
    name,
    category,
    location,
    bio,
    portfolioLink
  );

  return card;

}

/* =====================================
   FILTER AND RENDER CREATORS
===================================== */

function renderCreators() {

  if (!creatorGrid || !searchInput || !categoryFilter) {
    console.error("Explore page elements are missing.");
    return;
  }

  const searchTerm = searchInput.value.trim().toLowerCase();

  const selectedCategory = categoryFilter.value;

  const filteredCreators = creators.filter(creator => {

    const skills = Array.isArray(creator.skills)
      ? creator.skills.filter(skill => typeof skill === "string")
      : [];

    const searchableText = [
      creator.name,
      creator.category,
      creator.bio,
      creator.location,
      ...skills
    ]
      .filter(value => typeof value === "string")
      .join(" ")
      .toLowerCase();

    const matchesSearch = searchableText.includes(searchTerm);

    const matchesCategory =
      !selectedCategory ||
      creator.category === selectedCategory;

    return matchesSearch && matchesCategory;

  });

  creatorGrid.replaceChildren();

  if (filteredCreators.length === 0) {

    if (emptyState) {
      emptyState.hidden = false;
    }

    exploreMessage.textContent = creators.length === 0
      ? "No creators are currently available."
      : "No matching creators found.";

    return;

  }

  if (emptyState) {
    emptyState.hidden = true;
  }

  exploreMessage.textContent =
    `${filteredCreators.length} creator(s) found.`;

  const fragment = document.createDocumentFragment();

  filteredCreators.forEach(creator => {

    fragment.appendChild(createCreatorCard(creator));

  });

  creatorGrid.appendChild(fragment);

}

/* =====================================
   LOAD APPROVED CREATORS
===================================== */

async function loadCreators() {

  try {

    exploreMessage.textContent = "Loading creators...";

    if (emptyState) {
      emptyState.hidden = true;
    }

    const creatorsQuery = query(
      collection(db, "creators"),
      where("verified", "==", true),
      where("subscriptionStatus", "==", "active")
    );

    const snapshot = await getDocs(creatorsQuery);

    creators = snapshot.docs.map(document => ({
      uid: document.id,
      ...document.data()
    }));

    renderCreators();

  } catch (error) {

    console.error("Creator loading error:", error);

    creatorGrid.replaceChildren();

    if (emptyState) {
      emptyState.hidden = true;
    }

    if (error.code === "permission-denied") {

      exploreMessage.textContent =
        "Access denied. Please check your Firestore security rules.";

    } else if (error.code === "failed-precondition") {

      exploreMessage.textContent =
        "A Firestore index may be required. Check the browser console.";

    } else {

      exploreMessage.textContent =
        "Unable to load creators. Please refresh and try again.";

    }

  }

}

/* =====================================
   SEARCH
===================================== */

if (searchInput) {

  searchInput.addEventListener("input", renderCreators);

}

/* =====================================
   CATEGORY FILTER
===================================== */

if (categoryFilter) {

  categoryFilter.addEventListener("change", renderCreators);

}

/* =====================================
   CLEAR FILTERS
===================================== */

if (clearFiltersButton) {

  clearFiltersButton.addEventListener("click", () => {

    if (searchInput) {
      searchInput.value = "";
    }

    if (categoryFilter) {
      categoryFilter.value = "";
    }

    renderCreators();

  });

}

/* =====================================
   INITIALIZE
===================================== */

loadCreators();

/* =====================================
   SCROLL REVEAL ANIMATIONS
===================================== */

function initializeScrollAnimations() {

  const elements = document.querySelectorAll(
    ".explore-section-heading, .explore-toolbar, .creator-cta, .explore-footer"
  );

  if (!("IntersectionObserver" in window)) {
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {

      entries.forEach(entry => {

        if (entry.isIntersecting) {

          entry.target.classList.add("is-visible");

          observer.unobserve(entry.target);

        }

      });

    },
    {
      threshold: 0.12
    }
  );

  elements.forEach(element => {

    element.classList.add("reveal-on-scroll");
    observer.observe(element);

  });

}

/* INITIALIZE */

initializeScrollAnimations();
loadCreators();

