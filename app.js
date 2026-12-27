/* =========================================================
   線上食譜筆記 - 原生 JavaScript
   目前使用內建假資料（Mock Data）與 localStorage 暫存測試
   ========================================================= */

"use strict";

// TODO: 未來替換為 Google Apps Script API 網址（部署為網頁應用程式後的 /exec URL）
const GAS_API_URL = "";

const STORAGE_KEY = "recipe_notebook_custom_recipes_v1";

/**
 * 內建中式／家常菜範例資料（Mock Data）
 * 欄位結構與 Google 試算表串接格式保持一致：
 * id, title, category, servings, cookTime, author, ingredients, steps, notes, createdAt
 */
const MOCK_RECIPES = [
  {
    id: "mock-1",
    title: "番茄滑蛋",
    category: "懶人料理",
    servings: "2人份",
    cookTime: "15分鐘內",
    author: "阿明",
    ingredients: [
      "雞蛋 4顆",
      "熟透牛番茄 2顆",
      "青蔥 1支（切蔥花）",
      "番茄醬 1大匙",
      "細砂糖 1茶匙",
      "鹽 適量",
      "清水 2大匙",
      "太白粉水 少許（可省略）"
    ].join("\n"),
    steps: [
      "牛番茄去蒂切成滾刀塊；雞蛋打散，加入少許鹽與 1 大匙清水拌勻，蛋會更滑嫩。",
      "熱鍋下 1.5 大匙油，中火倒入蛋液，待邊緣略凝固後輕輕推炒至約七分熟，先盛出備用。",
      "同鍋補少許油，放入蔥白與番茄塊翻炒，加入番茄醬、糖與 1 大匙清水，蓋鍋悶煮 2 分鐘至番茄軟化出汁。",
      "試一下酸甜度後加鹽調整，倒回滑蛋與蔥綠輕拌均勻；若喜歡濃稠醬汁可淋一點太白粉水即可起鍋。"
    ].join("\n"),
    notes: "選用偏熟、壓起來微軟的牛番茄最容易炒出紅潤茄汁。白飯殺手，冷掉帶便當也很好吃。",
    createdAt: "2026-12-20T18:30:00+08:00"
  },
  {
    id: "mock-2",
    title: "古早味瓜仔肉燥",
    category: "主菜",
    servings: "4人份",
    cookTime: "30分鐘內",
    author: "媽媽的筆記",
    ingredients: [
      "豬絞肉（粗絞、肥瘦 3:7） 400g",
      "脆瓜罐頭 1罐（約 170g，瓜與湯汁分開）",
      "紅蔥頭 4瓣（切末）",
      "蒜頭 3瓣（切末）",
      "醬油 2大匙",
      "米酒 1大匙",
      "白胡椒粉 少許",
      "清水 150ml"
    ].join("\n"),
    steps: [
      "脆瓜取出切成細丁，罐頭內的醬汁保留備用。",
      "冷鍋放一點油，小火爆香紅蔥頭末至微金黃，接著加入蒜末炒出香氣。",
      "轉中火下豬絞肉，鋪平煎至底部微焦再翻炒散開，逼出油脂與肉香。",
      "沿鍋邊熗入米酒與醬油炒香，再加入脆瓜丁、罐頭醬汁、清水與白胡椒粉拌勻。",
      "轉小火加蓋慢燉 15～20 分鐘至湯汁收成濃郁鹹香的狀態，關火即可拌飯或拌麵。"
    ].join("\n"),
    notes: "脆瓜本身已有鹹甜味，起鍋前務必試味道，通常不需要額外加鹽或糖。一次多煮一點，分裝冷藏可吃 3 天。",
    createdAt: "2026-12-18T12:10:00+08:00"
  },
  {
    id: "mock-3",
    title: "香菇剝皮辣椒雞湯",
    category: "湯品",
    servings: "4人份",
    cookTime: "1小時以上",
    author: "外婆",
    ingredients: [
      "仿土雞腿塊 1大隻（約 600g）",
      "乾香菇 8朵",
      "剝皮辣椒 6～8根（含湯汁約 4大匙）",
      "老薑 5片",
      "米酒 2大匙",
      "鹽 適量",
      "清水 1800ml"
    ].join("\n"),
    steps: [
      "乾香菇快速沖洗後以溫水泡發約 20 分鐘，香菇水留著沉澱備用。",
      "雞腿塊冷水下鍋，加入 2 片薑與 1 大匙米酒，小火汆燙去血水後撈出，以溫水洗淨表面浮沫。",
      "另取湯鍋放入雞腿塊、薑片、泡發香菇、香菇水與清水，大火煮滾後轉小火慢燉 40 分鐘。",
      "加入剝皮辣椒（可切段）與辣椒罐頭湯汁、剩餘米酒，再小火滾 10～15 分鐘讓甘甜與微辣融進湯裡。",
      "最後視個人口味補少許鹽即可上桌。"
    ].join("\n"),
    notes: "剝皮辣椒如果太早下鍋，香氣和脆度會煮散，建議最後 15 分鐘再放。冬天喝一碗非常暖胃。",
    createdAt: "2026-12-15T19:00:00+08:00"
  },
  {
    id: "mock-4",
    title: "嫩煎雞胸溫沙拉佐和風柚子醬",
    category: "減脂",
    servings: "1人份",
    cookTime: "15分鐘內",
    author: "小嵐",
    ingredients: [
      "雞胸肉 150g",
      "綜合生菜 80g",
      "小番茄 6顆（對半切）",
      "綠花椰菜 6朵",
      "水煮蛋 1顆",
      "橄欖油 1茶匙",
      "鹽與黑胡椒 適量",
      "和風柚子醬 1.5大匙"
    ].join("\n"),
    steps: [
      "雞胸肉斜切成約 1.5 公分厚的片狀，兩面抹上少許鹽與黑胡椒，靜置 5 分鐘。",
      "綠花椰菜切小朵，放入滾水中加少許鹽燙 90 秒後撈起瀝乾。",
      "平底鍋刷上薄薄一層橄欖油，中火放下雞胸片，每面各煎約 2 分鐘至金黃微焦，關火加蓋悶 2 分鐘鎖住肉汁。",
      "碗底鋪上生菜、溫熱花椰菜、小番茄與對切水煮蛋，放上切片雞胸，最後淋上和風柚子醬即可享用。"
    ].join("\n"),
    notes: "雞肉切片再煎可以大幅縮短加熱時間，也不容易乾柴。想增加飽足感可再加半條蒸地瓜。",
    createdAt: "2026-12-12T12:40:00+08:00"
  },
  {
    id: "mock-5",
    title: "黑糖桂圓燕麥糕",
    category: "點心",
    servings: "6人份",
    cookTime: "1小時以上",
    author: "阿芳",
    ingredients: [
      "即食燕麥片 150g",
      "黑糖 50g",
      "桂圓肉 40g",
      "低筋麵粉 40g",
      "無糖豆漿或牛奶 220ml",
      "雞蛋 1顆",
      "泡打粉 1/2茶匙",
      "核桃碎 20g（可省略）"
    ].join("\n"),
    steps: [
      "桂圓肉剪小塊，以溫豆漿或牛奶浸泡 15 分鐘，同時加入燕麥片讓燕麥吸飽水分變軟。",
      "加入黑糖與打散的雞蛋拌勻至黑糖完全融化。",
      "篩入低筋麵粉與泡打粉，以刮刀輕柔拌至無粉粒狀態，最後拌入一半核桃碎。",
      "倒入鋪好烘焙紙的模具，表面撒上剩餘核桃碎，放入已預熱 180°C 的烤箱烤約 35～40 分鐘（或外鍋 1.5 杯水以電鍋蒸熟）。",
      "用竹籤插入中心無沾黏即完成，放涼後切片享用，風味更溫潤。"
    ].join("\n"),
    notes: "使用電鍋蒸口感會偏 Q 軟，用烤箱則是紮實帶一點外皮焦香。冷藏保存 3 天，吃前略回溫會更香。",
    createdAt: "2026-12-10T15:20:00+08:00"
  }
];

