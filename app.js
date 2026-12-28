/* =========================================================
   線上食譜筆記 - 原生 JavaScript
   串接 Google Apps Script Web App API（Google 試算表）
   試算表欄位：id, title, category, servings, time, ingredients, steps, notes, author, createdAt
   ========================================================= */

"use strict";

const API_URL =
  "https://script.google.com/macros/s/AKfycbwZFJZjqqEUkQXIyzpEIYni_G7FhokjOOeDkupn8GKwminpVi_ytGPuvLa2IZF2kuytqA/exec";

/* =========================================================
   資料轉換與存取層（Google Apps Script API）
   ========================================================= */

/**
 * 將試算表回傳的一列資料正規化，避免空值、數字型別或標題前後空白造成錯誤
 */
function normalizeRecipe(raw) {
  const source = {};
  if (raw && typeof raw === "object") {
    Object.keys(raw).forEach((key) => {
      source[key.trim()] = raw[key];
    });
  }

  return {
    id: source.id != null ? String(source.id).trim() : "",
    title: source.title != null ? String(source.title).trim() : "",
    category: source.category != null ? String(source.category).trim() : "",
    servings: source.servings != null ? String(source.servings).trim() : "",
    time: source.time != null ? String(source.time).trim() : "",
    ingredients: source.ingredients != null ? String(source.ingredients) : "",
    steps: source.steps != null ? String(source.steps) : "",
    notes: source.notes != null ? String(source.notes) : "",
    author: source.author != null ? String(source.author).trim() : "",
    createdAt: source.createdAt != null ? String(source.createdAt).trim() : ""
  };
}

/**
 * 讀取試算表食譜列表
 * @returns {Promise<Array<Object>>}
 */
async function fetchRecipes() {
  const response = await fetch(API_URL, {
    method: "GET",
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`讀取食譜失敗（HTTP ${response.status}），請稍後再試。`);
  }

  const text = await response.text();
  let result;
  try {
    result = JSON.parse(text);
  } catch (err) {
    throw new Error("API 回傳格式不是有效的 JSON，請確認 Apps Script 部署設定。");
  }

  if (result && (result.error || result.status === "error")) {
    throw new Error(result.error || result.message || "讀取試算表資料時發生錯誤。");
  }

  const list = Array.isArray(result)
    ? result
    : Array.isArray(result && result.data)
      ? result.data
      : Array.isArray(result && result.recipes)
        ? result.recipes
        : [];

  return list
    .map(normalizeRecipe)
    .filter((recipe) => recipe.title.length > 0);
}

/**
 * 解析 Apps Script POST 回應
 */
async function parsePostResponse(response, fallbackErrorMessage) {
  if (!response.ok) {
    throw new Error(`${fallbackErrorMessage}（HTTP ${response.status}），請稍後再試。`);
  }

  const text = await response.text();
  if (!text || !text.trim()) return null;

  const trimmed = text.trim();
  if (trimmed.startsWith("<")) {
    throw new Error("API 回傳非預期網頁內容，請確認 Apps Script 存取權限已設為「所有人」。");
  }

  try {
    const result = JSON.parse(trimmed);
    if (result && (result.error || result.status === "error" || result.ok === false || result.success === false)) {
      throw new Error(result.error || result.message || fallbackErrorMessage);
    }
    return result;
  } catch (err) {
    if (err instanceof SyntaxError) {
      return null;
    }
    throw err;
  }
}

/**
 * 新增一筆食譜至 Google 試算表
 * 為了避免 Google Apps Script 的 CORS 預檢錯誤（OPTIONS），
 * 不使用 application/json，改用 text/plain;charset=utf-8 送出 JSON 字串。
 * @param {Object} data - 表單欄位資料
 * @returns {Promise<Object>} 新增完成後的食譜物件
 */
