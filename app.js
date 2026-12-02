
/**
 * AI 의약품 정보 쉬운 설명 서비스
 * 메인 애플리케이션 컨트롤러
 */

const AppState = {
  currentTab: "home",
  selectedMedicine: null,
  analysisResult: null,
  ocrRawText: "",
  isSpeaking: false,
  speechUtterance: null
};

// ============================================================
// 1. 초기화
// ============================================================

document.addEventListener("DOMContentLoaded", () => {
  if (typeof lucide !== "undefined") {
    lucide.createIcons();
  }

  const initialHash = window.location.hash.replace("#", "") || "home";
  navigateTo(initialHash);

  renderQuickMedicines();
  updateApiStatusBadge();
  setupMedicalTermClickDelegation();
  setupDragAndDrop();

  // 기본 의약품을 자동 선택하지 않음.
  // OCR에서 인식한 처방전의 약품 정보와 혼동되는 것을 방지.
});

// ============================================================
// 2. 내비게이션
// ============================================================

function navigateTo(tabId) {
  const validTabs = [
    "home", "search", "ocr", "result", "compare", "sources"
  ];

  const targetTab = validTabs.includes(tabId) ? tabId : "home";
  AppState.currentTab = targetTab;

  document.querySelectorAll(".view-panel").forEach(panel => {
    panel.classList.add("hidden");
  });

  const activePanel = document.getElementById(`view-${targetTab}`);

  if (activePanel) {
    activePanel.classList.remove("hidden");
  }

  document.querySelectorAll(".nav-tab").forEach(tab => {
    tab.classList.toggle("active", tab.dataset.target === targetTab);
  });

  window.location.hash = targetTab;
  window.scrollTo({ top: 0, behavior: "smooth" });

  if (typeof lucide !== "undefined") {
    lucide.createIcons();
  }
}

// ============================================================
// 3. 접근성 기능
// ============================================================

function changeFontSize(size) {
  const root = document.documentElement;

  const btnSm = document.getElementById("btn-font-sm");
  const btnMd = document.getElementById("btn-font-md");
  const btnLg = document.getElementById("btn-font-lg");

  root.classList.remove("font-large", "font-xlarge");

  [btnSm, btnMd, btnLg].forEach(button => {
    if (button) {
      button.className =
        "px-2 py-1 rounded hover:bg-white transition text-xs";
    }
  });

  if (size === "small") {
    btnSm.className =
      "px-2 py-1 rounded bg-white shadow-sm font-bold text-sky-700 text-xs";
  } else if (size === "large") {
    root.classList.add("font-xlarge");
    btnLg.className =
      "px-2 py-1 rounded bg-white shadow-sm font-bold text-sky-700 text-xs";
  } else {
    btnMd.className =
      "px-2 py-1 rounded bg-white shadow-sm font-bold text-sky-700 text-xs";
  }
}

function toggleHighContrast() {
  const root = document.documentElement;
  root.classList.toggle("high-contrast");

  const button = document.getElementById("btn-high-contrast");

  if (root.classList.contains("high-contrast")) {
    button.classList.add("bg-amber-400", "text-black", "font-black");
  } else {
    button.classList.remove("bg-amber-400", "text-black", "font-black");
  }
}

function toggleTTS() {
  if (!("speechSynthesis" in window)) {
    alert("현재 브라우저는 음성 합성 기능을 지원하지 않습니다.");
    return;
  }

  const synth = window.speechSynthesis;
  const button = document.getElementById("btn-tts");
  const label = document.getElementById("tts-label");

  if (AppState.isSpeaking) {
    synth.cancel();
    AppState.isSpeaking = false;
    label.innerText = "소리내어 읽기";
    button.classList.remove("speaking-active");
    return;
  }

  let textToSpeak = "";

  if (AppState.analysisResult) {
    const title = AppState.selectedMedicine
      ? AppState.selectedMedicine.itemName
      : "의약품 쉬운 설명";

    const result = AppState.analysisResult;

    textToSpeak =
      `${title}에 대한 설명입니다. ${result.summary}. ` +
      `주요 효과로는 ${(result.keyEffects || []).join(", ")}. ` +
      `주의사항입니다. ${(result.warnings || []).join(". ")}`;
  } else {
    textToSpeak = "분석된 의약품 정보가 없습니다.";
  }

  const utterance = new SpeechSynthesisUtterance(textToSpeak);

  utterance.lang = "ko-KR";
  utterance.rate = 0.9;
  utterance.pitch = 1.0;

  utterance.onstart = () => {
    AppState.isSpeaking = true;
    label.innerText = "낭독 일시중지";
    button.classList.add("speaking-active");
  };

  utterance.onend = utterance.onerror = () => {
    AppState.isSpeaking = false;
    label.innerText = "소리내어 읽기";
    button.classList.remove("speaking-active");
  };

  AppState.speechUtterance = utterance;
  synth.speak(utterance);
}

