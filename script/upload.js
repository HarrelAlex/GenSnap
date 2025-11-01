let selectedFile = null;
let uploadToDelete = null;

function initPage(userId) {
  loadRecentUploads(userId);
  setupEventListeners();
}

const uploadArea = document.getElementById("uploadArea");
const fileInput = document.getElementById("fileInput");
const fileInfo = document.getElementById("fileInfo");
const fileName = document.getElementById("fileName");
const fileSize = document.getElementById("fileSize");
const progressFill = document.getElementById("progressFill");
const uploadForm = document.getElementById("uploadForm");
const cancelBtn = document.getElementById("cancelBtn");
const recentUploadsList = document.getElementById("recentUploadsList");
const deleteModal = document.getElementById("deleteModal");
const cancelDeleteBtn = document.getElementById("cancelDeleteBtn");
const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");

function setupEventListeners() {
  // File upload functionality
  if (uploadArea) {
    uploadArea.addEventListener("dragover", (e) => {
      e.preventDefault();
      uploadArea.classList.add("dragover");
    });

    uploadArea.addEventListener("dragleave", () => {
      uploadArea.classList.remove("dragover");
    });

    uploadArea.addEventListener("drop", (e) => {
      e.preventDefault();
      uploadArea.classList.remove("dragover");

      const files = e.dataTransfer.files;
      if (files.length > 0) {
        handleFileSelect(files[0]);
      }
    });

    uploadArea.addEventListener("click", () => {
      fileInput.click();
    });
  }

  if (fileInput) {
    fileInput.addEventListener("change", (e) => {
      if (e.target.files.length > 0) {
        handleFileSelect(e.target.files[0]);
      }
    });
  }

  if (cancelBtn) {
    cancelBtn.addEventListener("click", resetUploadForm);
  }

  if (uploadForm) {
    uploadForm.addEventListener("submit", handleFormSubmission);
  }

  // Modal handlers
  if (cancelDeleteBtn) {
    cancelDeleteBtn.addEventListener("click", () => {
      document.getElementById("deleteModal").classList.remove("show");
      uploadToDelete = null;
    });
  }

  if (confirmDeleteBtn) {
    confirmDeleteBtn.addEventListener("click", handleDeleteConfirmation);
  }
}

function handleFileSelect(file) {
  if (!file.name.match(/\.(xlsx|xls)$/)) {
    alert("Please select a valid Excel file (.xlsx or .xls)");
    return;
  }

  selectedFile = file;
  fileName.textContent = file.name;
  fileSize.textContent = formatFileSize(file.size);
  fileInfo.classList.add("show");
}

function formatFileSize(bytes) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

// Cancel button
function resetUploadForm() {
  uploadForm.reset();
  fileInfo.classList.remove("show");
  progressFill.style.width = "0%";
  selectedFile = null;
}

// Form submission
async function handleFormSubmission(e) {
  e.preventDefault();

  if (!selectedFile) {
    alert("Please select a file to upload");
    return;
  }

  const user = auth.currentUser;
  if (!user) {
    alert("Please log in to upload files");
    return;
  }

  const formTitle = document.getElementById("formTitle").value;
  const batchName = document.getElementById("batchName").value;

  // Show progress
  let progress = 0;
  const interval = setInterval(() => {
    progress += 5;
    if (progress > 90) clearInterval(interval); // Stop at 90%, complete after processing
    progressFill.style.width = progress + "%";
  }, 100);

  try {
    // Read and process the Excel file
    const data = await readExcelFile(selectedFile);
    const processedData = processExcelData(data);

    // Add metadata
    processedData.metadata = {
      formTitle,
      batchName,
      fileName: selectedFile.name,
      fileSize: selectedFile.size,
      uploadDate: new Date().toISOString(),
      totalTrainees: processedData.totalTrainees,
      totalQuestions: processedData.totalQuestions,
      totalTrainers: processedData.totalTrainers,
    };

    // Save to Firebase - using new directory structure: users/{userid}/uploads
    const timestamp = new Date().getTime();
    const uploadRef = database.ref(
      "users/" + user.uid + "/uploads/" + timestamp
    );

    await uploadRef.set(processedData);

    // Complete progress
    progressFill.style.width = "100%";

    setTimeout(() => {
      alert("File uploaded and processed successfully!");
      uploadForm.reset();
      fileInfo.classList.remove("show");
      progressFill.style.width = "0%";
      selectedFile = null;

      // Reload recent uploads
      loadRecentUploads(user.uid);
    }, 500);
  } catch (error) {
    console.error("Error processing file:", error);
    alert("Error processing file: " + error.message);
    progressFill.style.width = "0%";
  }
}

