let currentForm = "loginForm";

function showForm(formId) {
  const currentFormEl = document.getElementById(currentForm);
  const newFormEl = document.getElementById(formId);

  // Hide current form
  currentFormEl.classList.remove("active");

  // Show new form after a short delay
  setTimeout(() => {
    newFormEl.classList.add("active");
    currentForm = formId;
  }, 200);

  // Hide any messages
  hideAllMessages();
}
// Firebase configuration - Replace with your actual Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyD98rXhXnEEdKCFrEHOX1icaBXe_lBsjMs",

  authDomain: "js-usecase.firebaseapp.com",

  projectId: "js-usecase",

  storageBucket: "js-usecase.firebasestorage.app",

  messagingSenderId: "56400589906",

  appId: "1:56400589906:web:b625927827d9671023db8b",

  measurementId: "G-B7WZ13VBRK",
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();

// Form switching functionality
function showForm(formId) {
  document.querySelectorAll(".form-container").forEach((form) => {
    form.classList.remove("active");
  });
  document.getElementById(formId).classList.add("active");

  // Hide all messages when switching forms
  hideAllMessages();
}

function hideAllMessages() {
  document
    .querySelectorAll(".success-message, .error-message")
    .forEach((msg) => {
      msg.style.display = "none";
    });
}

function togglePassword(inputId) {
  const input = document.getElementById(inputId);
  const icon = input.parentNode.querySelector(".password-toggle");

  if (input.type === "password") {
    input.type = "text";
    icon.classList.remove("fa-eye");
    icon.classList.add("fa-eye-slash");
  } else {
    input.type = "password";
    icon.classList.remove("fa-eye-slash");
    icon.classList.add("fa-eye");
  }
}

function toggleCheckbox(checkboxId) {
  const checkbox = document.getElementById(checkboxId);
  checkbox.classList.toggle("checked");
}

function showMessage(elementId, show) {
  const element = document.getElementById(elementId);
  if (show) {
    element.style.display = "block";
  } else {
    element.style.display = "none";
  }
}

function setButtonLoading(buttonId, isLoading) {
  const button = document.getElementById(buttonId);
  const spinner = document.getElementById(
    buttonId.replace("Button", "Spinner")
  );
  const text = document.getElementById(
    buttonId.replace("Button", "ButtonText")
  );

  if (isLoading) {
    button.disabled = true;
    spinner.classList.remove("d-none");
    text.textContent =
      buttonId === "loginButton"
        ? "Signing In..."
        : buttonId === "registerButton"
        ? "Creating Account..."
        : "Sending...";
  } else {
    button.disabled = false;
    spinner.classList.add("d-none");
    text.textContent =
      buttonId === "loginButton"
        ? "Sign In"
        : buttonId === "registerButton"
        ? "Create Account"
        : "Send Reset Link";
  }
}

// Login functionality
document
  .getElementById("loginFormElement")
  .addEventListener("submit", function (e) {
    e.preventDefault();

    const email = document.getElementById("loginEmail").value;
    const password = document.getElementById("loginPassword").value;

    // Hide previous messages
    hideAllMessages();
    setButtonLoading("loginButton", true);

    // Sign in with email and password
    auth
      .signInWithEmailAndPassword(email, password)
      .then((userCredential) => {
        // Signed in successfully
        showMessage("loginSuccess", true);
        document.getElementById("loginSuccessText").textContent =
          "Login successful! Redirecting...";

        // Redirect to dashboard after a short delay
        setTimeout(() => {
          window.location.href = "dashboard.html"; // Change to your dashboard page
        }, 1500);
      })
      .catch((error) => {
        // Handle errors
        showMessage("loginError", true);

        // Custom error messages
        switch (error.code) {
          case "auth/invalid-email":
            document.getElementById("loginErrorText").textContent =
              "Invalid email address.";
            break;
          case "auth/user-disabled":
            document.getElementById("loginErrorText").textContent =
              "This account has been disabled.";
            break;
          case "auth/user-not-found":
            document.getElementById("loginErrorText").textContent =
              "No account found with this email.";
            break;
          case "auth/wrong-password":
            document.getElementById("loginErrorText").textContent =
              "Incorrect password.";
            break;
          default:
            document.getElementById("loginErrorText").textContent =
              "An error occurred. Please try again.";
        }
      })
      .finally(() => {
        setButtonLoading("loginButton", false);
      });
  });