// ============================================================
// 4. 의약품 목록
// ============================================================

function renderQuickMedicines() {
  const container = document.getElementById("quick-medicines-grid");

  if (!container || typeof MEDICINE_DATABASE === "undefined") {
    return;
  }

  container.innerHTML = MEDICINE_DATABASE.map(med => {
    const shortName = med.itemName.split("(")[0];

    const subName = med.itemName.includes("(")
      ? med.itemName.substring(med.itemName.indexOf("("))
      : "";

    return `
      <div onclick="handleQuickSelect('${med.id}')"
        class="card-soft p-3.5 cursor-pointer hover:border-sky-400 group transition flex flex-col justify-between">
        <div>
          <div class="flex items-center justify-between mb-1">
            <span class="text-[11px] font-bold px-1.5 py-0.5 rounded bg-sky-50 text-sky-700">
              ${med.category.split("·")[0]}
            </span>
            <span class="text-[10px] text-slate-400">${med.entpName}</span>
          </div>
          <h4 class="font-bold text-sm text-slate-800">${shortName}</h4>
          <p class="text-[11px] text-slate-500">${subName}</p>
        </div>
        <div class="mt-2.5 pt-2 border-t border-slate-100 text-xs text-sky-600 font-semibold">
          쉬운 설명 보기
        </div>
      </div>
    `;
  }).join("");

  if (typeof lucide !== "undefined") {
    lucide.createIcons();
  }
}

function handleQuickSelect(medId) {
  const med = getMedicineById(medId);

  if (med) {
    selectMedicine(med, true);
  }
}

// ============================================================
// 5. 의약품 검색
// ============================================================

function switchSearchTab(type) {
  const tabName = document.getElementById("btn-tab-search-name");
  const tabText = document.getElementById("btn-tab-search-text");

  const secName = document.getElementById("section-search-name");
  const secText = document.getElementById("section-search-text");

  if (type === "name") {
    tabName.className =
      "flex-1 py-3 text-center font-bold border-b-2 border-sky-600 text-sky-700";

    tabText.className =
      "flex-1 py-3 text-center font-medium text-slate-500 hover:text-slate-800";

    secName.classList.remove("hidden");
    secText.classList.add("hidden");
  } else {
    tabText.className =
      "flex-1 py-3 text-center font-bold border-b-2 border-teal-600 text-teal-700";

    tabName.className =
      "flex-1 py-3 text-center font-medium text-slate-500 hover:text-slate-800";

    secText.classList.remove("hidden");
    secName.classList.add("hidden");
  }
}

function handleNameSearchInput(value) {
  const list = document.getElementById("autocomplete-list");

  if (!value || !value.trim()) {
    list.classList.add("hidden");
    list.innerHTML = "";
    return;
  }

  const results = searchMedicineDatabase(value);

  if (!results.length) {
    list.classList.remove("hidden");
    list.innerHTML = `
      <div class="p-3 text-xs text-slate-500 text-center">
        일치하는 의약품이 없습니다.
      </div>
    `;
    return;
  }

  list.classList.remove("hidden");

  list.innerHTML = results.slice(0, 5).map(item => `
    <div onclick="selectMedicineFromSearch('${item.id}')"
      class="p-3 hover:bg-sky-50 cursor-pointer transition">
      <div class="font-bold text-sm text-slate-800">${item.itemName}</div>
      <div class="text-xs text-slate-500">
        ${item.entpName} | ${item.category}
      </div>
    </div>
  `).join("");
}

function selectMedicineFromSearch(medId) {
  const med = getMedicineById(medId);

  if (med) {
    document.getElementById("autocomplete-list").classList.add("hidden");
    selectMedicine(med, true);
  }
}

function selectQuickSearch(term) {
  const input = document.getElementById("input-medicine-name");

  input.value = term;
  handleNameSearchInput(term);
  executeSearch();
}

