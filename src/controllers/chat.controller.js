import mongoose from "mongoose";
import Chat from "../models/chat.model.js";
import Product from "../models/product.model.js";
import "../models/brand.model.js";
import "../models/category.model.js";
import "../models/subcategory.model.js";
import { deleteImages, uploadImages } from "../utils/imageUpload.js";

const OLLAMA_URL = (
  process.env.OLLAMA_URL || "http://localhost:11434"
).replace(/\/$/, "");
const OLLAMA_MODEL = process.env.OLLAMA_MODEL?.trim() || "gemma3:4b";
const OLLAMA_VISION_MODEL_ENV = process.env.OLLAMA_VISION_MODEL?.trim() || "";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim() || "";
const GEMINI_FALLBACK_MODEL = "gemini-3.1-flash-lite";
const GEMINI_MODEL =
  process.env.GEMINI_MODEL?.trim() || GEMINI_FALLBACK_MODEL;

const KNOWN_OLLAMA_VISION_MODELS = [
  "gemma3",
  "qwen2.5vl",
  "qwen2-vl",
  "qwen3-vl",
  "llama3.2-vision",
  "minicpm-v",
  "llava",
  "moondream",
  "bakllava",
  "granite3.2-vision",
];

const MAX_QUESTION_LENGTH = 2000;
const MAX_MESSAGES_PER_CHAT = 200;
// Keep a short sliding window so local CPU models respond quickly.
const HISTORY_WINDOW = 6;
const OLLAMA_TIMEOUT_MS = 150_000;
const OLLAMA_VISION_TIMEOUT_MS = 240_000;
const GEMINI_TIMEOUT_MS = 18_000;
const OLLAMA_TEXT_NUM_PREDICT = 380;
const OLLAMA_VISION_NUM_PREDICT = 440;
const MAX_PROMPT_CATALOG_ITEMS_GEMINI = 15;
const MAX_PROMPT_CATALOG_ITEMS_OLLAMA = 6;

const AGRO_SYNONYM_GROUPS = [
  ["groundnut", "peanut", "magfali", "મગફળી"],
  ["wheat", "ghau", "ઘઉં"],
  ["rice", "basmati", "chokha", "ચોખા", "બાસમતી"],
  ["mustard", "rai", "રાઈ", "તેલીબિયાં", "oilseed"],
  ["sesame", "tal", "તલ", "કાળા તલ"],
  ["soybean", "soyabean", "સોયાબીન"],
  ["coriander", "dhaniya", "ધાણા"],
  ["cumin", "jeeru", "jiru", "જીરું"],
  ["cotton", "kapas", "કપાસ"],
  ["chickpea", "gram", "chana", "ચણા"],
  ["millet", "bajra", "bajri", "બાજરી"],
  ["pulses", "kathol", "dal", "કઠોળ", "દાળ"],
  ["chili", "chilli", "mirchi", "marcha", "મરચા", "મરચાં"],
  ["seed", "seeds", "biyaran", "biyar", "બિયારણ", "બીજ"],
  ["fertilizer", "organic", "khatar", "ખાતર", "સજીવ", "ઓર્ગેનિક", "જૈવિક"],
  ["fungicide", "fungus", "fugu", "ફૂગ", "ફૂગનાશક"],
  ["crop", "care", "combo", "kit", "pest", "pesticide", "insecticide", "disease", "spray", "dava", "jivat", "kidak", "દવા", "રોગ", "જીવાત", "જંતુનાશક", "પાક"],
  ["soil", "nutrition", "growth", "tonic", "વૃદ્ધિ", "ટોનિક", "જમીન"],
];

const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );

const isVisionModelName = (name = "") => {
  const normalized = name.toLowerCase();
  if (normalized.startsWith("gemma3:1b")) return false; // 1B is text-only
  return KNOWN_OLLAMA_VISION_MODELS.some((prefix) =>
    normalized.includes(prefix)
  );
};

const getOllamaInstalledModels = async () => {
  try {
    const res = await fetch(`${OLLAMA_URL}/api/tags`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.models) ? data.models : [];
  } catch {
    return [];
  }
};