async function handleDeleteConfirmation() {
  if (uploadToDelete) {
    try {
      const user = auth.currentUser;
      if (!user) return;

      const uploadRef = database.ref(
        "users/" + user.uid + "/uploads/" + uploadToDelete.id
      );
      await uploadRef.remove();

      // Remove from UI
      const uploadItem = document.getElementById(`upload-${uploadToDelete.id}`);
      if (uploadItem) {
        uploadItem.remove();
      }

      // Show success message
      showToast("Upload deleted successfully!", "success");
    } catch (error) {
      console.error("Error deleting upload:", error);
      showToast("Failed to delete upload. Please try again.", "error");
    } finally {
      deleteModal.classList.remove("show");
      uploadToDelete = null;
    }
  }
}

// Function to load recent uploads
function loadRecentUploads(userId) {
  recentUploadsList.innerHTML = `
          <div class="empty-state">
            <div class="spinner"></div>
            <p>Loading question banks...</p>
          </div>
        `;
  const uploadsRef = database.ref("users/" + userId + "/uploads");

  uploadsRef
    .orderByKey()
    .limitToLast(5)
    .once("value")
    .then((snapshot) => {
      recentUploadsList.innerHTML = "";

      if (!snapshot.exists()) {
        recentUploadsList.innerHTML = "<li>No recent uploads</li>";
        return;
      }

      const uploads = [];
      snapshot.forEach((childSnapshot) => {
        uploads.push({
          id: childSnapshot.key,
          ...childSnapshot.val().metadata,
        });
      });

      // Reverse to show most recent first
      uploads.reverse();

      uploads.forEach((upload) => {
        const li = document.createElement("li");
        li.className = "upload-item";
        li.id = `upload-${upload.id}`;

        const uploadDate = new Date(upload.uploadDate);
        const timeAgo = getTimeAgo(uploadDate);

        li.innerHTML = `
                <div class="upload-info">
                  <i class="fa-solid fa-file-excel"></i>
                  <div class="upload-details">
                    <h4>${upload.formTitle}</h4>
                    <p>Uploaded ${timeAgo} • ${
          upload.totalTrainees || 0
        } responses</p>
                  </div>
                </div>
                <div class="upload-actions">
                  <span class="upload-status status-success">Processed</span>
                  <button class="delete-btn" data-id="${
                    upload.id
                  }" title="Delete upload">
                    <i class="fas fa-trash"></i>
                  </button>
                </div>
              `;

        recentUploadsList.appendChild(li);
      });

      // Add event listeners to delete buttons
      document.querySelectorAll(".delete-btn").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          const uploadId = e.currentTarget.getAttribute("data-id");
          const upload = uploads.find((u) => u.id === uploadId);
          if (upload) {
            showDeleteConfirmation(upload);
          }
        });
      });
    })
    .catch((error) => {
      console.error("Error loading recent uploads:", error);
      recentUploadsList.innerHTML = "<li>Error loading recent uploads</li>";
    });
}

// Show delete confirmation modal
function showDeleteConfirmation(upload) {
  uploadToDelete = upload;
  deleteModal.classList.add("show");
}

// Helper function to get time ago
function getTimeAgo(date) {
  const now = new Date();
  const diffInSeconds = Math.floor((now - date) / 1000);

  if (diffInSeconds < 60) {
    return `${diffInSeconds} seconds ago`;
  }

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    return `${diffInMinutes} minutes ago`;
  }

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return `${diffInHours} hours ago`;
  }

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) {
    return `${diffInDays} days ago`;
  }

  const diffInWeeks = Math.floor(diffInDays / 7);
  if (diffInWeeks < 4) {
    return `${diffInWeeks} weeks ago`;
  }

  const diffInMonths = Math.floor(diffInDays / 30);
  return `${diffInMonths} months ago`;
}

// Function to read Excel file
function readExcelFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = function (e) {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        resolve(workbook);
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = function (error) {
      reject(error);
    };

    reader.readAsArrayBuffer(file);
  });
}

