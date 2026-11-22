
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">

  <title>Creator Dashboard | Ethiopian Creative Hub</title>

  <link rel="stylesheet" href="css/style.css">
  <link rel="stylesheet" href="css/dashboard.css">
</head>

<body>

<header class="dashboard-header">

  <a href="index.html" class="brand">
    <span class="brand-mark">E</span>
    Creative Hub
  </a>

  <div class="header-actions">
    <a href="explore.html">Explore</a>
    <button id="logout-button" class="btn btn-outline">
      Logout
    </button>
  </div>

</header>

<div class="dashboard-layout">

  <aside class="sidebar">

    <h3>Workspace</h3>

    <a href="dashboard.html" class="active">Dashboard</a>

    <a href="create-account.html">Create Account</a>

    <a href="edit-account.html">Edit Accounts</a>

    <a href="portfolio.html">My Portfolio</a>

    <a href="pricing.html">Subscription</a>

    <a href="explore.html">Explore Creators</a>

  </aside>

  <main class="dashboard-main">

    <div class="dashboard-welcome">

      <div>
        <span class="eyebrow">CREATOR WORKSPACE</span>
        <h1>Welcome Back!</h1>
        <p id="welcome-message">Loading your profile...</p>
      </div>

      <a href="create-account.html" class="btn btn-primary">
        + Create Professional Account
      </a>

    </div>

    <section class="stats-grid">

      <div class="stat-card">
        <span>Total Accounts</span>
        <h2 id="account-count">0</h2>
      </div>

      <div class="stat-card">
        <span>Approved Accounts</span>
        <h2 id="approved-count">0</h2>
      </div>

      <div class="stat-card">
        <span>Pending Approval</span>
        <h2 id="pending-count">0</h2>
      </div>

    </section>

    <section class="dashboard-section">

      <div class="section-title">
        <div>
          <h2>My Professional Accounts</h2>
          <p>Manage all your creative professions.</p>
        </div>
      </div>

      <div id="my-accounts" class="account-list">
        Loading accounts...
      </div>

    </section>

  </main>

</div>

<script type="module" src="js/accounts.js"></script>

</body>
</html>