const isWeakGujaratiModel = (name = "") => {
  const n = name.toLowerCase();
  return /^qwen2\.5:(0\.5b|1\.5b|3b)/.test(n);
};

const resolveOllamaVisionModel = async () => {
  if (OLLAMA_VISION_MODEL_ENV) return OLLAMA_VISION_MODEL_ENV;

  const models = await getOllamaInstalledModels();
  const found = models.find(
    (m) =>
      (Array.isArray(m?.capabilities) && m.capabilities.includes("vision")) ||
      (Array.isArray(m?.details?.families) &&
        m.details.families.includes("clip")) ||
      isVisionModelName(m?.name || "")
  );
  return found?.name || null;
};

const resolveOllamaTextModel = async (language) => {
  const models = await getOllamaInstalledModels();
  const names = models.map((m) => m?.name).filter(Boolean);

  if (names.length === 0) {
    return OLLAMA_MODEL;
  }

  // Tiny qwen2.5 (<=3b) models struggle badly with Gujarati Unicode and loop until timeout.
  // Prefer gemma3 or another installed Gujarati-capable model whenever Gujarati is requested.
  if (language === "gu" && isWeakGujaratiModel(OLLAMA_MODEL)) {
    if (
      OLLAMA_VISION_MODEL_ENV &&
      names.includes(OLLAMA_VISION_MODEL_ENV) &&
      !isWeakGujaratiModel(OLLAMA_VISION_MODEL_ENV)
    ) {
      return OLLAMA_VISION_MODEL_ENV;
    }
    const guCandidate = names.find((name) => /^gemma3/i.test(name));
    if (guCandidate) return guCandidate;
  }

  if (names.includes(OLLAMA_MODEL)) {
    return OLLAMA_MODEL;
  }

  return names[0];
};

