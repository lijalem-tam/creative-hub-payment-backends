# Creative Hub

**Developed by Lijalem Tamire** (Creative Hub)

Creative Hub is a free portfolio-builder platform for Ethiopian creatives, developed by Lijalem Tamire. One account can manage multiple portfolios, including video editing, graphic design, photography, motion graphics, UI/UX, web development, digital marketing, and content creation.

## Project structure

- HTML pages: root directory
- CSS: `css/`
- JavaScript: `js/`
- Images, icons, and logos: `assets/`

## Run locally

1. Extract this project folder.
2. Open it in VS Code.
3. Use the Live Server extension to serve `index.html`.
4. Navigate between the pages using the navbar.

You can also use any local static web server. Opening HTML files directly may work for the static pages, but a local server is recommended.

## Firebase setup (not connected yet)

1. Create a Firebase project.
2. Add a Web App and copy its configuration into `js/firebase-config.js`.
3. Enable Email/Password Authentication.
4. Create a Firestore database.
5. Set up Firebase Storage if portfolio images are needed.
6. Connect the Firebase SDK and implement authentication, portfolio CRUD, and public portfolio loading.

**Important:** Firebase config placeholders remain in this starter. Registration, login, saving portfolios, and explore data are not functional until Firebase is connected.

## Free platform plan

Creative Hub is designed to be free to users. There is no subscription or payment gateway. Free hosting/storage providers have usage limits; use external video links (such as YouTube/Vimeo) for large video files instead of uploading them directly.

## Pages

`index.html`, `explore.html`, `login.html`, `register.html`, `dashboard.html`, `create-portfolio.html`, `edit-portfolio.html`, `portfolio.html`, `pricing.html`, and `about.html`.
