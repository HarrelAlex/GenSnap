let currentEditingBank = null;
let questionBanks = [];

function initPage(userId) {
  loadQuestionBanks(userId);
  setupEventListeners();
}

function setupEventListeners() {
  const searchInput = document.getElementById("searchInput");
  const categoryFilter = document.getElementById("categoryFilter");

  if (searchInput) {
    searchInput.addEventListener("input", searchQuestionBanks);
  }

  if (categoryFilter) {
    categoryFilter.addEventListener("change", filterQuestionBanks);
  }

  const bankForm = document.getElementById("bankForm");
  if (bankForm) {
    bankForm.addEventListener("submit", handleBankFormSubmit);
  }
  document
    .getElementById("createModal")
    .addEventListener("shown", initCreateModal);
}

// Manage Question Banks

// Load question banks from Firebase
function loadQuestionBanks() {
  const banksGrid = document.getElementById("banksGrid");
  const emptyState = document.getElementById("emptyState");

  // Show loading state
  banksGrid.innerHTML = `
          <div class="empty-state">
            <div class="spinner"></div>
            <p>Loading question banks...</p>
          </div>
        `;

  const userId = currentUser.uid;
  const banksRef = database.ref(`users/${userId}/questionBanks`);

  banksRef.on(
    "value",
    (snapshot) => {
      questionBanks = [];
      banksGrid.innerHTML = "";

      if (snapshot.exists()) {
        snapshot.forEach((childSnapshot) => {
          const bank = childSnapshot.val();
          bank.id = childSnapshot.key;
          questionBanks.push(bank);

          const bankCard = createBankCard(bank);
          banksGrid.appendChild(bankCard);
        });
        emptyState.style.display = "none";
      } else {
        emptyState.style.display = "block";
      }
    },
    (error) => {
      console.error("Error loading question banks:", error);
      showToast("Error loading question banks", true);
      emptyState.style.display = "block";
    }
  );
}

// Create bank card HTML
function createBankCard(bank) {
  const card = document.createElement("div");
  card.className = "bank-card";
  card.innerHTML = `
          <div class="bank-header">
            <div>
              <h3 class="bank-title">${bank.name}</h3>
              <span class="bank-category">${getCategoryLabel(
                bank.category
              )}</span>
            </div>
          </div>
          <p class="bank-description">${
            bank.description || "No description provided."
          }</p>
          <div class="bank-stats">
            <div class="bank-stat">
              <span class="stat-number">${
                bank.questions ? bank.questions.length : 0
              }</span>
              <span class="stat-label">Questions</span>
            </div>
            <div class="bank-stat">
              <span class="stat-number">${
                bank.createdAt
                  ? new Date(bank.createdAt).toLocaleDateString()
                  : "N/A"
              }</span>
              <span class="stat-label">Created</span>
            </div>
          </div>
          <div class="bank-actions">
            <button class="btn btn-sm btn-outline" onclick="viewBank('${
              bank.id
            }')">
              <i class="fa-solid fa-eye"></i> View
            </button>
            <button class="btn btn-sm" onclick="editBank('${bank.id}')">
              <i class="fa-solid fa-edit"></i> Edit
            </button>
            <button class="btn btn-sm btn-danger" onclick="deleteBank('${
              bank.id
            }')">
              <i class="fa-solid fa-trash"></i> Delete
            </button>
          </div>
        `;
  return card;
}

// Get category label
function getCategoryLabel(category) {
  const categories = {
    technical: "Technical Training",
    "soft-skills": "Soft Skills",
    feedback: "Feedback Forms",
    evaluation: "Course Evaluation",
  };
  return categories[category] || category;
}

function openModal(modalId) {
  document.getElementById(modalId).classList.add("show");
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.remove("show");
  if (modalId === "createModal") {
    resetForm();
  }
}

function resetForm() {
  document.getElementById("bankForm").reset();
  document.getElementById("questionsList").innerHTML = "";
  document.getElementById("modalTitle").textContent =
    "Create New Question Bank";
  document.getElementById("submitButton").textContent = "Create Bank";
  currentEditingBank = null;
}

function viewBank(bankId) {
  const bank = questionBanks.find((b) => b.id === bankId);
  if (!bank) return;

  const content = `
          <div class="form-group">
            <strong>Name:</strong> ${bank.name}
          </div>
          <div class="form-group">
            <strong>Category:</strong> ${getCategoryLabel(bank.category)}
          </div>
          <div class="form-group">
            <strong>Description:</strong> ${
              bank.description || "No description"
            }
          </div>
          <div class="form-group">
            <strong>Questions:</strong>
            <div style="margin-top: 1rem;">
              ${
                bank.questions
                  ? bank.questions
                      .map(
                        (q, index) => `
                <div class="question-item">
                  <div class="question-text">${index + 1}. ${q.text}</div>
                  <div class="question-type">${q.type}</div>
                </div>
              `
                      )
                      .join("")
                  : "No questions"
              }
            </div>
          </div>
        `;

  document.getElementById("viewBankContent").innerHTML = content;
  currentEditingBank = bankId;
  openModal("viewModal");
}

function editBank(bankId) {
  const bank = questionBanks.find((b) => b.id === bankId);
  if (!bank) return;

  currentEditingBank = bankId;
  document.getElementById("modalTitle").textContent = "Edit Question Bank";
  document.getElementById("submitButton").textContent = "Update Bank";

  // Fill form with existing data
  document.getElementById("bankName").value = bank.name;
  document.getElementById("bankCategory").value = bank.category;
  document.getElementById("bankDescription").value = bank.description || "";

  // Load questions
  const questionsList = document.getElementById("questionsList");
  questionsList.innerHTML = "";
  if (bank.questions) {
    bank.questions.forEach((question, index) => {
      addQuestion(question.text, question.type, index);
    });
  }

  openModal("createModal");
}