const expandAgroTerms = (text = "") => {
  const lower = String(text).toLowerCase();
  const baseTokens = lower
    .split(/[\s,.;:!?()[\]{}/\\|"'`~@#$%^&*+=<>-]+/)
    .filter((w) => w.length >= 2);
  const expanded = new Set(baseTokens);

  for (const group of AGRO_SYNONYM_GROUPS) {
    if (group.some((term) => lower.includes(term))) {
      for (const term of group) {
        expanded.add(term);
      }
    }
  }
  return expanded;
};

const GENERIC_AGRO_TERMS = new Set([
  "seed",
  "seeds",
  "biyaran",
  "biyar",
  "બિયારણ",
  "બીજ",
  "grain",
  "grains",
  "crop",
  "care",
  "pack",
  "best",
  "premium",
  "hybrid",
  "organic",
  "પ્રીમિયમ",
  "હાઇબ્રિડ",
  "પાક",
  "પ્રોડક્ટ",
  "product",
]);

const scoreProductMatch = (product, queryTerms, { excludeGeneric = false } = {}) => {
  const searchable = [
    product.Name,
    product.Name_gu,
    product.Description,
    product.Description_gu,
    product.Subcategory_id?.Name,
    product.Subcategory_id?.Name_gu,
    product.Subcategory_id?.Category_id?.Name,
    product.Subcategory_id?.Category_id?.Name_gu,
    product.Brand_id?.Name,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const titleSearchable = `${product.Name || ""} ${product.Name_gu || ""}`.toLowerCase();

  let score = 0;
  for (const term of queryTerms) {
    if (excludeGeneric && GENERIC_AGRO_TERMS.has(term)) continue;
    if (titleSearchable.includes(term)) {
      score += term.length >= 4 ? 3 : 2;
    } else if (searchable.includes(term)) {
      score += term.length >= 4 ? 2 : 1;
    }
  }
  return score;
};

const getStoreCatalogProducts = async () => {
  try {
    return await Product.find({ isActive: true })
      .populate({
        path: "Subcategory_id",
        select: "Name Name_gu Category_id",
        populate: { path: "Category_id", select: "Name Name_gu" },
      })
      .populate("Brand_id", "Name")
      .select(
        "Name Name_gu Description Description_gu Slug Price Stock Unit Unit_gu Images Subcategory_id Brand_id isFeatured"
      )
      .sort({ isFeatured: -1, createdAt: -1 })
      .limit(60)
      .lean();
  } catch (err) {
    console.error("getStoreCatalogProducts error:", err.message);
    return [];
  }
};

const selectRelevantCatalogProducts = (
  products,
  question,
  hasImage,
  limit = MAX_PROMPT_CATALOG_ITEMS_GEMINI
) => {
  if (!products.length) return [];
  const inStockFirst = [
    ...products.filter((p) => Number(p.Stock ?? 0) > 0),
    ...products.filter((p) => Number(p.Stock ?? 0) <= 0),
  ];

  if (hasImage && !question.trim()) {
    return inStockFirst.slice(0, limit);
  }

  const queryTerms = expandAgroTerms(question);
  const ranked = inStockFirst
    .map((p) => ({ p, score: scoreProductMatch(p, queryTerms) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.p);

  if (ranked.length >= limit) {
    return ranked.slice(0, limit);
  }

  const seen = new Set(ranked.map((p) => String(p._id)));
  const extras = inStockFirst.filter((p) => !seen.has(String(p._id)));
  return [...ranked, ...extras].slice(0, limit);
};

const formatCatalogSnippet = (products) => {
  if (!products.length) return "";
  return products
    .map((p, idx) => {
      const tag = `P${idx + 1}`;
      const cat = p.Subcategory_id?.Category_id?.Name || "";
      const sub = p.Subcategory_id?.Name || "";
      const catLabel = [cat, sub].filter(Boolean).join(" > ");
      const brand = p.Brand_id?.Name ? `, Brand: ${p.Brand_id.Name}` : "";
      const stockTag = Number(p.Stock ?? 0) > 0 ? "In Stock" : "Out of Stock";
      return `[${tag}] ${p.Name}${p.Name_gu ? ` / ${p.Name_gu}` : ""}${catLabel ? ` (${catLabel}${brand})` : ""} - ₹${p.Price}/${p.Unit} [${stockTag}]`;
    })
    .join("\n");
};

const toRecommendedProductDto = (product) => ({
  productId: product._id,
  slug: product.Slug || "",
  name: product.Name || "",
  nameGu: product.Name_gu || "",
  price: Number(product.Price || 0),
  unit: product.Unit || "",
  unitGu: product.Unit_gu || "",
  image: product.Images?.[0]?.url || "",
});

const extractRecommendedProducts = ({
  rawAnswer,
  question,
  catalogProducts,
  promptCatalogProducts = [],
  hasImage = false,
}) => {
  let cleanAnswer = rawAnswer;
  const parsedTokens = [];

  cleanAnswer = cleanAnswer
    .replace(
      /^[ \t]*(?:\*\*|`)?(?:PRODUCTS|RECOMMENDED)\s*:?(?:\*\*|`)?\s*([^\n]+)$/gim,
      (_, list) => {
        for (const token of list.split(/[\s,;`*]+/)) {
          const cleaned = token
            .replace(/^\[?(?:ID:)?/i, "")
            .replace(/\]$/, "")
            .trim();
          if (cleaned) parsedTokens.push(cleaned);
        }
        return "";
      }
    )
    .replace(/\s*\(?\s*\[(?:P\d+|ID:[a-f\d]{6,24})\]\s*\)?/gi, "")
    .trim();

  if (!catalogProducts.length) {
    return { cleanAnswer, recommendedProducts: [] };
  }

  const picked = [];
  const seenIds = new Set();
  const addProduct = (p) => {
    if (!p) return;
    const idStr = String(p._id);
    if (seenIds.has(idStr) || picked.length >= 3) return;
    seenIds.add(idStr);
    picked.push(toRecommendedProductDto(p));
  };

  for (const token of parsedTokens) {
    const pIdxMatch = /^P(\d+)$/i.exec(token);
    if (pIdxMatch) {
      const idx = Number(pIdxMatch[1]) - 1;
      if (idx >= 0 && idx < promptCatalogProducts.length) {
        addProduct(promptCatalogProducts[idx]);
      }
      continue;
    }
    const match = catalogProducts.find((p) => String(p._id) === token);
    if (match) addProduct(match);
  }

  const combinedTerms = expandAgroTerms(`${question} ${cleanAnswer}`);
  const combinedLower = `${question} ${cleanAnswer}`.toLowerCase();

  for (const p of catalogProducts) {
    if (picked.length >= 3) break;
    const enName = (p.Name || "").toLowerCase();
    const guName = (p.Name_gu || "").toLowerCase();
    if (
      (enName.length >= 4 && combinedLower.includes(enName)) ||
      (guName.length >= 3 && combinedLower.includes(guName))
    ) {
      addProduct(p);
    }
  }

  if (picked.length < 3) {
    const specificScored = catalogProducts
      .filter((p) => !seenIds.has(String(p._id)))
      .map((p) => ({
        p,
        score: scoreProductMatch(p, combinedTerms, { excludeGeneric: true }),
      }))
      .filter((entry) => entry.score >= 1)
      .sort((a, b) => b.score - a.score);

    for (const entry of specificScored) {
      if (picked.length >= 3) break;
      addProduct(entry.p);
    }
  }

  // Fallback with generic agro terms (e.g. "best seed", "organic fertilizer")
  if (picked.length < 3) {
    const broadScored = catalogProducts
      .filter((p) => !seenIds.has(String(p._id)))
      .map((p) => ({
        p,
        score: scoreProductMatch(p, combinedTerms, { excludeGeneric: false }),
      }))
      .filter((entry) => entry.score >= 2)
      .sort((a, b) => b.score - a.score);

    for (const entry of broadScored) {
      if (picked.length >= 3) break;
      addProduct(entry.p);
    }
  }

  // If still none and user asked a general store/crop/product question or uploaded a crop photo,
  // suggest top available store picks so relevant product cards still appear.
  const isPureGreeting =
    !hasImage &&
    /^(hi|hello|hey|namaste|kem cho|શું ચાલે|નમસ્તે|હેલો|હાય)[!.\s?]*$/i.test(
      question.trim()
    );
  if (picked.length === 0 && !isPureGreeting) {
    const fallbackPool = (
      promptCatalogProducts.length ? promptCatalogProducts : catalogProducts
    ).filter((p) => Number(p.Stock ?? 0) > 0);
    for (const p of fallbackPool.slice(0, 2)) {
      addProduct(p);
    }
  }

  return { cleanAnswer, recommendedProducts: picked };
};

const LANGUAGE_INSTRUCTIONS = {
  gu: "MAIN PRIORITY: Always respond ONLY in clear, natural, simple Gujarati (ગુજરાતી script) that farmers can easily understand, even if the user writes in English or Romanized Gujarati. Use everyday Gujarati agricultural words and helpful bullet points.",
  en: "Always respond ONLY in clear, simple English that any farmer or customer can easily understand.",
};

const normalizeChatLanguage = (lang) =>
  lang === "en" || lang === "auto" ? lang : "gu";

const ROMAN_GUJARATI_PATTERN =
  /\b(mane|tane|amne|tamne|aapde|kem|che|chhe|nathi|su|shu|kayu|kya|kai|ketla|kaho|batavo|saru|utpadan|tamne|khedut|pak|paak|khatar|biyaran|biyar|dava|rog|pandada|jivat|magfali|kapas|ghau|chokha|bhav|karse|thay|thase|karvu|karay|aavse|joye|joia|aapo|samjav|lagyu|nakhu|vaavani)\b/i;

const detectQuestionLanguage = (question = "", fallback = "gu") => {
  const trimmed = String(question || "").trim();
  if (!trimmed) {
    return fallback === "en" ? "en" : "gu";
  }
  if (/[\u0A80-\u0AFF\u0900-\u097F]/.test(trimmed)) {
    return "gu";
  }
  if (ROMAN_GUJARATI_PATTERN.test(trimmed)) {
    return "gu";
  }
  if (/[a-zA-Z]{2,}/.test(trimmed)) {
    return "en";
  }
  return fallback === "en" ? "en" : "gu";
};

const buildSystemPrompt = (
  language,
  role,
  { hasImage = false, catalogSnippet = "" } = {}
) => {
  const normalizedLang = normalizeChatLanguage(language);
  const langRule = LANGUAGE_INSTRUCTIONS[normalizedLang];
  const roleContext =
    role === "Admin"
      ? "You are assisting the store administrator of Shree Ganesh Agro with product descriptions, customer offers, inventory planning, and agricultural product advice."
      : "You are assisting a customer or farmer shopping at Shree Ganesh Agro (seeds, grains, pulses, fertilizers, and crop care solutions). Give practical, friendly, easy-to-follow guidance.";

  const visionInstructions = hasImage
    ? [
        "The user has uploaded a photo of their crop/plant.",
        "Examine the leaves, stem, spots, discoloration, wilting, fungus, or insects visible in the photo.",
        "If the image is blurry or does not show a plant/crop, politely tell the user and ask for a clearer close-up daylight photo of the affected leaf or stem.",
        "Structure your response clearly using simple farmer-friendly bullet points covering:",
        "1) Crop & Visible Symptoms",
        "2) Probable Cause (disease, pest, or nutrient deficiency)",
        "3) Step-by-Step Solution & Treatment (practical organic/home care + safe recommended agricultural treatment and dosage precautions)",
        "4) Prevention Tips for the future.",
      ].join(" ")
    : "";

  const catalogInstruction = catalogSnippet
    ? [
        "STORE CATALOG (Shree Ganesh Agro):",
        catalogSnippet,
        "RECOMMENDATION RULE: Whenever relevant to the user's crop, problem, or question (or if they ask for store products), actively suggest 1 to 3 matching In-Stock products from this catalog by their exact store name and price in natural prose (never mention [P1]/[P2] tags in the prose). Then on the VERY LAST LINE by itself, write `PRODUCTS: P1, P2` with the matching item codes from the list above (or omit that line only for pure greetings).",
      ].join("\n")
    : "";

  const brevityInstruction = hasImage
    ? ""
    : "Give a complete, concise reply (around 90-130 words in 3-4 short bullet points) so farmers can read it easily.";

  return [
    "You are the helpful agronomist & store assistant for Shree Ganesh Agro (an Indian agricultural store).",
    roleContext,
    visionInstructions,
    catalogInstruction,
    brevityInstruction,
    langRule,
  ]
    .filter(Boolean)
    .join(" ");
};

const callOllamaChat = async ({
  model,
  systemPrompt,
  historyWindow,
  userPromptForModel,
  hasImage,
  imageBase64,
}) => {
  const ollamaMessages = [
    {
      role: "system",
      content: systemPrompt,
    },
    ...historyWindow.map((message, index) => {
      const isCurrentUserTurn =
        index === historyWindow.length - 1 && message.role === "user";
      const msgContent = isCurrentUserTurn
        ? userPromptForModel
        : message.content ||
          (message.imageUrl ? "[User shared a crop photo for analysis]" : "");
      return {
        role: message.role,
        content: msgContent,
        ...(isCurrentUserTurn && hasImage && imageBase64
          ? { images: [imageBase64] }
          : {}),
      };
    }),
  ];

  const ollamaResponse = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(
      hasImage ? OLLAMA_VISION_TIMEOUT_MS : OLLAMA_TIMEOUT_MS
    ),
    body: JSON.stringify({
      model,
      stream: false,
      keep_alive: "15m",
      options: {
        num_predict: hasImage
          ? OLLAMA_VISION_NUM_PREDICT
          : OLLAMA_TEXT_NUM_PREDICT,
        temperature: 0.35,
      },
      messages: ollamaMessages,
    }),
  });

  if (!ollamaResponse.ok) {
    const details = await ollamaResponse.text();
    console.error("Ollama error:", details);
    const err = new Error("The AI assistant is not available right now.");
    err.statusCode = 502;
    throw err;
  }

  const aiData = await ollamaResponse.json();
  return aiData.message?.content?.trim() || "";
};

const buildCatalogFallbackAnswer = ({
  language,
  question,
  catalogProducts,
}) => {
  const queryTerms = expandAgroTerms(question);
  const matched = catalogProducts
    .map((p) => ({ p, score: scoreProductMatch(p, queryTerms) }))
    .filter((entry) => entry.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => entry.p);

  if (matched.length === 0) return "";

  if (language === "gu") {
    const lines = matched.map(
      (p) =>
        `• **${p.Name_gu || p.Name}** (${p.Name}) — ₹${p.Price} / ${p.Unit_gu || p.Unit}`
    );
    return [
      "શ્રી ગણેશ એગ્રો સ્ટોરમાં તમારા પ્રશ્ન મુજબ નીચેની ઉપયોગી પ્રોડક્ટ્સ ઉપલબ્ધ છે:",
      "",
      ...lines,
      "",
      "વધુ માહિતી માટે નીચે આપેલ પ્રોડક્ટ કાર્ડ પર ક્લિક કરો અથવા અમારા સ્ટોરનો સંપર્ક કરો.",
    ].join("\n");
  }

  const lines = matched.map(
    (p) => `• **${p.Name}** — ₹${p.Price} / ${p.Unit}`
  );
  return [
    "Here are the matching products currently available at Shree Ganesh Agro:",
    "",
    ...lines,
    "",
    "Click any product card below to view full details, specifications, and pricing.",
  ].join("\n");
};

const callGeminiChat = async ({
  systemPrompt,
  historyMessages,
  imageBase64,
  imageMimeType,
  userPromptText,
}) => {
  const contents = historyMessages.map((msg, idx) => {
    const isLast = idx === historyMessages.length - 1;
    const parts = [];
    if (isLast && imageBase64) {
      parts.push({
        inlineData: {
          mimeType: imageMimeType || "image/jpeg",
          data: imageBase64,
        },
      });
    }
    const text = isLast ? userPromptText : msg.content;
    if (text) {
      parts.push({ text });
    }
    return {
      role: msg.role === "assistant" ? "model" : "user",
      parts,
    };
  });

  const modelsToTry = [
    ...new Set(
      [
        GEMINI_MODEL,
        "gemini-3.1-flash-lite",
        "gemini-3.5-flash-lite",
        "gemini-3-flash-preview",
        "gemini-flash-lite-latest",
      ].filter(Boolean)
    ),
  ];

  let response = null;
  let lastErrorText = "";

  for (const modelName of modelsToTry) {
    try {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": GEMINI_API_KEY,
          },
          signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemPrompt }],
            },
            contents,
            generationConfig: {
              temperature: 0.4,
              maxOutputTokens: 1500,
            },
          }),
        }
      );
    } catch (fetchErr) {
      response = null;
      lastErrorText = fetchErr?.message || "Gemini request timed out.";
      continue;
    }

    if (response.ok) break;

    lastErrorText = await response.text();
    if (![404, 429, 500, 502, 503, 504].includes(response.status)) break;
  }

  if (!response?.ok) {
    console.error("Gemini error:", lastErrorText);
    const err = new Error("Gemini AI request failed.");
    err.statusCode = 502;
    throw err;
  }

  const data = await response.json();
  const parts = data?.candidates?.[0]?.content?.parts ?? [];
  return parts
    .map((p) => p?.text || "")
    .join("")
    .trim();
};

const VISION_MISSING_MESSAGES = {
  gu: "પાકના ફોટાની તપાસ કરવા માટે Vision AI મોડેલ જરૂરી છે. કૃપા કરીને સર્વર પર `ollama pull gemma3:4b` ચલાવો અથવા backend `.env` માં મફત `GEMINI_API_KEY` ઉમેરો.",
  en: "Crop photo analysis requires a Vision AI model. Run `ollama pull gemma3:4b` on the server or add a free `GEMINI_API_KEY` in backend `.env`.",
};

export const sendMessage = async (req, res) => {
  let imagePublicId = "";
  try {
    const userId = req.user?._id;
    const rawBody = req.body && typeof req.body === "object" ? req.body : {};
    const question =
      typeof rawBody.question === "string" ? rawBody.question : "";
    const chatId =
      typeof rawBody.chatId === "string" ? rawBody.chatId : undefined;
    const requestedLanguage = normalizeChatLanguage(rawBody.language);
    const fallbackLanguage = rawBody.fallbackLanguage === "en" ? "en" : "gu";
    const uploadedFile = req.file || null;
    const trimmedQuestion = question.trim();
    const language =
      requestedLanguage === "auto"
        ? detectQuestionLanguage(trimmedQuestion, fallbackLanguage)
        : requestedLanguage;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please login first.",
      });
    }

    if (!trimmedQuestion && !uploadedFile) {
      return res.status(400).json({
        success: false,
        message: "Please enter a question or upload a crop photo.",
      });
    }

    if (trimmedQuestion.length > MAX_QUESTION_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Question must be ${MAX_QUESTION_LENGTH} characters or less.`,
      });
    }

    let chat;
    const defaultTitle = trimmedQuestion
      ? trimmedQuestion.slice(0, 60)
      : language === "gu"
        ? "પાક ફોટો તપાસ"
        : "Crop Photo Diagnosis";

    if (chatId) {
      if (!mongoose.isValidObjectId(chatId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid chat ID.",
        });
      }

      chat = await Chat.findOne({ _id: chatId, userId });

      if (!chat) {
        return res.status(404).json({
          success: false,
          message: "Chat not found.",
        });
      }
    } else {
      chat = new Chat({
        userId,
        title: defaultTitle,
        messages: [],
      });
    }

    if (chat.messages.length + 2 > MAX_MESSAGES_PER_CHAT) {
      return res.status(409).json({
        success: false,
        message: "This conversation is too long. Please start a new chat.",
      });
    }

    const hasImage = Boolean(uploadedFile);
    let ollamaVisionModel = null;

    if (hasImage && !GEMINI_API_KEY) {
      ollamaVisionModel = await resolveOllamaVisionModel();
      if (!ollamaVisionModel) {
        return res.status(503).json({
          success: false,
          message:
            VISION_MISSING_MESSAGES[language] ?? VISION_MISSING_MESSAGES.en,
        });
      }
    }

    let imageUrl = "";
    let imageBase64 = "";

    if (uploadedFile) {
      imageBase64 = uploadedFile.buffer.toString("base64");
      if (isCloudinaryConfigured()) {
        try {
          const [stored] = await uploadImages(
            [uploadedFile],
            "shree-ganesh-agro/chat-crops"
          );
          if (stored) {
            imageUrl = stored.url;
            imagePublicId = stored.public_id;
          }
        } catch (uploadError) {
          console.error(
            "Chat crop image Cloudinary upload error (continuing analysis):",
            uploadError.message
          );
        }
      }
      if (!imageUrl && imageBase64 && imageBase64.length < 700_000) {
        imageUrl = `data:${uploadedFile.mimetype || "image/jpeg"};base64,${imageBase64}`;
      }
    }

    chat.messages.push({
      role: "user",
      content: trimmedQuestion,
      imageUrl,
      imagePublicId,
    });

    const userPromptForModel =
      trimmedQuestion ||
      "Please analyze this crop photo, identify the crop and visible problem/disease/pest, and provide clear solutions and preventive care.";

    const allCatalogProducts = await getStoreCatalogProducts();
    const promptLimit = GEMINI_API_KEY
      ? MAX_PROMPT_CATALOG_ITEMS_GEMINI
      : MAX_PROMPT_CATALOG_ITEMS_OLLAMA;
    const promptCatalogProducts = selectRelevantCatalogProducts(
      allCatalogProducts,
      trimmedQuestion,
      hasImage,
      promptLimit
    );
    const catalogSnippet = formatCatalogSnippet(promptCatalogProducts);

    const systemPrompt = buildSystemPrompt(language, req.user?.Role, {
      hasImage,
      catalogSnippet,
    });
    const historyWindow = chat.messages.slice(-HISTORY_WINDOW);

    let answer = "";
    let providerError = null;

    if (GEMINI_API_KEY) {
      try {
        answer = await callGeminiChat({
          systemPrompt,
          historyMessages: historyWindow,
          imageBase64: hasImage ? imageBase64 : undefined,
          imageMimeType: uploadedFile?.mimetype,
          userPromptText: userPromptForModel,
        });
      } catch (err) {
        providerError = err;
        console.error("Gemini request failed, attempting local Ollama:", err.message);
      }
    }

    if (!answer) {
      try {
        const modelToUse = hasImage
          ? ollamaVisionModel || (await resolveOllamaVisionModel())
          : await resolveOllamaTextModel(language);

        if (modelToUse) {
          answer = await callOllamaChat({
            model: modelToUse,
            systemPrompt,
            historyWindow,
            userPromptForModel,
            hasImage,
            imageBase64,
          });
          providerError = null;
        }
      } catch (err) {
        providerError = err;
      }
    }

    if (!answer && !hasImage && allCatalogProducts.length > 0) {
      answer = buildCatalogFallbackAnswer({
        language,
        question: trimmedQuestion,
        catalogProducts: allCatalogProducts,
      });
    }

    if (!answer) {
      if (providerError) throw providerError;
      if (imagePublicId) {
        await deleteImages([imagePublicId]);
      }
      return res.status(502).json({
        success: false,
        message: "AI returned an empty response.",
      });
    }

    const { cleanAnswer, recommendedProducts } = extractRecommendedProducts({
      rawAnswer: answer,
      question: trimmedQuestion,
      catalogProducts: allCatalogProducts,
      promptCatalogProducts,
      hasImage,
    });

    const finalAnswer = cleanAnswer || answer;

    chat.messages.push({
      role: "assistant",
      content: finalAnswer,
      recommendedProducts,
    });

    await chat.save();

    return res.status(200).json({
      success: true,
      chatId: chat._id,
      title: chat.title,
      answer: finalAnswer,
      imageUrl,
      recommendedProducts,
      chat,
    });
  } catch (error) {
    if (imagePublicId) {
      await deleteImages([imagePublicId]).catch(() => {});
    }

    if (error?.statusCode === 502) {
      return res.status(502).json({
        success: false,
        message: "The AI assistant is not available right now.",
      });
    }

    if (error?.name === "TimeoutError") {
      return res.status(504).json({
        success: false,
        message: "The AI took too long to answer. Please try again.",
      });
    }

    if (
      error?.cause?.code === "ECONNREFUSED" ||
      error?.message === "fetch failed"
    ) {
      return res.status(503).json({
        success: false,
        message: "The AI assistant is not available right now.",
      });
    }

    console.error("Send chat error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to process chat message.",
    });
  }
};

export const getChatHistory = async (req, res) => {
  try {
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please login first.",
      });
    }

    const chats = await Chat.find({ userId })
      .select("title updatedAt")
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    return res.status(200).json({ success: true, chats });
  } catch (error) {
    console.error("Chat history error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load chat history.",
    });
  }
};