// Function to process Excel data
function processExcelData(workbook) {
  // Get the first worksheet
  const worksheet = workbook.Sheets[workbook.SheetNames[0]];
  const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

  // Extract headers
  const headers = jsonData[0];

  // Determine file type based on header patterns
  const hasOverallRating = headers.some(
    (header) =>
      header &&
      typeof header === "string" &&
      header.includes("Overall program rating")
  );

  // Detect if this is a multi-trainer file by looking for repeating name patterns
  const trainerNames = detectTrainerNames(headers);

  if (trainerNames.length > 1) {
    return processMultiTrainerFile(jsonData, headers, trainerNames);
  } else if (hasOverallRating) {
    return processSingleTrainerFile(jsonData, headers);
  } else {
    throw new Error(
      "Unknown file format. Please upload a valid feedback Excel file."
    );
  }
}

// Function to dynamically detect trainer names from headers
function detectTrainerNames(headers) {
  const trainerNames = new Set();
  const namePatterns = {};

  headers.forEach((header, index) => {
    if (header && typeof header === "string" && index >= 6) {
      // Start from column 7
      // Look for patterns that indicate trainer names
      const match = header.match(/^([A-Za-z\s\.]+)(\d*)$/);

      if (match) {
        const potentialName = match[1].trim();
        const questionNum = match[2] || "1";

        if (
          potentialName &&
          potentialName.length > 2 &&
          !potentialName.match(
            /rating|question|program|trainer|session|activities|exercise|interaction|expert|approachable|participation|enthusiasm|attention|arrangements|location|seating|projector/i
          )
        ) {
          if (!namePatterns[potentialName]) {
            namePatterns[potentialName] = new Set();
          }
          namePatterns[potentialName].add(questionNum);

          // If we see the same name with multiple question numbers, it's likely a trainer
          if (namePatterns[potentialName].size >= 2) {
            trainerNames.add(potentialName);
          }
        }
      }
    }
  });

  // If no multi-question trainers found, look for single trainers with rating columns
  if (trainerNames.size === 0) {
    headers.forEach((header, index) => {
      if (header && typeof header === "string" && index >= 6) {
        // Look for rating columns that might belong to a single trainer
        if (header.match(/Excellent|Very Good|Good|Average|Poor/i)) {
          // Check if this might be a trainer name by looking at previous headers
          for (let i = index - 1; i >= 6; i--) {
            const prevHeader = headers[i];
            if (
              prevHeader &&
              typeof prevHeader === "string" &&
              prevHeader.length > 3 &&
              !prevHeader.match(
                /rating|question|program|trainer|session|activities|exercise|interaction|expert|approachable|participation|enthusiasm|attention|arrangements|location|seating|projector/i
              )
            ) {
              trainerNames.add(prevHeader);
              break;
            }
          }
        }
      }
    });
  }

  return Array.from(trainerNames);
}

