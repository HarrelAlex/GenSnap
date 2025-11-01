// auth.js - Centralized Authentication Module

// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyD98rXhXnEEdKCFrEHOX1icaBXe_lBsjMs",
  authDomain: "js-usecase.firebaseapp.com",
  databaseURL:
    "https://js-usecase-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "js-usecase",
  storageBucket: "js-usecase.firebasestorage.app",
  messagingSenderId: "56400589906",
  appId: "1:56400589906:web:b625927827d9671023db8b",
  measurementId: "G-B7WZ13VBRK",
};

// Initialize Firebase only if not already initialized
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const auth = firebase.auth();
const database = firebase.database();

let currentUser = null;

// Authentication state observer
function setupAuthStateListener() {
  auth.onAuthStateChanged((user) => {
    currentUser = user;

    if (user) {
      console.log("User is logged in:", user.email);

      updateUserUI(user);

      if (typeof initPage === "function") {
        initPage(user.uid);
      }
    } else {
      console.log("User is not logged in, redirecting to login...");
      if (!window.location.pathname.includes("index.html")) {
        window.location.href = "index.html";
      }
    }
  });
}

function updateUserUI(user) {
  const userAvatar = document.querySelector(".user__avatar");
  const userName = document.querySelector(".user__name");
  const userRole = document.querySelector(".user__role");

  if (userAvatar) {
    userAvatar.textContent = user.displayName
      ? user.displayName.charAt(0)
      : user.email.charAt(0);
  }

  if (userName) {
    userName.textContent = user.displayName || user.email;
  }
}

function logout() {
  auth
    .signOut()
    .then(() => {
      window.location.href = "index.html";
    })
    .catch((error) => {
      console.error("Logout error:", error);
      alert("Error logging out: " + error.message);
    });
}

setupAuthStateListener();

window.authModule = {
  auth,
  database,
  currentUser,
  updateUserUI,
  logout,
  firebaseConfig,
};