/* =========================================================
   資料存取層（預留 Google Apps Script API 串接介面）
   ========================================================= */

/**
 * 讀取本地暫存的新增食譜
 */
function loadCustomRecipesFromStorage() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn("無法讀取 localStorage：", err);
    return [];
  }
}

/**
 * 寫入本地暫存的新增食譜
 */
function saveCustomRecipesToStorage(recipes) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(recipes));
  } catch (err) {
    console.warn("無法寫入 localStorage：", err);
    throw new Error("瀏覽器暫存空間無法寫入，請檢查隱私設定或空間。");
  }
}

/**
 * 讀取食譜列表
 * @returns {Promise<Array<Object>>}
 */
async function fetchRecipes() {
  // TODO: 未來替換為 Google Apps Script API
  // 範例：
  // if (GAS_API_URL) {
  //   const response = await fetch(`${GAS_API_URL}?action=list`);
  //   if (!response.ok) throw new Error("無法取得食譜資料");
  //   const result = await response.json();
  //   return Array.isArray(result) ? result : (result.recipes || []);
  // }

  const customRecipes = loadCustomRecipesFromStorage();
  // 新增的食譜排在最前面，方便測試確認
  return [...customRecipes, ...MOCK_RECIPES];
}

/**
 * 新增一筆食譜
 * @param {Object} data - 表單欄位資料
 * @returns {Promise<Object>} 新增完成後的食譜物件
 */
