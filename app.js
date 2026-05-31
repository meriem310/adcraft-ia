// =============================================
//  AdCraft IA — app.js
//  Powered by Groq API (Gratuit)
// =============================================

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_API_KEY = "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";
const MODEL        = "llama-3.3-70b-versatile";

// -------- Type cards toggle --------
document.querySelectorAll(".type-card").forEach(card => {
  card.addEventListener("click", () => {
    card.classList.toggle("active");
    const cb = card.querySelector("input[type=checkbox]");
    cb.checked = !cb.checked;
  });
});

function getSelectedTypes() {
  return [...document.querySelectorAll(".type-card.active")].map(c => c.dataset.type);
}

const TYPE_META = {
  slogan:             { label: "Slogan",           icon: "💬" },
  post_instagram:     { label: "Post Instagram",   icon: "📸" },
  email:              { label: "Email Marketing",  icon: "📧" },
  pub_google:         { label: "Annonce Google",   icon: "🔍" },
  post_linkedin:      { label: "Post LinkedIn",    icon: "💼" },
  description_produit:{ label: "Fiche Produit",    icon: "📝" },
};

function buildPrompt(productName, sector, desc, target, tone, types) {
  const labels = {
    slogan:              "Un slogan accrocheur (max 12 mots)",
    post_instagram:      "Un post Instagram complet avec emojis et hashtags",
    email:               "Un email marketing avec objet et corps du mail",
    pub_google:          "Une annonce Google Ads titre + description",
    post_linkedin:       "Un post LinkedIn professionnel",
    description_produit: "Une fiche produit pour e-commerce",
  };
  const typesRequested = types.map(t => `- ${t}: ${labels[t]}`).join("\n");

  return `Tu es un expert en marketing digital. Génère du contenu marketing en français.

Produit : ${productName}
Secteur : ${sector}
Description : ${desc || "Non fournie"}
Cible : ${target || "Grand public"}
Ton : ${tone}

Génère ces contenus :
${typesRequested}

IMPORTANT : Réponds UNIQUEMENT avec un JSON valide, sans markdown, sans backticks, sans texte avant ou après.
Exemple de format attendu :
{"slogan":"texte ici","post_instagram":"texte ici"}

N'inclus que les clés demandées.`;
}

async function generateContent() {
  const productName = document.getElementById("product-name").value.trim();
  const sector      = document.getElementById("sector").value;
  const desc        = document.getElementById("product-desc").value.trim();
  const target      = document.getElementById("target").value.trim();
  const tone        = document.getElementById("tone").value;
  const types       = getSelectedTypes();

  if (!productName) { showError("⚠️ Veuillez entrer le nom de votre produit."); return; }
  if (types.length === 0) { showError("⚠️ Sélectionnez au moins un type de contenu."); return; }

  hideError(); hideResults();
  showLoader("L'IA rédige vos contenus marketing...");

  try {
    const response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + GROQ_API_KEY
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1500,
        temperature: 0.7,
        messages: [
          {
            role: "system",
            content: "Tu es un expert marketing. Tu réponds TOUJOURS uniquement avec un objet JSON valide, rien d'autre."
          },
          {
            role: "user",
            content: buildPrompt(productName, sector, desc, target, tone, types)
          }
        ]
      })
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || "Erreur HTTP " + response.status);
    }

    const data = await response.json();
    let raw = data.choices[0].message.content;

    // Nettoyer la réponse
    if (typeof raw !== "string") raw = JSON.stringify(raw);
    raw = raw.trim();
    raw = raw.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "");

    // Extraire le JSON si entouré de texte
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("Format de réponse invalide. Réessayez.");
    
    const result = JSON.parse(jsonMatch[0]);

    hideLoader();
    displayResults(result, types);

  } catch (err) {
    hideLoader();
    showError("❌ " + err.message);
  }
}

function displayResults(data, types) {
  const grid = document.getElementById("results-grid");
  grid.innerHTML = "";

  types.forEach(type => {
    const value = data[type];
    if (!value) return;

    // S'assurer que c'est toujours une string
    const content = typeof value === "string" ? value : JSON.stringify(value);
    const meta = TYPE_META[type] || { label: type, icon: "📄" };

    const card = document.createElement("div");
    card.className = "result-card";
    card.dataset.content = content;
    card.innerHTML =
      '<div class="card-label"><span>' + meta.icon + '</span> ' + meta.label + '</div>' +
      '<div class="card-content">' + escapeHtml(content) + '</div>' +
      '<button class="card-copy" onclick="copyCard(this)">📋 Copier</button>';
    grid.appendChild(card);
  });

  document.getElementById("results-section").style.display = "block";
  document.getElementById("results-section").scrollIntoView({ behavior: "smooth", block: "start" });
}

function escapeHtml(str) {
  if (typeof str !== "string") str = String(str);
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function copyCard(btn) {
  const content = btn.closest(".result-card").dataset.content;
  navigator.clipboard.writeText(content).then(() => {
    btn.textContent = "✅ Copié !";
    btn.classList.add("copied");
    setTimeout(() => { btn.textContent = "📋 Copier"; btn.classList.remove("copied"); }, 2000);
  });
}

function copyAll() {
  const cards = [...document.querySelectorAll(".result-card")];
  const allText = cards.map(c => {
    const label = c.querySelector(".card-label").textContent.trim();
    return "=== " + label + " ===\n" + c.dataset.content;
  }).join("\n\n");
  navigator.clipboard.writeText(allText).then(() => {
    const btn = document.querySelector(".results-actions .btn-sm");
    btn.textContent = "✅ Tout copié !";
    setTimeout(() => { btn.textContent = "📋 Tout copier"; }, 2000);
  });
}

function resetApp() { hideResults(); window.scrollTo({ top: 0, behavior: "smooth" }); }
function showLoader(msg) { document.getElementById("loader-msg").textContent = msg; document.getElementById("loader").style.display = "block"; document.getElementById("generate-btn").disabled = true; }
function hideLoader() { document.getElementById("loader").style.display = "none"; document.getElementById("generate-btn").disabled = false; }
function showError(msg) { const el = document.getElementById("error-box"); el.textContent = msg; el.style.display = "block"; }
function hideError() { document.getElementById("error-box").style.display = "none"; }
function hideResults() { document.getElementById("results-section").style.display = "none"; }