async function submitRecipe(data) {
  const newRecipe = {
    id: `recipe-${Date.now()}`,
    title: String(data.title || "").trim(),
    category: String(data.category || "").trim(),
    servings: String(data.servings || "").trim(),
    time: String(data.time || "").trim(),
    ingredients: normalizeMultilineText(data.ingredients),
    steps: normalizeMultilineText(data.steps),
    notes: normalizeMultilineText(data.notes),
    author: String(data.author || "").trim(),
    createdAt: new Date().toISOString()
  };

  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(newRecipe)
  });

  const result = await parsePostResponse(response, "儲存食譜失敗");
  if (result && result.data && typeof result.data === "object" && !Array.isArray(result.data)) {
    return normalizeRecipe({ ...newRecipe, ...result.data });
  }
  if (result && result.recipe && typeof result.recipe === "object") {
    return normalizeRecipe({ ...newRecipe, ...result.recipe });
  }
  if (result && result.id != null && String(result.id).trim()) {
    return normalizeRecipe({ ...newRecipe, id: result.id });
  }

  return newRecipe;
}

/**
 * 更新既有食譜至 Google 試算表
 * 送出 { action: "update", id, ... }，需搭配支援 update action 的 Apps Script doPost。
 * @param {Object} originalRecipe - 原本的食譜物件（保留 id 與 createdAt）
 * @param {Object} data - 修改後的表單欄位資料
 * @returns {Promise<Object>} 更新完成後的食譜物件
 */
async function updateRecipe(originalRecipe, data) {
  const targetId = String(originalRecipe && originalRecipe.id ? originalRecipe.id : "").trim();
  if (!targetId) {
    throw new Error("這筆食譜缺少 id，無法更新。");
  }

  const updatedRecipe = {
    id: targetId,
    title: String(data.title || "").trim(),
    category: String(data.category || "").trim(),
    servings: String(data.servings || "").trim(),
    time: String(data.time || "").trim(),
    ingredients: normalizeMultilineText(data.ingredients),
    steps: normalizeMultilineText(data.steps),
    notes: normalizeMultilineText(data.notes),
    author: String(data.author || "").trim(),
    createdAt: originalRecipe.createdAt || new Date().toISOString()
  };

  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      action: "update",
      ...updatedRecipe
    })
  });

  const result = await parsePostResponse(response, "更新食譜失敗");

  // 防止舊版 doPost 忽略 action:"update" 而產生新 id 新增重複列
  if (result && result.id != null && String(result.id).trim() && String(result.id).trim() !== targetId) {
    throw new Error("後端尚未支援更新食譜功能，請先更新 Apps Script 的 doPost 並重新部署「新版本」。");
  }

  if (result && result.data && typeof result.data === "object" && !Array.isArray(result.data)) {
    return normalizeRecipe({ ...updatedRecipe, ...result.data, id: targetId });
  }
  if (result && result.recipe && typeof result.recipe === "object") {
    return normalizeRecipe({ ...updatedRecipe, ...result.recipe, id: targetId });
  }

  return updatedRecipe;
}

/* =========================================================
   文字處理小工具
   ========================================================= */

function normalizeMultilineText(value) {
  return String(value || "")
    .replace(/\r\n/g, "\n")
    .trim();
}

function splitLines(text) {
  return String(text || "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * 移除步驟開頭重複的手動編號（如 "1. "、"2、"、"3)"），避免與 CSS 自動編號重複
 * 注意：保留小數點如 "2.5分鐘"
 */
function stripLeadingStepNumber(line) {
  return line.replace(/^\d+([、)）]|\.(?!\d))\s*/, "");
}

function createMetaIcon(type) {
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("meta-icon");

  if (type === "servings") {
    const c1 = document.createElementNS(svgNS, "circle");
    c1.setAttribute("cx", "9");
    c1.setAttribute("cy", "8");
    c1.setAttribute("r", "3.2");
    const p1 = document.createElementNS(svgNS, "path");
    p1.setAttribute("d", "M3.5 19c.6-3.1 2.7-4.8 5.5-4.8s4.9 1.7 5.5 4.8");
    const p2 = document.createElementNS(svgNS, "path");
    p2.setAttribute("d", "M16 6.5a2.6 2.6 0 1 1 0 5.1");
    const p3 = document.createElementNS(svgNS, "path");
    p3.setAttribute("d", "M16.5 14.3c2 .4 3.5 2 4 4.7");
    svg.append(c1, p1, p2, p3);
  } else {
    const circle = document.createElementNS(svgNS, "circle");
    circle.setAttribute("cx", "12");
    circle.setAttribute("cy", "12");
    circle.setAttribute("r", "8.5");
    const hands = document.createElementNS(svgNS, "path");
    hands.setAttribute("d", "M12 7.5V12l3.2 2");
    svg.append(circle, hands);
  }

  return svg;
}