export const deleteChat = async (req, res) => {
  try {
    const userId = req.user?._id;
    const { chatId } = req.params;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please login first.",
      });
    }

    if (!mongoose.isValidObjectId(chatId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid chat ID.",
      });
    }

    const deletedChat = await Chat.findOneAndDelete({
      _id: chatId,
      userId,
    });

    if (!deletedChat) {
      return res.status(404).json({
        success: false,
        message: "Chat not found.",
      });
    }

    const publicIds = (deletedChat.messages ?? [])
      .map((msg) => msg.imagePublicId)
      .filter(Boolean);
    if (publicIds.length > 0) {
      await deleteImages(publicIds);
    }

    return res.status(200).json({
      success: true,
      message: "Chat deleted successfully.",
      chatId,
    });
  } catch (error) {
    console.error("Delete chat error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete chat.",
    });
  }
};

export const getChatById = async (req, res) => {
  try {
    const userId = req.user?._id;
    const { chatId } = req.params;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please login first.",
      });
    }

    if (!mongoose.isValidObjectId(chatId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid chat ID.",
      });
    }

    const chat = await Chat.findOne({
      _id: chatId,
      userId,
    }).lean();

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: "Chat not found.",
      });
    }

    return res.status(200).json({ success: true, ...chat });
  } catch (error) {
    console.error("Load chat error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load conversation.",
    });
  }
};