// Process multi-trainer file format
function processMultiTrainerFile(jsonData, headers, trainerNames) {
  const trainerColumns = {};
  const questionMap = {};
  const trainers = new Set(trainerNames);

  // Find trainer columns and question indices
  headers.forEach((header, index) => {
    if (header && typeof header === "string") {
      // Check if this header matches any detected trainer name pattern
      for (const trainerName of trainerNames) {
        if (header.startsWith(trainerName)) {
          const questionNum = header.replace(trainerName, "").trim() || "1";

          if (!trainerColumns[trainerName]) {
            trainerColumns[trainerName] = {};
          }

          trainerColumns[trainerName][questionNum] = index;
          break;
        }
      }

      // Map other important columns
      if (header.includes("What went well")) {
        questionMap.positiveComments = index;
      } else if (
        header.includes("needs improvement") ||
        header.includes("less liked")
      ) {
        questionMap.negativeComments = index;
      } else if (header === "Name" || header === "Name2") {
        questionMap.name = index;
      } else if (header === "Overall program rating") {
        questionMap.overallRating = index;
      }
    }
  });

  // Extract ratings and comments
  const ratings = {};
  const comments = {
    positive: [],
    negative: [],
  };

  let totalTrainees = 0;

  // Initialize rating counts for each question
  for (const trainer of trainers) {
    ratings[trainer] = {};
    for (const qNum in trainerColumns[trainer]) {
      ratings[trainer][qNum] = {
        Excellent: 0,
        "Very Good": 0,
        Good: 0,
        Average: 0,
        Poor: 0,
        Total: 0,
        Sum: 0,
      };
    }
  }

  // Process each row (skip header row)
  for (let i = 1; i < jsonData.length; i++) {
    const row = jsonData[i];
    if (
      row.length === 0 ||
      !row.some((cell) => cell !== undefined && cell !== null && cell !== "")
    )
      continue;

    totalTrainees++;

    // Process ratings for each trainer and question
    for (const trainer of trainers) {
      for (const qNum in trainerColumns[trainer]) {
        const colIndex = trainerColumns[trainer][qNum];
        if (colIndex < row.length) {
          const rating = row[colIndex];
          if (rating && ratings[trainer][qNum][rating] !== undefined) {
            ratings[trainer][qNum][rating]++;
            ratings[trainer][qNum]["Total"]++;

            // Add to sum for average calculation
            switch (rating) {
              case "Excellent":
                ratings[trainer][qNum]["Sum"] += 5;
                break;
              case "Very Good":
                ratings[trainer][qNum]["Sum"] += 4;
                break;
              case "Good":
                ratings[trainer][qNum]["Sum"] += 3;
                break;
              case "Average":
                ratings[trainer][qNum]["Sum"] += 2;
                break;
              case "Poor":
                ratings[trainer][qNum]["Sum"] += 1;
                break;
            }
          }
        }
      }
    }

    // Extract comments
    if (
      questionMap.positiveComments !== undefined &&
      row[questionMap.positiveComments] &&
      String(row[questionMap.positiveComments]).trim() !== ""
    ) {
      comments.positive.push(String(row[questionMap.positiveComments]).trim());
    }

    if (
      questionMap.negativeComments !== undefined &&
      row[questionMap.negativeComments] &&
      String(row[questionMap.negativeComments]).trim() !== ""
    ) {
      comments.negative.push(String(row[questionMap.negativeComments]).trim());
    }
  }

  // Calculate overall statistics and trainer scores
  let totalRatings = 0;
  let sumRatings = 0;
  let excellentCount = 0;

  // Calculate individual trainer scores
  const trainerScores = {};

  for (const trainer of trainers) {
    let trainerTotalRatings = 0;
    let trainerSumRatings = 0;

    for (const qNum in ratings[trainer]) {
      const questionRatings = ratings[trainer][qNum];
      trainerTotalRatings += questionRatings["Total"];
      trainerSumRatings += questionRatings["Sum"];
      totalRatings += questionRatings["Total"];
      sumRatings += questionRatings["Sum"];
      excellentCount += questionRatings["Excellent"];
    }

    // Calculate average score for this trainer
    trainerScores[trainer] =
      trainerTotalRatings > 0
        ? (trainerSumRatings / trainerTotalRatings).toFixed(2)
        : 0;
  }

  const overallRating =
    totalRatings > 0 ? (sumRatings / totalRatings).toFixed(2) : 0;
  const participationRate =
    totalTrainees > 0
      ? Math.round(
          (totalRatings / (totalTrainees * Object.keys(ratings).length)) * 100
        )
      : 0;

  // Count questions (assuming each trainer has the same number of questions)
  let totalQuestions = 0;
  if (trainers.size > 0) {
    const firstTrainer = Array.from(trainers)[0];
    totalQuestions = Object.keys(ratings[firstTrainer] || {}).length;
  }

  return {
    totalTrainees,
    totalQuestions,
    totalTrainers: trainers.size,
    overallRating,
    excellentCount,
    participationRate: participationRate + "%",
    ratings,
    comments,
    trainers: Array.from(trainers),
    trainerScores,
    fileType: "multi-trainer",
  };
}