/* =========================================================
   狀態與 DOM 參考
   ========================================================= */

const state = {
  recipes: [],
  activeCategory: "全部",
  searchQuery: "",
  isLoading: false,
  isSubmitting: false,
  currentDetailRecipe: null,
  editingRecipe: null,
  pendingPayload: null,
  lastFocusedElement: null,
  confirmReturnFocus: null,
  toastTimer: null
};

const els = {
  searchInput: document.getElementById("searchInput"),
  clearSearchBtn: document.getElementById("clearSearchBtn"),
  categoryFilters: document.getElementById("categoryFilters"),
  resultCount: document.getElementById("resultCount"),
  loadingState: document.getElementById("loadingState"),
  loadingStateText: document.getElementById("loadingStateText"),
  errorState: document.getElementById("errorState"),
  errorStateText: document.getElementById("errorStateText"),
  retryBtn: document.getElementById("retryBtn"),
  recipeGrid: document.getElementById("recipeGrid"),
  emptyState: document.getElementById("emptyState"),
  resetFilterBtn: document.getElementById("resetFilterBtn"),
  openAddModalBtn: document.getElementById("openAddModalBtn"),

  // 詳細食譜 Modal
  detailModal: document.getElementById("detailModal"),
  detailCategory: document.getElementById("detailCategory"),
  detailTitle: document.getElementById("detailTitle"),
  detailServings: document.getElementById("detailServings"),
  detailCookTime: document.getElementById("detailCookTime"),
  detailAuthor: document.getElementById("detailAuthor"),
  detailIngredients: document.getElementById("detailIngredients"),
  detailSteps: document.getElementById("detailSteps"),
  detailNotes: document.getElementById("detailNotes"),
  editRecipeBtn: document.getElementById("editRecipeBtn"),

  // 新增／編輯食譜 Modal
  addModal: document.getElementById("addModal"),
  addModalEyebrow: document.getElementById("addModalEyebrow"),
  addModalTitle: document.getElementById("addModalTitle"),
  recipeForm: document.getElementById("recipeForm"),
  submitRecipeBtn: document.getElementById("submitRecipeBtn"),
  formSubmitError: document.getElementById("formSubmitError"),
  inputTitle: document.getElementById("inputTitle"),
  inputCategory: document.getElementById("inputCategory"),
  inputServings: document.getElementById("inputServings"),
  inputCookTime: document.getElementById("inputCookTime"),
  inputAuthor: document.getElementById("inputAuthor"),
  inputIngredients: document.getElementById("inputIngredients"),
  inputSteps: document.getElementById("inputSteps"),
  inputNotes: document.getElementById("inputNotes"),

  errorTitle: document.getElementById("errorTitle"),
  errorCategory: document.getElementById("errorCategory"),
  errorIngredients: document.getElementById("errorIngredients"),
  errorSteps: document.getElementById("errorSteps"),

  // 送出前確認 Modal
  confirmModal: document.getElementById("confirmModal"),
  confirmModalTitle: document.getElementById("confirmModalTitle"),
  confirmHint: document.getElementById("confirmHint"),
  confirmCategory: document.getElementById("confirmCategory"),
  confirmTitle: document.getElementById("confirmTitle"),
  confirmMeta: document.getElementById("confirmMeta"),
  confirmIngredientCount: document.getElementById("confirmIngredientCount"),
  confirmIngredients: document.getElementById("confirmIngredients"),
  confirmStepCount: document.getElementById("confirmStepCount"),
  confirmSteps: document.getElementById("confirmSteps"),
  confirmNotesBlock: document.getElementById("confirmNotesBlock"),
  confirmNotes: document.getElementById("confirmNotes"),
  cancelConfirmBtn: document.getElementById("cancelConfirmBtn"),
  confirmSubmitBtn: document.getElementById("confirmSubmitBtn"),

  toast: document.getElementById("toast")
};