function executeSearch() {
  const input = document.getElementById("input-medicine-name");
  const query = (input.value || "").trim();

  if (!query) {
    alert("검색할 의약품 이름을 입력해 주세요.");
    return;
  }

  const results = searchMedicineDatabase(query);

  if (results.length > 0) {
    document.getElementById("autocomplete-list").classList.add("hidden");
    selectMedicine(results[0], true);
  } else {
    if (confirm(`'${query}'에 대한 정보가 없습니다. AI 분석을 수행할까요?`)) {
      analyzeCustomQuery(query);
    }
  }
}

function fillSampleSentence() {
  const sample =
    "류마티양 관절염, 골관절염, 강직성 척추염 등의 소염 및 진통에 경구 투여한다. " +
    "소화성궤양 환자는 금기이며, 간장애 및 신장애 환자는 신중히 투여할 것.";

  document.getElementById("input-custom-text").value = sample;
}

async function executeCustomTextAnalysis() {
  const text =
    (document.getElementById("input-custom-text").value || "").trim();

  if (!text) {
    alert("분석할 설명서 문장을 입력해 주세요.");
    return;
  }

  await analyzeCustomQuery(text);
}

// ============================================================
// 6. AI 분석
// ============================================================

async function analyzeCustomQuery(text) {
  navigateTo("result");
  showLoadingResult("입력하신 문장을 분석 중입니다...");

  try {
    const result = await window.AIService.analyzeAndSimplify({
      medicineName: text.substring(0, 40),
      queryText: text,
      medicineObj: null
    });

    AppState.selectedMedicine = null;
    AppState.analysisResult = result;

    renderResult(result, null);
    renderCompareView(result, null, text);

  } catch (error) {
    console.error("AI 분석 오류:", error);
    alert("분석 중 오류가 발생했습니다: " + error.message);
  }
}

async function selectMedicine(med, shouldNavigate = true) {
  AppState.selectedMedicine = med;

  if (shouldNavigate) {
    navigateTo("result");
    showLoadingResult(
      `'${med.itemName}'의 정보를 분석하고 있습니다...`
    );
  }

  try {
    const result = await window.AIService.analyzeAndSimplify({
      medicineName: med.itemName,
      queryText:
        `${med.officialDoc.efficacy} ${med.officialDoc.dosage}`,
      medicineObj: med
    });

    AppState.analysisResult = result;

    renderResult(result, med);
    renderCompareView(result, med);

  } catch (error) {
    console.error("의약품 분석 실패:", error);
    alert("의약품 분석 중 오류가 발생했습니다: " + error.message);
  }
}

function showLoadingResult(message) {
  document.getElementById("result-medicine-title").innerText =
    "AI 분석 진행 중...";

  document.getElementById("result-summary").innerHTML = `
    <div class="flex items-center gap-3 text-sky-700 py-4 text-base">
      <div class="animate-spin rounded-full h-6 w-6 border-b-2 border-sky-600"></div>
      <span>${message}</span>
    </div>
  `;

  document.getElementById("result-key-effects").innerHTML =
    "<li class='text-slate-400'>자료를 불러오는 중...</li>";

  document.getElementById("result-warnings").innerHTML =
    "<div class='text-slate-400'>주의사항 추출 중...</div>";

  document.getElementById("result-terms-grid").innerHTML = "";
}

// ============================================================
// 7. 분석 결과 표시
// ============================================================

function renderResult(result, med) {
  const badge = document.getElementById("result-model-badge");

  badge.innerText = result.modelLabel || "AI 쉬운 설명";

  if (result.isLiveModel) {
    badge.className =
      "px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300";
  } else {
    badge.className =
      "px-2.5 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-800 border border-sky-200";
  }

  document.getElementById("result-medicine-title").innerText =
    med ? med.itemName : "의약품 쉬운 설명";

  document.getElementById("result-item-category").innerText =
    med
      ? `${med.entpName} | ${med.category} (${med.type})`
      : "처방전 OCR 텍스트 분석";

  document.getElementById("result-summary").innerText =
    result.summary || "";

  const effectsContainer =
    document.getElementById("result-key-effects");

  effectsContainer.innerHTML = (result.keyEffects || []).map(effect => `
    <li class="flex items-start gap-2.5">
      <i data-lucide="check"
        class="w-4 h-4 text-teal-600 shrink-0 mt-1"></i>
      <span>${effect}</span>
    </li>
  `).join("");

  document.getElementById("result-dosage-text").innerText =
    result.safeDosage || "복용 방법 정보가 제공되지 않았습니다.";

  const warningsContainer =
    document.getElementById("result-warnings");

  warningsContainer.innerHTML = (result.warnings || []).map(warning => `
    <div class="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-amber-950 font-medium text-xs sm:text-sm flex items-start gap-2">
      <i data-lucide="alert-circle"
        class="w-4 h-4 text-amber-600 shrink-0 mt-0.5"></i>
      <span>${warning}</span>
    </div>
  `).join("");

  const termsContainer =
    document.getElementById("result-terms-grid");

  if (result.termsExplained && result.termsExplained.length > 0) {
    termsContainer.innerHTML = result.termsExplained.map(term => `
      <button onclick="showTermDetail('${term.term}', '${term.meaning}', '${term.detail || ""}')"
        class="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-xs font-semibold flex items-center gap-1.5 transition">
        <i data-lucide="info" class="w-3.5 h-3.5 text-indigo-600"></i>
        <span><strong>${term.term}</strong>: ${term.meaning}</span>
      </button>
    `).join("");
  } else {
    termsContainer.innerHTML =
      "<p class='text-xs text-slate-500'>발견된 특수 전문 용어가 없습니다.</p>";
  }

  if (typeof lucide !== "undefined") {
    lucide.createIcons();
  }
}