// Process single trainer file format
function processSingleTrainerFile(jsonData, headers) {
  const questionColumns = {};
  const questionMap = {};

  // Find question columns (single trainer format)
  // Questions are in columns H to K (indexes 7-10)
  for (let i = 7; i <= 10; i++) {
    if (i < headers.length && headers[i]) {
      const questionNum = (i - 6).toString();
      questionColumns[questionNum] = i;
    }
  }

  // Map other important columns
  headers.forEach((header, index) => {
    if (header && typeof header === "string") {
      if (header.includes("What went well")) {
        questionMap.positiveComments = index;
      } else if (
        header.includes("needs improvement") ||
        header.includes("less liked")
      ) {
        questionMap.negativeComments = index;
      } else if (header === "Name" || header === "Name2") {
        questionMap.name = index;
      } else if (header === "Overall program rating") {
        questionMap.overallRating = index;
      }
    }
  });

  // Extract ratings and comments
  const ratings = {
    Trainer: {}, // Use generic "Trainer" name since single trainer files don't have trainer names
  };
  const comments = {
    positive: [],
    negative: [],
  };

  let totalTrainees = 0;
  let overallRatingSum = 0;

  // Initialize rating counts for each question
  for (const qNum in questionColumns) {
    ratings["Trainer"][qNum] = {
      Excellent: 0,
      "Very Good": 0,
      Good: 0,
      Average: 0,
      Poor: 0,
      Total: 0,
      Sum: 0,
    };
  }

  // Process each row (skip header row)
  for (let i = 1; i < jsonData.length; i++) {
    const row = jsonData[i];
    if (
      row.length === 0 ||
      !row.some((cell) => cell !== undefined && cell !== null && cell !== "")
    )
      continue;

    totalTrainees++;

    // Process overall rating if available
    if (
      questionMap.overallRating !== undefined &&
      row[questionMap.overallRating]
    ) {
      const ratingValue = parseFloat(row[questionMap.overallRating]);
      if (!isNaN(ratingValue)) {
        overallRatingSum += ratingValue;
      }
    }

    // Process ratings for each question
    for (const qNum in questionColumns) {
      const colIndex = questionColumns[qNum];
      if (colIndex < row.length) {
        const rating = row[colIndex];
        if (rating && ratings["Trainer"][qNum][rating] !== undefined) {
          ratings["Trainer"][qNum][rating]++;
          ratings["Trainer"][qNum]["Total"]++;

          // Add to sum for average calculation
          switch (rating) {
            case "Excellent":
              ratings["Trainer"][qNum]["Sum"] += 5;
              break;
            case "Very Good":
              ratings["Trainer"][qNum]["Sum"] += 4;
              break;
            case "Good":
              ratings["Trainer"][qNum]["Sum"] += 3;
              break;
            case "Average":
              ratings["Trainer"][qNum]["Sum"] += 2;
              break;
            case "Poor":
              ratings["Trainer"][qNum]["Sum"] += 1;
              break;
          }
        }
      }
    }

    // Extract comments
    if (
      questionMap.positiveComments !== undefined &&
      row[questionMap.positiveComments] &&
      String(row[questionMap.positiveComments]).trim() !== ""
    ) {
      comments.positive.push(String(row[questionMap.positiveComments]).trim());
    }

    if (
      questionMap.negativeComments !== undefined &&
      row[questionMap.negativeComments] &&
      String(row[questionMap.negativeComments]).trim() !== ""
    ) {
      comments.negative.push(String(row[questionMap.negativeComments]).trim());
    }
  }

  // Calculate overall statistics
  let totalRatings = 0;
  let sumRatings = 0;
  let excellentCount = 0;

  for (const qNum in ratings["Trainer"]) {
    const questionRatings = ratings["Trainer"][qNum];
    totalRatings += questionRatings["Total"];
    sumRatings += questionRatings["Sum"];
    excellentCount += questionRatings["Excellent"];
  }

  // Calculate average score for the trainer
  const trainerScores = {};
  trainerScores["Trainer"] =
    totalRatings > 0 ? (sumRatings / totalRatings).toFixed(2) : 0;

  // Use overall rating from column if available, otherwise calculate from ratings
  const overallRating =
    questionMap.overallRating !== undefined && totalTrainees > 0
      ? (overallRatingSum / totalTrainees).toFixed(2)
      : trainerScores["Trainer"];

  const participationRate =
    totalTrainees > 0
      ? Math.round(
          (totalRatings /
            (totalTrainees * Object.keys(questionColumns).length)) *
            100
        )
      : 0;

  return {
    totalTrainees,
    totalQuestions: Object.keys(questionColumns).length,
    totalTrainers: 1,
    overallRating,
    excellentCount,
    participationRate: participationRate + "%",
    ratings,
    comments,
    trainers: ["Trainer"],
    trainerScores,
    fileType: "single-trainer",
  };
}

function showToast(message, type = "success") {
  // Remove existing toast if any
  const existingToast = document.querySelector(".toast");
  if (existingToast) {
    existingToast.remove();
  }

  // Create new toast
  const toast = document.createElement("div");
  toast.className = `toast ${type === "error" ? "error" : ""}`;

  const icon =
    type === "error" ? "fas fa-exclamation-circle" : "fas fa-check-circle";
  toast.innerHTML = `
          <i class="${icon}"></i>
          <span>${message}</span>
        `;

  document.body.appendChild(toast);

  // Remove toast after 3 seconds
  setTimeout(() => {
    if (toast.parentNode) {
      toast.remove();
    }
  }, 3000);
}