/* =========================================================
   Loading 狀態控制
   ========================================================= */

function setLoadingState(loading) {
  state.isLoading = loading;
  els.loadingState.hidden = !loading;
  if (loading && els.loadingStateText) {
    els.loadingStateText.textContent = "正在載入食譜資料，請稍候...";
  }
  els.retryBtn.disabled = loading;
  els.retryBtn.textContent = loading ? "載入中..." : "重新載入";
  if (loading) {
    els.resultCount.textContent = "載入中...";
  }
}

function setSubmittingState(submitting) {
  state.isSubmitting = submitting;
  const isEditing = Boolean(state.editingRecipe);

  els.submitRecipeBtn.disabled = submitting;
  els.submitRecipeBtn.textContent = isEditing ? "儲存修改" : "儲存食譜";

  els.confirmSubmitBtn.disabled = submitting;
  els.confirmSubmitBtn.textContent = submitting
    ? (isEditing ? "更新中..." : "上傳中...")
    : (isEditing ? "確認修改" : "確認上傳");

  els.cancelConfirmBtn.disabled = submitting;

  els.addModal.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.disabled = submitting;
  });
  els.confirmModal.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.disabled = submitting;
  });

  els.openAddModalBtn.disabled = submitting;
}

/* =========================================================
   渲染函式
   ========================================================= */

function getFilteredRecipes() {
  const keyword = state.searchQuery.trim().toLowerCase();

  return state.recipes.filter((recipe) => {
    const matchCategory =
      state.activeCategory === "全部" || recipe.category === state.activeCategory;

    if (!matchCategory) return false;
    if (!keyword) return true;

    const titleText = String(recipe.title || "").toLowerCase();
    const ingredientsText = String(recipe.ingredients || "").toLowerCase();
    return titleText.includes(keyword) || ingredientsText.includes(keyword);
  });
}

function buildRecipeCard(recipe) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "recipe-card";
  card.setAttribute("aria-label", `查看「${recipe.title}」的詳細食譜`);

  const top = document.createElement("div");
  top.className = "recipe-card-top";

  const badge = document.createElement("span");
  badge.className = "category-badge";
  badge.dataset.category = recipe.category;
  badge.textContent = recipe.category || "未分類";
  top.appendChild(badge);

  const title = document.createElement("h2");
  title.className = "recipe-card-title";
  title.textContent = recipe.title;

  const meta = document.createElement("div");
  meta.className = "recipe-card-meta";

  const servingsValue = (recipe.servings || "").trim();
  const timeValue = (recipe.time || "").trim();

  if (servingsValue) {
    const servingsItem = document.createElement("span");
    servingsItem.className = "meta-item";
    servingsItem.append(createMetaIcon("servings"), document.createTextNode(servingsValue));
    meta.appendChild(servingsItem);
  }

  if (timeValue) {
    const timeItem = document.createElement("span");
    timeItem.className = "meta-item";
    timeItem.append(createMetaIcon("time"), document.createTextNode(timeValue));
    meta.appendChild(timeItem);
  }

  if (!servingsValue && !timeValue) {
    const placeholder = document.createElement("span");
    placeholder.className = "meta-item";
    placeholder.textContent = "自由調整份量與時間";
    meta.appendChild(placeholder);
  }

  const footer = document.createElement("div");
  footer.className = "recipe-card-footer";

  const author = document.createElement("span");
  author.className = "recipe-author";
  const authorName = (recipe.author || "").trim();
  author.textContent = authorName ? `記錄者：${authorName}` : "記錄者：未署名";

  const more = document.createElement("span");
  more.className = "recipe-more";
  more.setAttribute("aria-hidden", "true");
  more.textContent = "查看食譜 →";

  footer.append(author, more);
  card.append(top, title, meta, footer);

  card.addEventListener("click", () => openDetailModal(recipe));
  return card;
}