// ============================================================
// 8. 원문과 쉬운 설명 비교
// ============================================================

function renderCompareView(result, med, rawUserText = "") {
  const effOfficial =
    document.getElementById("compare-official-efficacy");

  const dosOfficial =
    document.getElementById("compare-official-dosage");

  const preOfficial =
    document.getElementById("compare-official-precautions");

  const effEasy =
    document.getElementById("compare-easy-efficacy");

  const dosEasy =
    document.getElementById("compare-easy-dosage");

  const preEasy =
    document.getElementById("compare-easy-precautions");

  if (med) {
    effOfficial.innerHTML =
      highlightMedicalTerms(med.officialDoc.efficacy);

    dosOfficial.innerHTML =
      highlightMedicalTerms(med.officialDoc.dosage);

    preOfficial.innerHTML =
      highlightMedicalTerms(med.officialDoc.precautions);

  } else {
    effOfficial.innerHTML =
      highlightMedicalTerms(rawUserText || "입력된 원문");

    dosOfficial.innerText = "원문 미제공";
    preOfficial.innerText = "원문 미제공";
  }

  effEasy.innerHTML = `
    <p class="font-bold text-sky-900 mb-2">${result.summary || ""}</p>
    <ul class="space-y-1 list-disc list-inside text-xs sm:text-sm text-slate-700">
      ${(result.keyEffects || []).map(effect => `<li>${effect}</li>`).join("")}
    </ul>
  `;

  dosEasy.innerHTML =
    `<p class="text-xs sm:text-sm text-slate-800">${result.safeDosage || ""}</p>`;

  preEasy.innerHTML = `
    <div class="space-y-1.5 text-xs sm:text-sm">
      ${(result.warnings || []).map(warning =>
        `<div class="font-medium text-amber-900">${warning}</div>`
      ).join("")}
    </div>
  `;
}

// ============================================================
// 9. OCR 이미지 업로드
// ============================================================

function setupDragAndDrop() {
  const dropzone = document.getElementById("ocr-dropzone");

  if (!dropzone) return;

  ["dragenter", "dragover"].forEach(eventName => {
    dropzone.addEventListener(eventName, event => {
      event.preventDefault();
      dropzone.classList.add("dragover");
    });
  });

  ["dragleave", "drop"].forEach(eventName => {
    dropzone.addEventListener(eventName, event => {
      event.preventDefault();
      dropzone.classList.remove("dragover");
    });
  });

  dropzone.addEventListener("drop", event => {
    const files = event.dataTransfer.files;

    if (files.length > 0) {
      processImageFile(files[0]);
    }
  });
}

function handleFileSelect(event) {
  const file = event.target.files[0];

  if (file) {
    processImageFile(file);
  }
}

function processImageFile(file) {
  if (!file.type.startsWith("image/")) {
    alert("이미지 파일만 업로드할 수 있습니다.");
    return;
  }

  const reader = new FileReader();

  reader.onload = event => {
    // 새 이미지 업로드 시 이전 결과와 약품 선택 초기화
    AppState.selectedMedicine = null;
    AppState.analysisResult = null;
    AppState.ocrRawText = "";

    runOCR(event.target.result);
  };

  reader.onerror = () => {
    alert("이미지 파일을 읽지 못했습니다.");
  };

  reader.readAsDataURL(file);
}

// ============================================================
// 10. OCR 실행
// ============================================================