function editCurrentBank() {
  closeModal("viewModal");
  if (currentEditingBank) {
    editBank(currentEditingBank);
  }
}

function deleteBank(bankId) {
  if (
    confirm(
      "Are you sure you want to delete this question bank? This action cannot be undone."
    )
  ) {
    const userId = currentUser.uid;
    database
      .ref(`users/${userId}/questionBanks/${bankId}`)
      .remove()
      .then(() => {
        showToast("Question bank deleted successfully!");
      })
      .catch((error) => {
        console.error("Error deleting bank:", error);
        showToast("Error deleting question bank", true);
      });
  }
}

function addQuestion(text = "", type = "rating", index = null) {
  const questionsList = document.getElementById("questionsList");
  const questionId = index !== null ? index : Date.now();

  const questionDiv = document.createElement("div");
  questionDiv.className = "question-item";
  questionDiv.innerHTML = `
          <button class="delete-question-btn" onclick="deleteQuestion('${questionId}')">
            <i class="fa-solid fa-times"></i>
          </button>
          <div class="form-group">
            <label class="form-label">Question Text</label>
            <input 
              type="text" 
              class="form-control question-text-input" 
              placeholder="Enter question text"
              value="${text}"
              data-question-id="${questionId}"
            >
          </div>
          <div class="form-group">
            <label class="form-label">Question Type</label>
            <select class="form-control question-type-select" data-question-id="${questionId}">
              <option value="rating" ${
                type === "rating" ? "selected" : ""
              }>Rating Scale (1-5)</option>
            </select>
          </div>
        `;

  questionsList.appendChild(questionDiv);
}

function deleteQuestion(questionId) {
  const questionElement = document
    .querySelector(`[data-question-id="${questionId}"]`)
    .closest(".question-item");
  if (questionElement) {
    questionElement.remove();
  }
}

// Form submission
function handleBankFormSubmit(e) {
  e.preventDefault();

  const userId = currentUser.uid;
  const bankName = document.getElementById("bankName").value;
  const bankCategory = document.getElementById("bankCategory").value;
  const bankDescription = document.getElementById("bankDescription").value;

  // Collect questions
  const questions = [];
  const questionInputs = document.querySelectorAll(".question-text-input");
  const questionTypeSelects = document.querySelectorAll(
    ".question-type-select"
  );

  questionInputs.forEach((input, index) => {
    const text = input.value.trim();
    const type = questionTypeSelects[index].value;
    if (text) {
      questions.push({ text, type });
    }
  });

  if (questions.length === 0) {
    showToast("Please add at least one question", true);
    return;
  }

  const bankData = {
    name: bankName,
    category: bankCategory,
    description: bankDescription,
    questions: questions,
    questionCount: questions.length,
    updatedAt: Date.now(),
  };

  // Only add createdAt for new banks, not when updating
  if (!currentEditingBank) {
    bankData.createdAt = Date.now();
  }

  // Show loading state
  const submitButton = document.getElementById("submitButton");
  const originalText = submitButton.textContent;
  submitButton.innerHTML = '<div class="spinner"></div> Processing...';
  submitButton.disabled = true;

  let promise;
  if (currentEditingBank) {
    // Update existing bank
    promise = database
      .ref(`users/${userId}/questionBanks/${currentEditingBank}`)
      .update(bankData);
  } else {
    // Create new bank
    promise = database.ref(`users/${userId}/questionBanks`).push(bankData);
  }

  promise
    .then(() => {
      showToast(
        currentEditingBank
          ? "Question bank updated successfully!"
          : "Question bank created successfully!"
      );
      closeModal("createModal");
      resetForm();
    })
    .catch((error) => {
      console.error("Error saving bank:", error);
      showToast("Error saving question bank", true);
    })
    .finally(() => {
      submitButton.textContent = originalText;
      submitButton.disabled = false;
    });
}

// Search functionality
function searchQuestionBanks() {
  const searchTerm = this.value.toLowerCase();
  const bankCards = document.querySelectorAll(".bank-card");

  bankCards.forEach((card) => {
    const title = card.querySelector(".bank-title").textContent.toLowerCase();
    const description = card
      .querySelector(".bank-description")
      .textContent.toLowerCase();

    if (title.includes(searchTerm) || description.includes(searchTerm)) {
      card.style.display = "block";
    } else {
      card.style.display = "none";
    }
  });
}

// Category filter
function filterQuestionBanks() {
  const selectedCategory = this.value;
  const bankCards = document.querySelectorAll(".bank-card");

  bankCards.forEach((card) => {
    const category = card
      .querySelector(".bank-category")
      .textContent.toLowerCase();
    const categoryValue =
      {
        "technical training": "technical",
        "course evaluation": "evaluation",
        "soft skills": "soft-skills",
        "feedback forms": "feedback",
      }[category] || "";

    if (!selectedCategory || categoryValue === selectedCategory) {
      card.style.display = "block";
    } else {
      card.style.display = "none";
    }
  });
}

// Close modals when clicking outside
document.querySelectorAll(".modal").forEach((modal) => {
  modal.addEventListener("click", function (e) {
    if (e.target === this) {
      this.classList.remove("show");
    }
  });
});

// Add initial question when creating new bank
function initCreateModal() {
  if (!currentEditingBank) {
    addQuestion();
  }
}

// Show toast notification
function showToast(message, isError = false) {
  const toast = document.createElement("div");
  toast.className = `toast ${isError ? "error" : ""}`;
  toast.innerHTML = `
          <i class="fa-solid ${
            isError ? "fa-exclamation-circle" : "fa-check-circle"
          }"></i>
          <span>${message}</span>
        `;

  document.body.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3000);
}