function renderRecipes() {
  const filtered = getFilteredRecipes();
  els.recipeGrid.textContent = "";

  const isFiltered = state.activeCategory !== "全部" || state.searchQuery.trim() !== "";
  els.resultCount.textContent = isFiltered
    ? `符合 ${filtered.length} 道 / 共 ${state.recipes.length} 道`
    : `共 ${state.recipes.length} 道食譜`;

  if (filtered.length === 0) {
    els.emptyState.hidden = false;
    return;
  }

  els.emptyState.hidden = true;
  const fragment = document.createDocumentFragment();
  filtered.forEach((recipe) => {
    fragment.appendChild(buildRecipeCard(recipe));
  });
  els.recipeGrid.appendChild(fragment);
}

/* =========================================================
   Modal 控制
   ========================================================= */

function syncBodyScrollLock() {
  const hasOpenModal =
    !els.detailModal.hidden || !els.addModal.hidden || !els.confirmModal.hidden;
  document.body.classList.toggle("modal-open", hasOpenModal);
}

function openModal(modalEl, options = {}) {
  if (!options.preserveFocus) {
    state.lastFocusedElement = document.activeElement;
  }
  modalEl.hidden = false;
  syncBodyScrollLock();

  if (options.initialFocus) {
    options.initialFocus.focus();
  } else {
    const closeBtn = modalEl.querySelector(".modal-close");
    if (closeBtn) closeBtn.focus();
  }
}

function closeModal(modalEl, options = {}) {
  if (!modalEl || modalEl.hidden) return;
  if (state.isSubmitting && (modalEl === els.addModal || modalEl === els.confirmModal)) {
    return;
  }

  modalEl.hidden = true;
  syncBodyScrollLock();

  if (modalEl === els.confirmModal) {
    state.pendingPayload = null;
    if (!options.skipFocusRestore && state.confirmReturnFocus && typeof state.confirmReturnFocus.focus === "function") {
      state.confirmReturnFocus.focus();
    }
    state.confirmReturnFocus = null;
    return;
  }

  if (modalEl === els.addModal) {
    state.editingRecipe = null;
    state.pendingPayload = null;
  } else if (modalEl === els.detailModal) {
    state.currentDetailRecipe = null;
  }

  if (!options.skipFocusRestore && state.lastFocusedElement && typeof state.lastFocusedElement.focus === "function") {
    state.lastFocusedElement.focus();
    state.lastFocusedElement = null;
  }
}

function openDetailModal(recipe) {
  state.currentDetailRecipe = recipe;

  els.detailCategory.textContent = recipe.category || "未分類";
  els.detailCategory.dataset.category = recipe.category || "";
  els.detailTitle.textContent = recipe.title;

  els.detailServings.textContent = (recipe.servings || "").trim() || "未填寫";
  els.detailCookTime.textContent = (recipe.time || "").trim() || "未填寫";
  els.detailAuthor.textContent = (recipe.author || "").trim() || "未署名";

  // 沒有 id 的舊資料無法精準定位更新，停用編輯按鈕
  const hasId = Boolean((recipe.id || "").trim());
  els.editRecipeBtn.disabled = !hasId;
  els.editRecipeBtn.title = hasId ? "" : "此筆資料缺少 id，無法編輯";

  // 食材條列
  els.detailIngredients.textContent = "";
  const ingredientLines = splitLines(recipe.ingredients);
  ingredientLines.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    els.detailIngredients.appendChild(li);
  });

  // 步驟條列
  els.detailSteps.textContent = "";
  const stepLines = splitLines(recipe.steps);
  stepLines.forEach((step) => {
    const li = document.createElement("li");
    li.textContent = stripLeadingStepNumber(step);
    els.detailSteps.appendChild(li);
  });

  // 備註
  const noteText = (recipe.notes || "").trim();
  if (noteText) {
    els.detailNotes.textContent = noteText;
    els.detailNotes.classList.remove("is-empty");
  } else {
    els.detailNotes.textContent = "目前沒有備註。";
    els.detailNotes.classList.add("is-empty");
  }

  const modalBody = els.detailModal.querySelector(".modal-body");
  if (modalBody) modalBody.scrollTop = 0;

  openModal(els.detailModal);
}