async function runOCR(imageSource) {
  const previewBox =
    document.getElementById("ocr-preview-container");

  const previewImg =
    document.getElementById("ocr-preview-img");

  const progressBox =
    document.getElementById("ocr-progress-box");

  const progressBar =
    document.getElementById("ocr-progress-bar");

  const statusText =
    document.getElementById("ocr-status-text");

  const percentText =
    document.getElementById("ocr-percent");

  const resultBox =
    document.getElementById("ocr-result-box");

  const textOutput =
    document.getElementById("ocr-extracted-text");

  const matchedBox =
    document.getElementById("ocr-matched-medicines");

  previewBox.classList.remove("hidden");
  previewImg.src = imageSource;

  progressBox.classList.remove("hidden");
  resultBox.classList.add("hidden");

  progressBar.style.width = "5%";
  statusText.innerText = "OCR 엔진을 초기화하는 중...";
  percentText.innerText = "5%";

  try {
    // 전역 OCR 객체 확인
    const engine = window.OCREngine;

    if (!engine || typeof engine.recognize !== "function") {
      throw new Error(
        "OCR 엔진을 찾을 수 없습니다. ocr.js 연결을 확인해 주세요."
      );
    }

    const ocrResult = await engine.recognize(
      imageSource,
      message => {
        if (message.status === "recognizing text") {
          const percent =
            Math.round((message.progress || 0) * 100);

          progressBar.style.width = `${percent}%`;
          percentText.innerText = `${percent}%`;

          statusText.innerText =
            `문서 내 글자를 읽는 중... (${percent}%)`;
        } else {
          statusText.innerText =
            message.status || "인식 진행 중...";
        }
      }
    );

    const recognizedText =
      (ocrResult.rawText || "").trim();

    if (!recognizedText) {
      throw new Error(
        "이미지에서 글자를 인식하지 못했습니다. 더 선명한 사진을 사용해 주세요."
      );
    }

    // OCR 원문 저장
    AppState.ocrRawText = recognizedText;

    // 기존 선택 의약품을 유지하지 않음
    AppState.selectedMedicine = null;

    textOutput.value = recognizedText;

    progressBar.style.width = "100%";
    percentText.innerText = "100%";
    statusText.innerText = "글자 인식이 완료되었습니다.";

    resultBox.classList.remove("hidden");

    // OCR에서 찾아낸 의약품 후보 표시
    const matchedMedicines =
      ocrResult.parsedMedicines || [];

    if (matchedMedicines.length > 0) {
      matchedBox.innerHTML = `
        <div class="font-bold text-emerald-700">
          의약품 데이터베이스에서 후보를 찾았습니다.
        </div>
        <div class="mt-2 space-y-1">
          ${matchedMedicines.map(medicine => `
            <p class="text-sm text-emerald-800">
              ${medicine.itemName}
            </p>
          `).join("")}
        </div>
        <p class="text-xs text-slate-500 mt-2">
          후보 목록은 자동 매칭 결과이며, 처방 내용과 일치하는지 확인해야 합니다.
        </p>
      `;
    } else {
      matchedBox.innerHTML = `
        <p class="text-sm text-slate-600">
          데이터베이스에서 일치하는 의약품을 찾지 못했습니다.
          인식된 원문을 확인한 뒤 AI 분석을 진행할 수 있습니다.
        </p>
      `;
    }

    if (typeof lucide !== "undefined") {
      lucide.createIcons();
    }

  } catch (error) {
    console.error("OCR 오류:", error);

    statusText.innerText =
      "OCR 인식 중 오류 발생: " + error.message;

    progressBar.style.width = "5%";

    alert(
      "이미지에서 글자를 읽는 중 오류가 발생했습니다: " +
      error.message
    );
  }
}

// ============================================================
// 11. OCR 결과 분석
// ============================================================

function analyzeFromOcr() {
  const text =
    document.getElementById("ocr-extracted-text").value ||
    AppState.ocrRawText;

  if (!text.trim()) {
    alert("인식된 텍스트가 없습니다.");
    return;
  }

  // 중요: 기존에 선택된 타이레놀 등의 의약품을 분석하지 않음
  AppState.selectedMedicine = null;

  // OCR로 읽은 처방전 원문 전체를 AI에 전달
  analyzeCustomQuery(text);
}

function resetOcr() {
  document
    .getElementById("ocr-preview-container")
    .classList.add("hidden");

  document.getElementById("file-input").value = "";

  AppState.ocrRawText = "";
  AppState.selectedMedicine = null;
  AppState.analysisResult = null;
}