// Registration functionality
document
  .getElementById("registerFormElement")
  .addEventListener("submit", function (e) {
    e.preventDefault();

    // Check if terms are accepted
    if (
      !document.getElementById("termsCheckbox").classList.contains("checked")
    ) {
      showMessage("registerError", true);
      document.getElementById("registerErrorText").textContent =
        "Please accept the Terms of Service and Privacy Policy.";
      return;
    }

    // Check if passwords match
    const password = document.getElementById("registerPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (password !== confirmPassword) {
      showMessage("registerError", true);
      document.getElementById("registerErrorText").textContent =
        "Passwords do not match.";
      return;
    }

    const email = document.getElementById("registerEmail").value;
    const name = document.getElementById("registerName").value;

    // Hide previous messages
    hideAllMessages();
    setButtonLoading("registerButton", true);

    // Create user with email and password
    auth
      .createUserWithEmailAndPassword(email, password)
      .then((userCredential) => {
        // Signed up successfully
        const user = userCredential.user;

        // Update user profile with name
        return user
          .updateProfile({
            displayName: name,
          })
          .then(() => {
            // Send email verification
            return user.sendEmailVerification();
          });
      })
      .then(() => {
        showMessage("registerSuccess", true);
        document.getElementById("registerSuccessText").textContent =
          "Account created successfully! Please check your email to verify your account.";

        // Clear form
        document.getElementById("registerFormElement").reset();
        document.getElementById("termsCheckbox").classList.remove("checked");
      })
      .catch((error) => {
        // Handle errors
        showMessage("registerError", true);

        // Custom error messages
        switch (error.code) {
          case "auth/email-already-in-use":
            document.getElementById("registerErrorText").textContent =
              "This email is already registered.";
            break;
          case "auth/invalid-email":
            document.getElementById("registerErrorText").textContent =
              "Invalid email address.";
            break;
          case "auth/weak-password":
            document.getElementById("registerErrorText").textContent =
              "Password is too weak. Please use at least 6 characters.";
            break;
          default:
            document.getElementById("registerErrorText").textContent =
              "An error occurred. Please try again.";
        }
      })
      .finally(() => {
        setButtonLoading("registerButton", false);
      });
  });

// Forgot password functionality
document
  .getElementById("forgotFormElement")
  .addEventListener("submit", function (e) {
    e.preventDefault();

    const email = document.getElementById("forgotEmail").value;

    // Hide previous messages
    hideAllMessages();
    setButtonLoading("forgotButton", true);

    // Send password reset email
    auth
      .sendPasswordResetEmail(email)
      .then(() => {
        showMessage("forgotSuccess", true);
        document.getElementById("forgotSuccessText").textContent =
          "Password reset instructions sent to your email!";

        // Clear form
        document.getElementById("forgotEmail").value = "";
      })
      .catch((error) => {
        // Handle errors
        showMessage("forgotError", true);

        // Custom error messages
        switch (error.code) {
          case "auth/invalid-email":
            document.getElementById("forgotErrorText").textContent =
              "Invalid email address.";
            break;
          case "auth/user-not-found":
            document.getElementById("forgotErrorText").textContent =
              "No account found with this email.";
            break;
          default:
            document.getElementById("forgotErrorText").textContent =
              "An error occurred. Please try again.";
        }
      })
      .finally(() => {
        setButtonLoading("forgotButton", false);
      });
  });

// Check if user is already logged in
auth.onAuthStateChanged((user) => {
  if (user) {
    // User is signed in, redirect to dashboard
    window.location.href = "generate.html"; // Change to your dashboard page
  }
});