function setFormMode(editingRecipe) {
  state.editingRecipe = editingRecipe || null;
  const isEditing = Boolean(state.editingRecipe);

  els.addModalEyebrow.textContent = isEditing ? "修改這一道食譜" : "寫下新的一頁";
  els.addModalTitle.textContent = isEditing ? "編輯食譜" : "新增食譜";
  els.submitRecipeBtn.textContent = isEditing ? "儲存修改" : "儲存食譜";
}

function openAddModal() {
  if (state.isSubmitting) return;
  clearFormErrors();
  els.recipeForm.reset();
  setFormMode(null);

  const modalBody = els.addModal.querySelector(".modal-body");
  if (modalBody) modalBody.scrollTop = 0;

  openModal(els.addModal);
  setTimeout(() => {
    if (!els.addModal.hidden) els.inputTitle.focus();
  }, 40);
}

function openEditModal(recipe) {
  if (state.isSubmitting || !recipe || !recipe.id) return;

  // 保留原本觸發詳細視窗的元素，關閉編輯視窗時焦點能回到卡片
  const originFocus = state.lastFocusedElement;
  closeModal(els.detailModal, { skipFocusRestore: true });
  state.lastFocusedElement = originFocus;

  clearFormErrors();
  els.recipeForm.reset();
  setFormMode(recipe);

  els.inputTitle.value = recipe.title || "";
  els.inputCategory.value = recipe.category || "";
  els.inputServings.value = recipe.servings || "";
  els.inputCookTime.value = recipe.time || "";
  els.inputAuthor.value = recipe.author || "";
  els.inputIngredients.value = recipe.ingredients || "";
  els.inputSteps.value = recipe.steps || "";
  els.inputNotes.value = recipe.notes || "";

  const modalBody = els.addModal.querySelector(".modal-body");
  if (modalBody) modalBody.scrollTop = 0;

  openModal(els.addModal, { preserveFocus: true });
  setTimeout(() => {
    if (!els.addModal.hidden) els.inputTitle.focus();
  }, 40);
}

function openConfirmModal(payload) {
  state.pendingPayload = payload;
  state.confirmReturnFocus = document.activeElement;

  const isEditing = Boolean(state.editingRecipe);
  els.confirmModalTitle.textContent = isEditing ? "確認儲存修改？" : "確認新增這道食譜？";
  els.confirmHint.textContent = isEditing
    ? "請確認修改後的內容無誤，再覆寫回試算表。"
    : "確認內容無誤後，再按下右側按鈕上傳至試算表。";
  els.confirmSubmitBtn.textContent = isEditing ? "確認修改" : "確認上傳";

  const category = payload.category.trim();
  els.confirmCategory.textContent = category || "未分類";
  els.confirmCategory.dataset.category = category;
  els.confirmTitle.textContent = payload.title.trim();

  const metaParts = [
    payload.servings.trim() || "未填寫份量",
    payload.time.trim() || "未指定時間",
    payload.author.trim() ? `記錄者：${payload.author.trim()}` : "未署名"
  ];
  els.confirmMeta.textContent = metaParts.join(" ・ ");

  const ingredientLines = splitLines(payload.ingredients);
  els.confirmIngredientCount.textContent = String(ingredientLines.length);
  els.confirmIngredients.textContent = "";
  ingredientLines.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    els.confirmIngredients.appendChild(li);
  });

  const stepLines = splitLines(payload.steps);
  els.confirmStepCount.textContent = String(stepLines.length);
  els.confirmSteps.textContent = "";
  stepLines.forEach((step) => {
    const li = document.createElement("li");
    li.textContent = stripLeadingStepNumber(step);
    els.confirmSteps.appendChild(li);
  });

  const noteText = normalizeMultilineText(payload.notes);
  if (noteText) {
    els.confirmNotes.textContent = noteText;
    els.confirmNotesBlock.hidden = false;
  } else {
    els.confirmNotes.textContent = "";
    els.confirmNotesBlock.hidden = true;
  }

  const modalBody = els.confirmModal.querySelector(".modal-body");
  if (modalBody) modalBody.scrollTop = 0;

  // 預設聚焦在「返回修改」，避免連按 Enter／空白鍵誤送出
  openModal(els.confirmModal, {
    preserveFocus: true,
    initialFocus: els.cancelConfirmBtn
  });
}