async function submitRecipe(data) {
  const newRecipe = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: data.title.trim(),
    category: data.category.trim(),
    servings: data.servings.trim(),
    cookTime: data.cookTime.trim(),
    author: data.author.trim(),
    ingredients: normalizeMultilineText(data.ingredients),
    steps: normalizeMultilineText(data.steps),
    notes: normalizeMultilineText(data.notes),
    createdAt: new Date().toISOString()
  };

  // TODO: 未來替換為 Google Apps Script API
  // 提醒：GAS Web App 使用 text/plain 可避免觸發 CORS 預檢請求（OPTIONS）
  // 範例：
  // if (GAS_API_URL) {
  //   const response = await fetch(GAS_API_URL, {
  //     method: "POST",
  //     headers: { "Content-Type": "text/plain;charset=utf-8" },
  //     body: JSON.stringify({ action: "create", recipe: newRecipe })
  //   });
  //   if (!response.ok) throw new Error("儲存食譜失敗");
  //   const result = await response.json();
  //   if (result.error) throw new Error(result.error);
  //   return result.recipe || newRecipe;
  // }

  const customRecipes = loadCustomRecipesFromStorage();
  saveCustomRecipesToStorage([newRecipe, ...customRecipes]);
  return newRecipe;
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
  lastFocusedElement: null,
  toastTimer: null
};

const els = {
  searchInput: document.getElementById("searchInput"),
  clearSearchBtn: document.getElementById("clearSearchBtn"),
  categoryFilters: document.getElementById("categoryFilters"),
  resultCount: document.getElementById("resultCount"),
  loadingState: document.getElementById("loadingState"),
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

  // 新增食譜 Modal
  addModal: document.getElementById("addModal"),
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

  toast: document.getElementById("toast")
};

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
  const cookTimeValue = (recipe.cookTime || "").trim();

  if (servingsValue) {
    const servingsItem = document.createElement("span");
    servingsItem.className = "meta-item";
    servingsItem.append(createMetaIcon("servings"), document.createTextNode(servingsValue));
    meta.appendChild(servingsItem);
  }

  if (cookTimeValue) {
    const timeItem = document.createElement("span");
    timeItem.className = "meta-item";
    timeItem.append(createMetaIcon("time"), document.createTextNode(cookTimeValue));
    meta.appendChild(timeItem);
  }

  if (!servingsValue && !cookTimeValue) {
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

function openModal(modalEl) {
  state.lastFocusedElement = document.activeElement;
  modalEl.hidden = false;
  document.body.classList.add("modal-open");

  const closeBtn = modalEl.querySelector(".modal-close");
  if (closeBtn) {
    closeBtn.focus();
  }
}

function closeModal(modalEl) {
  if (!modalEl || modalEl.hidden) return;
  modalEl.hidden = true;

  const hasOpenModal = !els.detailModal.hidden || !els.addModal.hidden;
  if (!hasOpenModal) {
    document.body.classList.remove("modal-open");
  }

  if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === "function") {
    state.lastFocusedElement.focus();
    state.lastFocusedElement = null;
  }
}