// ============================================================
// 12. 가상 OCR 샘플 이미지
// ============================================================

function loadSampleImage(type) {
  const canvas = document.createElement("canvas");

  canvas.width = 600;
  canvas.height = 340;

  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, 580, 320);

  ctx.fillStyle = "#0284c7";
  ctx.fillRect(10, 10, 580, 45);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText("처 방 전 (환자 보관용)", 210, 38);

  ctx.fillStyle = "#1e293b";
  ctx.font = "14px sans-serif";
  ctx.fillText("발행일자: 2026년 11월 16일", 30, 80);

  ctx.strokeStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.moveTo(30, 95);
  ctx.lineTo(570, 95);
  ctx.stroke();

  ctx.font = "bold 16px sans-serif";
  ctx.fillStyle = "#0f172a";
  ctx.fillText("[처방 의약품 명칭]", 30, 130);

  ctx.font = "bold 18px sans-serif";

  if (type === "tylenol") {
    ctx.fillText("1. 타이레놀정 500mg", 30, 165);
  } else if (type === "ezn6") {
    ctx.fillText("1. 이지엔6애니연질캡슐", 30, 165);
  } else {
    ctx.fillText("1. 탁센연질캡슐", 30, 165);
  }

  ctx.font = "14px sans-serif";
  ctx.fillStyle = "#334155";
  ctx.fillText("용법: 처방된 용법에 따라 복용", 30, 205);
  ctx.fillText("주의사항: 의약품 설명서를 확인하세요.", 30, 235);

  runOCR(canvas.toDataURL("image/png"));
}

// ============================================================
// 13. 전문 용어 모달
// ============================================================

function setupMedicalTermClickDelegation() {
  document.addEventListener("click", event => {
    const termSpan = event.target.closest(".medical-term");

    if (termSpan) {
      showTermDetail(
        termSpan.dataset.term,
        termSpan.dataset.simple,
        termSpan.dataset.desc,
        termSpan.dataset.category || "의약 전문용어"
      );
    }
  });
}

function showTermDetail(
  term,
  simple,
  desc,
  category = "의약 전문용어"
) {
  document.getElementById("modal-term-name").innerText = term;

  document.getElementById("modal-term-simple").innerText =
    `쉬운 의미: ${simple}`;

  document.getElementById("modal-term-desc").innerText =
    desc ||
    MEDICAL_TERMS_DICTIONARY[term]?.detail ||
    "의약 전문용어 설명입니다.";

  document.getElementById("modal-term-category").innerText =
    category;

  document.getElementById("term-modal").classList.remove("hidden");
}

function closeTermModal(event) {
  if (
    event &&
    event.target !== event.currentTarget &&
    !event.target.closest("button")
  ) {
    return;
  }

  document.getElementById("term-modal").classList.add("hidden");
}

// ============================================================
// 14. Gemini API 키 설정
// ============================================================

function openApiModal() {
  const modal = document.getElementById("api-modal");
  const input = document.getElementById("input-api-key");

  input.value = window.AIService.getApiKey();

  modal.classList.remove("hidden");
}

function closeApiModal(event) {
  if (
    event &&
    event.target !== event.currentTarget &&
    !event.target.closest("button")
  ) {
    return;
  }

  document.getElementById("api-modal").classList.add("hidden");
}

function saveApiKey() {
  const input = document.getElementById("input-api-key");
  const key = input.value.trim();

  window.AIService.setApiKey(key);

  updateApiStatusBadge();
  closeApiModal();

  alert(
    key
      ? "Gemini API 키가 저장되었습니다."
      : "API 키가 삭제되었습니다. 무료 로컬 RAG 모드로 전환됩니다."
  );
}

function clearApiKey() {
  window.AIService.setApiKey("");

  document.getElementById("input-api-key").value = "";

  updateApiStatusBadge();
  closeApiModal();

  alert("API 키가 삭제되었습니다.");
}

function updateApiStatusBadge() {
  const badge = document.getElementById("api-status-badge");

  if (!badge || !window.AIService) return;

  if (window.AIService.hasApiKey()) {
    badge.innerText = "Gemini AI 연동됨";

    badge.parentElement.className =
      "px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-700 text-xs font-semibold flex items-center gap-1.5 transition";
  } else {
    badge.innerText = "무료 로컬 RAG 모드";

    badge.parentElement.className =
      "px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-700 text-xs font-semibold flex items-center gap-1.5 transition";
  }
}