/* =========================================================
   表單驗證與送出
   ========================================================= */

function setFieldError(inputEl, errorEl, message) {
  if (message) {
    inputEl.classList.add("is-invalid");
    errorEl.textContent = message;
    errorEl.hidden = false;
  } else {
    inputEl.classList.remove("is-invalid");
    errorEl.textContent = "";
    errorEl.hidden = true;
  }
}

function clearFormErrors() {
  setFieldError(els.inputTitle, els.errorTitle, "");
  setFieldError(els.inputCategory, els.errorCategory, "");
  setFieldError(els.inputIngredients, els.errorIngredients, "");
  setFieldError(els.inputSteps, els.errorSteps, "");
  els.formSubmitError.textContent = "";
  els.formSubmitError.hidden = true;
}

function validateForm() {
  clearFormErrors();
  let firstInvalid = null;

  if (!els.inputTitle.value.trim()) {
    setFieldError(els.inputTitle, els.errorTitle, "請填寫菜名。");
    firstInvalid = firstInvalid || els.inputTitle;
  }

  if (!els.inputCategory.value.trim()) {
    setFieldError(els.inputCategory, els.errorCategory, "請選擇一個分類。");
    firstInvalid = firstInvalid || els.inputCategory;
  }

  if (splitLines(els.inputIngredients.value).length === 0) {
    setFieldError(els.inputIngredients, els.errorIngredients, "請至少填寫一項食材與份量。");
    firstInvalid = firstInvalid || els.inputIngredients;
  }

  if (splitLines(els.inputSteps.value).length === 0) {
    setFieldError(els.inputSteps, els.errorSteps, "請至少填寫一個料理步驟。");
    firstInvalid = firstInvalid || els.inputSteps;
  }

  if (firstInvalid) {
    firstInvalid.focus();
    return false;
  }

  return true;
}

function handleFormSubmit(event) {
  event.preventDefault();
  if (state.isSubmitting) return;
  if (!validateForm()) return;

  const payload = {
    title: els.inputTitle.value,
    category: els.inputCategory.value,
    servings: els.inputServings.value,
    time: els.inputCookTime.value,
    ingredients: els.inputIngredients.value,
    steps: els.inputSteps.value,
    notes: els.inputNotes.value,
    author: els.inputAuthor.value
  };

  els.formSubmitError.hidden = true;
  openConfirmModal(payload);
}

async function handleConfirmedSubmit() {
  if (state.isSubmitting || !state.pendingPayload) return;

  const payload = state.pendingPayload;
  const targetRecipe = state.editingRecipe;
  const isEditing = Boolean(targetRecipe);

  setSubmittingState(true);
  els.formSubmitError.hidden = true;

  try {
    const saved = isEditing
      ? await updateRecipe(targetRecipe, payload)
      : await submitRecipe(payload);

    if (isEditing) {
      const idx = state.recipes.findIndex((item) => item.id === targetRecipe.id);
      if (idx !== -1) {
        state.recipes[idx] = saved;
      } else {
        state.recipes = [saved, ...state.recipes];
      }
    } else {
      state.recipes = [saved, ...state.recipes];
    }

    // 若目前篩選條件會遮蔽剛新增／編輯的食譜，自動切回全部以便立即確認
    if (state.activeCategory !== "全部" && state.activeCategory !== saved.category) {
      setActiveCategory("全部");
    }
    if (state.searchQuery.trim()) {
      state.searchQuery = "";
      els.searchInput.value = "";
      els.clearSearchBtn.hidden = true;
    }

    els.errorState.hidden = true;
    renderRecipes();
    setSubmittingState(false);
    closeModal(els.confirmModal, { skipFocusRestore: true });
    closeModal(els.addModal);
    showToast(isEditing ? `已更新「${saved.title}」！` : `已新增「${saved.title}」到試算表！`);
  } catch (err) {
    setSubmittingState(false);
    closeModal(els.confirmModal);
    els.formSubmitError.textContent = err.message || "儲存時發生錯誤，請稍後再試。";
    els.formSubmitError.hidden = false;
  }
}