function openDetailModal(recipe) {
  els.detailCategory.textContent = recipe.category || "未分類";
  els.detailCategory.dataset.category = recipe.category || "";
  els.detailTitle.textContent = recipe.title;

  els.detailServings.textContent = (recipe.servings || "").trim() || "未填寫";
  els.detailCookTime.textContent = (recipe.cookTime || "").trim() || "未填寫";
  els.detailAuthor.textContent = (recipe.author || "").trim() || "未署名";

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

  // 回到頂端再開啟
  const modalBody = els.detailModal.querySelector(".modal-body");
  if (modalBody) modalBody.scrollTop = 0;

  openModal(els.detailModal);
}

function openAddModal() {
  clearFormErrors();
  els.recipeForm.reset();
  els.formSubmitError.hidden = true;

  const modalBody = els.addModal.querySelector(".modal-body");
  if (modalBody) modalBody.scrollTop = 0;

  openModal(els.addModal);
  // 讓使用者可以直接開始輸入菜名
  setTimeout(() => {
    if (!els.addModal.hidden) els.inputTitle.focus();
  }, 40);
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

async function handleFormSubmit(event) {
  event.preventDefault();
  if (!validateForm()) return;

  const payload = {
    title: els.inputTitle.value,
    category: els.inputCategory.value,
    servings: els.inputServings.value,
    cookTime: els.inputCookTime.value,
    author: els.inputAuthor.value,
    ingredients: els.inputIngredients.value,
    steps: els.inputSteps.value,
    notes: els.inputNotes.value
  };

  els.submitRecipeBtn.disabled = true;
  els.submitRecipeBtn.textContent = "儲存中...";

  try {
    const saved = await submitRecipe(payload);
    state.recipes = [saved, ...state.recipes];

    // 若目前篩選條件會遮蔽剛新增的食譜，自動切回全部以便立即確認
    if (state.activeCategory !== "全部" && state.activeCategory !== saved.category) {
      setActiveCategory("全部");
    }
    if (state.searchQuery.trim()) {
      state.searchQuery = "";
      els.searchInput.value = "";
      els.clearSearchBtn.hidden = true;
    }

    renderRecipes();
    closeModal(els.addModal);
    showToast(`已新增「${saved.title}」到食譜筆記！`);
  } catch (err) {
    els.formSubmitError.textContent = err.message || "儲存時發生錯誤，請稍後再試。";
    els.formSubmitError.hidden = false;
  } finally {
    els.submitRecipeBtn.disabled = false;
    els.submitRecipeBtn.textContent = "儲存食譜";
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
  els.loadingState.hidden = false;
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
    els.loadingState.hidden = true;
  }
}

function bindEvents() {
  // 搜尋輸入
  els.searchInput.addEventListener("input", (event) => {
    state.searchQuery = event.target.value;
    els.clearSearchBtn.hidden = state.searchQuery.length === 0;
    renderRecipes();
  });

  // 清除搜尋
  els.clearSearchBtn.addEventListener("click", () => {
    state.searchQuery = "";
    els.searchInput.value = "";
    els.clearSearchBtn.hidden = true;
    els.searchInput.focus();
    renderRecipes();
  });

  // 分類篩選
  els.categoryFilters.addEventListener("click", (event) => {
    const button = event.target.closest(".filter-chip");
    if (!button) return;
    setActiveCategory(button.dataset.category);
    renderRecipes();
  });

  // 重設篩選
  els.resetFilterBtn.addEventListener("click", () => {
    state.searchQuery = "";
    els.searchInput.value = "";
    els.clearSearchBtn.hidden = true;
    setActiveCategory("全部");
    renderRecipes();
  });

  // 重試讀取
  els.retryBtn.addEventListener("click", loadInitialRecipes);

  // 開啟新增食譜視窗
  els.openAddModalBtn.addEventListener("click", openAddModal);

  // 表單送出
  els.recipeForm.addEventListener("submit", handleFormSubmit);

  // 關閉 Modal（關閉按鈕與點擊遮罩背景）
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.dataset.closeModal;
      closeModal(document.getElementById(targetId));
    });
  });

  [els.detailModal, els.addModal].forEach((modal) => {
    modal.addEventListener("click", (event) => {
      if (event.target === modal) {
        closeModal(modal);
      }
    });
  });

  // 按 Esc 關閉彈窗
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!els.addModal.hidden) {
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
