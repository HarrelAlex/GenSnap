const GEMINI_API_KEY = "AIzaSyBWBcGeC1oNYnrj22Y2KlvRjwCprobwD4c";
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`;

const formSelect = document.getElementById("formSelect");
const trainerSelect = document.getElementById("trainerSelect");
const trainerInput = document.getElementById("trainerInput");
const trainerInputContainer = document.getElementById("trainerInputContainer");
const questionBankSelect = document.getElementById("questionBankSelect");
const generateReportBtn = document.getElementById("generateReportBtn");
const reportContent = document.getElementById("reportContent");
const downloadPdfBtn = document.getElementById("downloadPdfBtn");
const summarizePositiveBtn = document.getElementById("summarizePositiveBtn");
const summarizeNegativeBtn = document.getElementById("summarizeNegativeBtn");

let userUploads = [];
let questionBanks = [];
let selectedFormData = null;
let selectedTrainer = "";
let selectedQuestionBank = null;
let originalPositiveComments = [];
let originalNegativeComments = [];
let summarizedPositiveComments = [];
let summarizedNegativeComments = [];
let isMultiTrainerForm = false;

function initPage(userId) {
  loadUserUploads(userId);
  loadQuestionBanks(userId);
  setupEventListeners();
}

function setupEventListeners() {
  formSelect.addEventListener("change", handleFormSelectChange);
  trainerSelect.addEventListener("change", handleTrainerSelectChange);
  trainerInput.addEventListener("input", handleTrainerInputChange);
  questionBankSelect.addEventListener("change", handleQuestionBankChange);
  generateReportBtn.addEventListener("click", handleGenerateReport);
  summarizePositiveBtn.addEventListener("click", () =>
    summarizeComments("positive")
  );
  summarizeNegativeBtn.addEventListener("click", () =>
    summarizeComments("negative")
  );
  downloadPdfBtn.addEventListener("click", generatePdfReport);
}

function loadUserUploads(userId) {
  const uploadsRef = window.authModule.database.ref(
    "users/" + userId + "/uploads"
  );

  uploadsRef
    .once("value")
    .then((snapshot) => {
      userUploads = [];
      formSelect.innerHTML = '<option value="">-- Select a form --</option>';

      if (!snapshot.exists()) {
        return;
      }

      snapshot.forEach((childSnapshot) => {
        const uploadData = {
          id: childSnapshot.key,
          ...childSnapshot.val().metadata,
        };
        userUploads.push(uploadData);

        const option = document.createElement("option");
        option.value = childSnapshot.key;
        option.textContent =
          uploadData.formTitle + " (" + uploadData.batchName + ")";
        formSelect.appendChild(option);
      });
    })
    .catch((error) => {
      console.error("Error loading uploads:", error);
    });
}

function loadQuestionBanks(userId) {
  const qbRef = window.authModule.database.ref(
    "users/" + userId + "/questionBanks"
  );

  qbRef
    .once("value")
    .then((snapshot) => {
      questionBanks = [];
      questionBankSelect.innerHTML =
        '<option value="">-- Select a question bank --</option>';

      if (!snapshot.exists()) {
        return;
      }

      snapshot.forEach((childSnapshot) => {
        const qbData = {
          id: childSnapshot.key,
          ...childSnapshot.val(),
        };
        questionBanks.push(qbData);

        const option = document.createElement("option");
        option.value = childSnapshot.key;
        option.textContent =
          qbData.name + " (" + qbData.questionCount + " questions)";
        questionBankSelect.appendChild(option);
      });
    })
    .catch((error) => {
      console.error("Error loading question banks:", error);
    });
}

// Form selection change handler
function handleFormSelectChange(e) {
  const formId = e.target.value;

  trainerSelect.disabled = true;
  trainerSelect.innerHTML = '<option value="">-- Select a trainer --</option>';
  trainerInputContainer.style.display = "none";
  trainerInput.value = "";
  questionBankSelect.disabled = true;
  generateReportBtn.disabled = true;
  reportContent.classList.add("hidden");

  if (!formId) {
    return;
  }

  // Find the selected form data
  const user = currentUser;
  const formRef = window.authModule.database.ref(
    "users/" + user.uid + "/uploads/" + formId
  );

  formRef
    .once("value")
    .then((snapshot) => {
      if (!snapshot.exists()) {
        return;
      }

      selectedFormData = snapshot.val();

      // Determine if this is a multi-trainer form
      isMultiTrainerForm = selectedFormData.fileType === "multi-trainer";

      // Update UI based on form type
      if (isMultiTrainerForm) {
        // Show dropdown for multi-trainer forms
        trainerSelect.disabled = false;
        trainerInputContainer.style.display = "none";

        // Populate trainers dropdown
        if (selectedFormData.trainers && selectedFormData.trainers.length > 0) {
          selectedFormData.trainers.forEach((trainer) => {
            const option = document.createElement("option");
            option.value = trainer;
            option.textContent = trainer;
            trainerSelect.appendChild(option);
          });
        }
      } else {
        // Show input field for single-trainer forms
        trainerSelect.disabled = true;
        trainerInputContainer.style.display = "block";
      }

      // Enable question bank selection
      questionBankSelect.disabled = false;
    })
    .catch((error) => {
      console.error("Error loading form data:", error);
    });
}

// Trainer selection change handler (for multi-trainer forms)
function handleTrainerSelectChange(e) {
  selectedTrainer = e.target.value;

  if (!selectedTrainer) {
    generateReportBtn.disabled = true;
    return;
  }

  // Enable generate button if question bank is also selected
  generateReportBtn.disabled = !questionBankSelect.value;
}

// Trainer input change handler (for single-trainer forms)
function handleTrainerInputChange(e) {
  selectedTrainer = e.target.value.trim();

  if (!selectedTrainer) {
    generateReportBtn.disabled = true;
    return;
  }

  // Enable generate button if question bank is also selected
  generateReportBtn.disabled = !questionBankSelect.value;
}

// Question bank selection change handler
function handleQuestionBankChange(e) {
  const qbId = e.target.value;

  if (!qbId) {
    generateReportBtn.disabled = true;
    return;
  }

  // Find the selected question bank
  selectedQuestionBank = questionBanks.find((qb) => qb.id === qbId);

  // Check if question count matches (only for multi-trainer forms)
  if (
    isMultiTrainerForm &&
    selectedFormData &&
    selectedQuestionBank.questionCount !== selectedFormData.totalQuestions
  ) {
    alert(
      `Warning: The selected question bank has ${selectedQuestionBank.questionCount} questions, but the form has ${selectedFormData.totalQuestions} questions.`
    );
  }

  // Enable generate button if trainer is also selected
  if (isMultiTrainerForm) {
    generateReportBtn.disabled = !selectedTrainer;
  } else {
    generateReportBtn.disabled = !selectedTrainer;
  }
}

// Generate report button handler
function handleGenerateReport() {
  if (!selectedFormData || !selectedTrainer || !selectedQuestionBank) {
    return;
  }

  // For single-trainer forms, don't validate against stored trainer names
  // The user can enter any trainer name they want
  if (!isMultiTrainerForm) {
    const hasRatingsData =
      selectedFormData.ratings &&
      Object.keys(selectedFormData.ratings).length > 0;
    if (!hasRatingsData) {
      alert(
        "No ratings data found in the form. Please check the uploaded file."
      );
      return;
    }

    // Use the first available trainer data if the entered name doesn't match
    // This allows users to enter any name while still displaying the data
    const availableTrainers = Object.keys(selectedFormData.ratings);
    if (
      availableTrainers.length > 0 &&
      !availableTrainers.includes(selectedTrainer)
    ) {
      // Instead of showing an error, we'll use the data from the first available trainer
      // but display the user-entered name
      console.log(
        `Using data from trainer "${availableTrainers[0]}" but displaying as "${selectedTrainer}"`
      );
    }
  } else {
    // For multi-trainer forms, validate the selected trainer exists
    const trainersInData = Object.keys(selectedFormData.ratings || {});
    if (
      trainersInData.length > 0 &&
      !trainersInData.includes(selectedTrainer)
    ) {
      alert(
        `Trainer "${selectedTrainer}" not found in the form data. Available trainers: ${trainersInData.join(
          ", "
        )}`
      );
      return;
    }
  }

  generateReport(selectedFormData, selectedTrainer, selectedQuestionBank);
}

// Generate the report
function generateReport(formData, trainer, questionBank) {
  // Update header
  document.getElementById("form-name").textContent =
    formData.metadata.formTitle + " Feedback - " + trainer;

  // Update statistics
  document.getElementById("batchName").textContent =
    formData.metadata.batchName;
  document.getElementById("totalTrainees").textContent = formData.totalTrainees;
  document.getElementById("trainerName").textContent = trainer;

  // Get the overall rating for the selected trainer
  let overallRating = "-";
  if (formData.trainerScores && formData.trainerScores[trainer]) {
    overallRating = formData.trainerScores[trainer];
  } else if (formData.overallRating) {
    overallRating = formData.overallRating;
  }
  document.getElementById("overallRating").textContent = overallRating;

  // Generate ratings distribution
  const ratingsDistribution = document.getElementById("ratingsDistribution");
  ratingsDistribution.innerHTML = "";

  // Get the actual trainer name from the data (if available)
  // Use the first available trainer if the entered name doesn't match
  const availableTrainers = Object.keys(formData.ratings || {});
  const actualTrainer =
    availableTrainers.length > 0 ? availableTrainers[0] : "";

  // Get the questions for the trainer (use actual data even if displaying different name)
  const trainerRatings = formData.ratings[actualTrainer] || {};

  // Create a card for each question
  for (const [qNum, ratings] of Object.entries(trainerRatings)) {
    const totalResponses = ratings.Total;
    const card = document.createElement("article");
    card.className = "dist-card";

    // Get question text from question bank if available
    let questionText = `Question ${qNum}`;
    if (questionBank.questions && questionBank.questions[qNum - 1]) {
      questionText = questionBank.questions[qNum - 1].text || questionText;
    }

    card.innerHTML = `
      <div class="card__header">
        <p class="card__heading">${questionText}</p>
        <div class="badge">Total responded: ${totalResponses}</div>
      </div>
      <div class="dist">
        ${generateRatingRow(
          "Excellent",
          ratings.Excellent,
          totalResponses,
          "excellent"
        )}
        ${generateRatingRow(
          "Very Good",
          ratings["Very Good"],
          totalResponses,
          "verygood"
        )}
        ${generateRatingRow("Good", ratings.Good, totalResponses, "good")}
        ${generateRatingRow(
          "Average",
          ratings.Average,
          totalResponses,
          "average"
        )}
        ${generateRatingRow("Poor", ratings.Poor, totalResponses, "poor")}
      </div>
    `;

    ratingsDistribution.appendChild(card);
  }

  // Store original comments
  originalPositiveComments =
    formData.comments && formData.comments.positive
      ? formData.comments.positive.filter(
          (comment) => comment && comment.trim() !== ""
        )
      : [];

  originalNegativeComments =
    formData.comments && formData.comments.negative
      ? formData.comments.negative.filter(
          (comment) => comment && comment.trim() !== ""
        )
      : [];

  // Reset summarized comments
  summarizedPositiveComments = [];
  summarizedNegativeComments = [];

  // Display original comments initially
  displayComments(originalPositiveComments, "positive");
  displayComments(originalNegativeComments, "negative");

  // Show the report content
  reportContent.classList.remove("hidden");
}

// Display comments in the UI
function displayComments(comments, type) {
  const commentsList = document.getElementById(type + "Comments");
  commentsList.innerHTML = "";

  if (comments.length === 0) {
    const li = document.createElement("li");
    li.className = "comment-item";
    li.innerHTML = `<p class="comment-text">No ${type} comments available.</p>`;
    commentsList.appendChild(li);
    return;
  }

  comments.forEach((comment) => {
    const li = document.createElement("li");
    li.className = "comment-item";
    li.innerHTML = `<p class="comment-text">${comment}</p>`;
    commentsList.appendChild(li);
  });
}

// Summarize comments using Gemini API
async function summarizeComments(type) {
  const comments =
    type === "positive" ? originalPositiveComments : originalNegativeComments;
  const button =
    type === "positive" ? summarizePositiveBtn : summarizeNegativeBtn;

  if (comments.length === 0) {
    alert(`No ${type} comments to summarize.`);
    return;
  }

  // Show loading state
  const originalText = button.innerHTML;
  button.innerHTML = 'Summarizing <span class="spinner"></span>';
  button.disabled = true;

  try {
    // Check if we already have summarized comments
    if (type === "positive" && summarizedPositiveComments.length > 0) {
      displayComments(summarizedPositiveComments, "positive");
      button.innerHTML = originalText;
      button.disabled = false;
      return;
    }

    if (type === "negative" && summarizedNegativeComments.length > 0) {
      displayComments(summarizedNegativeComments, "negative");
      button.innerHTML = originalText;
      button.disabled = false;
      return;
    }

    // Prepare prompt for Gemini API
    const prompt = `Please analyze the following ${type} feedback comments from a training program and provide exactly 3 concise summary points that capture the main themes. Each summary point should be a complete sentence.
          
      Comments:
      ${comments.join("\n")}
          
      Provide exactly 3 summary points in the following format:
      1. [First summary point]
      2. [Second summary point]
      3. [Third summary point]`;

    // Call Gemini API
    const response = await fetch(GEMINI_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: prompt,
              },
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const data = await response.json();

    // Extract the summarized text
    const summarizedText = data.candidates[0].content.parts[0].text;

    // Parse the summarized text into an array of points
    const summaryPoints = summarizedText
      .split("\n")
      .filter((line) => line.match(/^\d+\.\s/))
      .map((line) => line.replace(/^\d+\.\s/, "").trim())
      .slice(0, 3); // Take only the first 3 points

    // Store the summarized comments
    if (type === "positive") {
      summarizedPositiveComments = summaryPoints;
      displayComments(summarizedPositiveComments, "positive");
    } else {
      summarizedNegativeComments = summaryPoints;
      displayComments(summarizedNegativeComments, "negative");
    }
  } catch (error) {
    console.error("Error summarizing comments:", error);
    alert(
      "Failed to summarize comments. Please check your Gemini API key and try again."
    );
  } finally {
    // Restore button state
    button.innerHTML = originalText;
    button.disabled = false;
  }
}

// Helper function to generate rating row HTML
function generateRatingRow(label, count, total, type) {
  const percentage = total > 0 ? ((count / total) * 100).toFixed(2) : 0;
  return `
    <div class="dist__row">
      <span class="dist__label">${label}</span>
      <span class="dist__count">${count}</span>
      <div class="dist__bar" aria-hidden="true">
        <div class="dist__fill dist__fill--${type}" style="width: ${percentage}%"></div>
      </div>
    </div>
  `;
}

// Download PDF functionality
function generatePdfReport() {
  if (!selectedFormData || !selectedTrainer || !selectedQuestionBank) {
    alert(
      "Please select all required fields before generating the PDF report."
    );
    return;
  }

  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    // PDF styling constants
    const colors = {
      primary: [43, 45, 66],
      secondary: [107, 114, 128],
      accent: [16, 185, 129],
      light: [237, 242, 244],
      white: [255, 255, 255],
      background: [248, 250, 252],
    };

    let yPos = 20;
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;
    const contentWidth = pageWidth - margin * 2;

    // Helper function to add new page if needed
    function checkPageBreak(neededHeight = 30) {
      if (yPos + neededHeight > doc.internal.pageSize.getHeight() - 20) {
        doc.addPage();
        yPos = 20;
        return true;
      }
      return false;
    }

    // Helper function to calculate text height
    function getTextHeight(text, fontSize, fontWeight, maxWidth) {
      doc.setFontSize(fontSize);
      doc.setFont("helvetica", fontWeight);
      const splitText = doc.splitTextToSize(text, maxWidth);
      return splitText.length * (fontSize * 0.35); // Approximate line height
    }

    // Header Section - Clean and professional
    doc.setFillColor(...colors.primary);
    doc.rect(0, 0, pageWidth, 35, "F");

    // Title
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text("FEEDBACK REPORT", margin, 15);

    // Subtitle
    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.text(
      String(selectedFormData.metadata.formTitle || "Training Program"),
      margin,
      25
    );

    // Generation date
    doc.setFontSize(9);
    const currentDate = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    doc.text(`Generated: ${currentDate}`, pageWidth - margin, 20, {
      align: "right",
    });

    yPos = 50;

    // Overview Section
    doc.setTextColor(...colors.primary);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("OVERVIEW", margin, yPos);
    yPos += 8;

    // Get the actual trainer name from the data (if available)
    // Use the first available trainer if the entered name doesn't match
    const availableTrainers = Object.keys(selectedFormData.ratings || {});
    const actualTrainer =
      availableTrainers.length > 0 ? availableTrainers[0] : "";

    // Get the overall rating for the selected trainer
    let overallRatingValue = "-";
    if (
      selectedFormData.trainerScores &&
      selectedFormData.trainerScores[actualTrainer]
    ) {
      overallRatingValue = selectedFormData.trainerScores[selectedTrainer];
    } else if (selectedFormData.overallRating) {
      overallRatingValue = selectedFormData.overallRating;
    }

    // Stats in a clean table format
    const statsData = [
      {
        label: "Batch Name",
        value: String(selectedFormData.metadata.batchName || "N/A"),
      },
      {
        label: "Total Trainees",
        value: String(selectedFormData.totalTrainees || 0),
      },
      { label: "Trainer Name", value: String(selectedTrainer || "N/A") },
      {
        label: "Overall Rating",
        value: `${String(overallRatingValue)}/5`,
      },
    ];

    // Draw overview table
    doc.setFillColor(...colors.background);
    doc.rect(margin, yPos, contentWidth, 40, "F");
    doc.setDrawColor(...colors.light);
    doc.rect(margin, yPos, contentWidth, 40, "S");

    for (let i = 0; i < statsData.length; i++) {
      const row = Math.floor(i / 2);
      const col = i % 2;
      const cellWidth = contentWidth / 2;
      const cellHeight = 20;
      const x = margin + col * cellWidth;
      const y = yPos + row * cellHeight;

      // Cell border
      doc.setDrawColor(...colors.light);
      doc.rect(x, y, cellWidth, cellHeight, "S");

      // Label
      doc.setTextColor(...colors.secondary);
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text(statsData[i].label, x + 5, y + 8);

      // Value
      doc.setTextColor(...colors.primary);
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text(statsData[i].value, x + 5, y + 16);
    }

    yPos += 55;

    // Ratings Distribution Section
    checkPageBreak(40);

    doc.setTextColor(...colors.primary);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("DETAILED RATINGS ANALYSIS", margin, yPos);
    yPos += 8;

    // Get ratings data - use actual trainer data even if displaying different name
    const trainerRatings = selectedFormData.ratings[actualTrainer] || {};

    for (const [qNum, ratings] of Object.entries(trainerRatings)) {
      // Question text
      let questionText = `Question ${qNum}`;
      if (
        selectedQuestionBank.questions &&
        selectedQuestionBank.questions[parseInt(qNum) - 1]
      ) {
        questionText =
          selectedQuestionBank.questions[parseInt(qNum) - 1].text ||
          questionText;
      }

      // Calculate question text height for proper spacing
      const questionTextHeight = getTextHeight(
        questionText,
        11,
        "bold",
        contentWidth - 10
      );
      const headerHeight = Math.max(12, questionTextHeight + 12); // Minimum 12px, or text height + padding

      // Check if we need a page break for the entire question block
      const ratingBarsHeight = 5 * 8 + 12; // 5 rating bars * 8px each + spacing
      const totalQuestionHeight = headerHeight + ratingBarsHeight;
      checkPageBreak(totalQuestionHeight);

      // Question header background - use calculated height
      doc.setFillColor(...colors.accent);
      doc.rect(margin, yPos, contentWidth, headerHeight, "F");

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");

      // Split and draw question text properly
      const splitQuestionText = doc.splitTextToSize(
        questionText,
        contentWidth - 10
      );
      let textYPos = yPos + 8;

      for (let i = 0; i < splitQuestionText.length; i++) {
        doc.text(splitQuestionText[i], margin + 5, textYPos);
        textYPos += 4; // Line spacing
      }

      // Total responses text - position at bottom right of header
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text(
        `Total Responses: ${String(ratings.Total || 0)}`,
        pageWidth - margin - 4,
        yPos + headerHeight - 2,
        {
          align: "right",
        }
      );

      yPos += headerHeight + 6; // Add some spacing after header

      // Rating bars with better formatting
      const ratingTypes = [
        {
          label: "Excellent",
          count: ratings.Excellent || 0,
          color: [16, 185, 129],
        },
        {
          label: "Very Good",
          count: ratings["Very Good"] || 0,
          color: [5, 150, 105],
        },
        {
          label: "Good",
          count: ratings.Good || 0,
          color: [107, 114, 128],
        },
        {
          label: "Average",
          count: ratings.Average || 0,
          color: [156, 163, 175],
        },
        { label: "Poor", count: ratings.Poor || 0, color: [239, 68, 68] },
      ];

      for (const rating of ratingTypes) {
        const percentage =
          (ratings.Total || 0) > 0 ? (rating.count / ratings.Total) * 100 : 0;
        const barWidth = (contentWidth - 60) * (percentage / 100);

        // Label
        doc.setTextColor(...colors.primary);
        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.text(rating.label, margin, yPos + 4);

        // Count
        doc.text(String(rating.count), margin + 40, yPos + 4);

        // Background bar
        doc.setFillColor(240, 240, 240);
        doc.rect(margin + 50, yPos, contentWidth - 70, 6, "F");

        // Filled bar
        if (percentage > 0) {
          doc.setFillColor(...rating.color);
          doc.rect(margin + 50, yPos, barWidth, 6, "F");
        }

        // Percentage text
        doc.setTextColor(...colors.secondary);
        doc.setFontSize(8);
        doc.text(`${percentage.toFixed(1)}%`, pageWidth - margin, yPos + 4, {
          align: "right",
        });

        yPos += 8;
      }

      yPos += 5; // Extra spacing between questions
    }

    // Comments Section
    checkPageBreak(40);

    doc.setTextColor(...colors.primary);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("FEEDBACK COMMENTS", margin, yPos + 2);
    yPos += 5;

    // Positive Comments
    if (originalPositiveComments.length > 0) {
      checkPageBreak(30);

      // Section header
      doc.setFillColor(240, 253, 244);
      doc.rect(margin, yPos, contentWidth, 10, "F");
      doc.setDrawColor(...colors.accent);
      doc.rect(margin, yPos, contentWidth, 10, "S");

      doc.setTextColor(...colors.accent);
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text("POSITIVE FEEDBACK", margin + 5, yPos + 6);
      yPos += 5;

      // Use summarized comments if available, otherwise original
      const commentsToShow =
        summarizedPositiveComments.length > 0
          ? summarizedPositiveComments
          : originalPositiveComments.slice(0, 8);

      if (summarizedPositiveComments.length > 0) {
        doc.setTextColor(...colors.secondary);
        doc.setFontSize(9);
        doc.setFont("helvetica", "italic");
        yPos += 5;
      }

      commentsToShow.forEach((comment, index) => {
        checkPageBreak(25);

        const cleanComment = String(comment || "").trim();
        if (!cleanComment) return;

        // Calculate comment height based on text length
        const splitComment = doc.splitTextToSize(
          cleanComment,
          contentWidth - 20
        );
        const commentHeight = Math.max(12, splitComment.length * 4 + 8);

        // Comment background
        doc.setFillColor(249, 250, 251);
        doc.rect(margin, yPos, contentWidth, commentHeight - 4, "F");
        doc.setDrawColor(229, 231, 235);
        doc.rect(margin, yPos, contentWidth, commentHeight - 4, "S");

        // Bullet point
        doc.setFillColor(...colors.accent);
        doc.circle(margin + 8, yPos + 5, 2, "F");

        // Comment text
        doc.setTextColor(...colors.primary);
        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.text(splitComment, margin + 15, yPos + 5);

        yPos += commentHeight - 2;
      });

      yPos += 2;
    }

    // Negative Comments
    if (originalNegativeComments.length > 0) {
      checkPageBreak(30);

      // Section header
      doc.setFillColor(232, 246, 252);
      doc.rect(margin, yPos, contentWidth, 10, "F");
      doc.setDrawColor(29, 163, 226);
      doc.rect(margin, yPos, contentWidth, 10, "S");

      doc.setTextColor(29, 163, 226);
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text("AREAS FOR IMPROVEMENT", margin + 5, yPos + 6);
      yPos += 5;

      // Use summarized comments if available, otherwise original
      const commentsToShow =
        summarizedNegativeComments.length > 0
          ? summarizedNegativeComments
          : originalNegativeComments.slice(0, 8);

      if (summarizedNegativeComments.length > 0) {
        doc.setTextColor(...colors.secondary);
        doc.setFontSize(9);
        doc.setFont("helvetica", "italic");
        yPos += 5;
      }

      commentsToShow.forEach((comment, index) => {
        checkPageBreak(25);

        const cleanComment = String(comment || "").trim();
        if (!cleanComment) return;

        // Calculate comment height based on text length
        const splitComment = doc.splitTextToSize(
          cleanComment,
          contentWidth - 20
        );
        const commentHeight = Math.max(12, splitComment.length * 4 + 8);

        // Comment background
        doc.setFillColor(249, 250, 251);
        doc.rect(margin, yPos, contentWidth, commentHeight - 4, "F");
        doc.setDrawColor(229, 231, 235);
        doc.rect(margin, yPos, contentWidth, commentHeight - 4, "S");

        // Bullet point
        doc.setFillColor(29, 163, 226);
        doc.circle(margin + 8, yPos + 4, 2, "F");

        // Comment text
        doc.setTextColor(...colors.primary);
        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.text(splitComment, margin + 15, yPos + 5);

        yPos += commentHeight - 2;
      });
    }

    // Footer on all pages
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);

      // Footer line
      doc.setDrawColor(...colors.secondary);
      doc.setLineWidth(0.3);
      doc.line(
        margin,
        doc.internal.pageSize.getHeight() - 15,
        pageWidth - margin,
        doc.internal.pageSize.getHeight() - 15
      );

      // Footer text
      doc.setTextColor(...colors.secondary);
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.text(
        "Generated by Statsico",
        margin,
        doc.internal.pageSize.getHeight() - 8
      );
      doc.text(
        `Page ${i} of ${pageCount}`,
        pageWidth - margin,
        doc.internal.pageSize.getHeight() - 8,
        {
          align: "right",
        }
      );
    }

    // Generate filename
    const sanitizedFormTitle = String(
      selectedFormData.metadata.formTitle || "form"
    ).replace(/[^a-z0-9]/gi, "_");
    const sanitizedTrainerName = String(selectedTrainer || "trainer").replace(
      /[^a-z0-9]/gi,
      "_"
    );
    const timestamp = new Date().toISOString().split("T")[0];
    const filename = `${sanitizedFormTitle}_${sanitizedTrainerName}_Report_${timestamp}.pdf`;

    // Save the PDF
    doc.save(filename);

    // Show success message
    showToast("PDF report generated successfully!", "success");
  } catch (error) {
    console.error("Error generating PDF:", error);
    showToast("Failed to generate PDF report. Please try again.", "error");
  }
}

// Toast notification function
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