/* =========================================================
   篩選、搜尋與提示訊息
   ========================================================= */

function setActiveCategory(category) {
  state.activeCategory = category;
  const buttons = els.categoryFilters.querySelectorAll(".filter-chip");
  buttons.forEach((btn) => {
    const isActive = btn.dataset.category === category;
    btn.classList.toggle("is-active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  });
}

function showToast(message) {
  if (state.toastTimer) {
    clearTimeout(state.toastTimer);
  }
  els.toast.textContent = message;
  els.toast.hidden = false;
  state.toastTimer = setTimeout(() => {
    els.toast.hidden = true;
    state.toastTimer = null;
  }, 3000);
}

/* =========================================================
   初始化與事件綁定
   ========================================================= */

async function loadInitialRecipes() {
  if (state.isLoading) return;

  setLoadingState(true);
  els.errorState.hidden = true;
  els.emptyState.hidden = true;
  els.recipeGrid.textContent = "";

  try {
    state.recipes = await fetchRecipes();
    renderRecipes();
  } catch (err) {
    els.errorStateText.textContent = err.message || "讀取食譜時發生問題，請稍後再試。";
    els.errorState.hidden = false;
    els.resultCount.textContent = "";
  } finally {
    setLoadingState(false);
  }
}

function bindEvents() {
  // 搜尋輸入
  els.searchInput.addEventListener("input", (event) => {
    state.searchQuery = event.target.value;
    els.clearSearchBtn.hidden = state.searchQuery.length === 0;
    if (!state.isLoading) renderRecipes();
  });

  // 清除搜尋
  els.clearSearchBtn.addEventListener("click", () => {
    state.searchQuery = "";
    els.searchInput.value = "";
    els.clearSearchBtn.hidden = true;
    els.searchInput.focus();
    if (!state.isLoading) renderRecipes();
  });

  // 分類篩選
  els.categoryFilters.addEventListener("click", (event) => {
    const button = event.target.closest(".filter-chip");
    if (!button) return;
    setActiveCategory(button.dataset.category);
    if (!state.isLoading) renderRecipes();
  });

  // 重設篩選
  els.resetFilterBtn.addEventListener("click", () => {
    state.searchQuery = "";
    els.searchInput.value = "";
    els.clearSearchBtn.hidden = true;
    setActiveCategory("全部");
    if (!state.isLoading) renderRecipes();
  });

  // 重試讀取
  els.retryBtn.addEventListener("click", loadInitialRecipes);

  // 開啟新增食譜視窗
  els.openAddModalBtn.addEventListener("click", openAddModal);

  // 在詳細視窗點擊編輯
  els.editRecipeBtn.addEventListener("click", () => {
    if (state.currentDetailRecipe) {
      openEditModal(state.currentDetailRecipe);
    }
  });

  // 表單送出（先開啟確認視窗）
  els.recipeForm.addEventListener("submit", handleFormSubmit);

  // 確認視窗正式送出
  els.confirmSubmitBtn.addEventListener("click", handleConfirmedSubmit);

  // 關閉 Modal（關閉按鈕與點擊遮罩背景）
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.dataset.closeModal;
      closeModal(document.getElementById(targetId));
    });
  });

  [els.detailModal, els.addModal, els.confirmModal].forEach((modal) => {
    modal.addEventListener("click", (event) => {
      if (event.target === modal) {
        closeModal(modal);
      }
    });
  });

  // 按 Esc 關閉最上層彈窗
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!els.confirmModal.hidden) {
      closeModal(els.confirmModal);
    } else if (!els.addModal.hidden) {
      closeModal(els.addModal);
    } else if (!els.detailModal.hidden) {
      closeModal(els.detailModal);
    }
  });
}

function init() {
  bindEvents();
  loadInitialRecipes();
}

init();
