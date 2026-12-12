const flashcard = document.getElementById("flashcard");
const cardText = document.getElementById("cardText");
const category = document.getElementById("category");
const questionNumber = document.getElementById("questionNumber");
const hint = document.getElementById("hint");
const positionLabel = document.getElementById("positionLabel");
const percentLabel = document.getElementById("percentLabel");
const progressBar = document.getElementById("progressBar");

let deck = [];
let current = 0;
let showingAnswer = false;
let known = new Set(JSON.parse(localStorage.getItem("citizenshipKnown") || "[]"));
let autoSpeak = localStorage.getItem("citizenshipAutoSpeak") === "true";

async function loadCards() {
  try {
    const response = await fetch("cards.json");
    if (!response.ok) throw new Error(`Could not load cards (${response.status})`);
    const cardData = await response.json();
    deck = cardData.map((card, index) => ({
      category: card[0],
      question: card[1],
      answer: card[2],
      index
    }));
    render();
  } catch (error) {
    cardText.textContent = "Unable to load the study cards.";
    hint.textContent = error.message;
  }
}

function render() {
  if (!deck.length) return;
  stopSpeaking();
  const card = deck[current];
  showingAnswer = false;
  flashcard.classList.remove("answer");
  category.textContent = card.category;
  questionNumber.textContent = `${card.index + 1} / ${deck.length}`;
  cardText.textContent = card.question;
  hint.textContent = "Tap to reveal answer";
  positionLabel.textContent = `Card ${current + 1} of ${deck.length}`;
  const percent = deck.length ? Math.round((known.size / deck.length) * 100) : 0;
  percentLabel.textContent = `${percent}% learned`;
  progressBar.style.width = `${percent}%`;
  document.getElementById("gotItBtn").textContent = known.has(card.index) ? "Got it ✓" : "I got it";
  updateAutoSpeakButton();
  if (autoSpeak) speak(card.question);
}

function reveal() {
  const card = deck[current];
  showingAnswer = !showingAnswer;
  flashcard.classList.toggle("answer", showingAnswer);
  cardText.textContent = showingAnswer ? card.answer : card.question;
  hint.textContent = showingAnswer ? "Tap to see question" : "Tap to reveal answer";
  if (autoSpeak || showingAnswer) {
    speak(showingAnswer ? card.answer : card.question);
  }
}

function next() { current = (current + 1) % deck.length; render(); }
function prev() { current = (current - 1 + deck.length) % deck.length; render(); }

function stopSpeaking() {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  document.getElementById("speakBtn")?.classList.remove("speaking");
}

function naturalText(text) {
  return text
    .replace(/\bU\.S\.\b/g, "United States")
    .replace(/\bD\.C\.\b/g, "District of Columbia")
    .replace(/\bJ\.R\.\b/g, "junior")
    .replace(/\bSr\.\b/g, "senior")
    .replace(/\bSt\./g, "Saint")
    .replace(/;/g, ",")
    .replace(/—/g, ",")
    .replace(/\s+/g, " ")
    .trim();
}

function chooseNaturalVoice() {
  const voices = window.speechSynthesis?.getVoices() || [];
  const englishVoices = voices.filter(voice =>
    voice.lang.toLowerCase().startsWith("en-us") ||
    voice.lang.toLowerCase().startsWith("en-gb") ||
    voice.lang.toLowerCase().startsWith("en")
  );

  const qualityNames = ["Siri", "Enhanced", "Premium", "Natural", "Ava", "Samantha", "Serena", "Karen", "Moira", "Nicky", "Zira", "Aria", "Jenny", "Daniel", "Google US English"];

  return englishVoices.sort((a, b) => {
    const aName = a.name.toLowerCase();
    const bName = b.name.toLowerCase();
    const aScore = qualityNames.findIndex(name => aName.includes(name.toLowerCase()));
    const bScore = qualityNames.findIndex(name => bName.includes(name.toLowerCase()));
    const aRank = aScore === -1 ? qualityNames.length : aScore;
    const bRank = bScore === -1 ? qualityNames.length : bScore;

    if (aRank !== bRank) return aRank - bRank;
    if (a.localService !== b.localService) return a.localService ? -1 : 1;
    return a.name.localeCompare(b.name);
  })[0] || null;
}

function speak(text) {
  if (!("speechSynthesis" in window) || !text) return;
  stopSpeaking();

  const utterance = new SpeechSynthesisUtterance(naturalText(text));
  utterance.lang = "en-US";
  utterance.rate = 0.78;
  utterance.pitch = 1.02;
  utterance.volume = 1;

  const voice = chooseNaturalVoice();
  if (voice) utterance.voice = voice;

  const speakButton = document.getElementById("speakBtn");
  utterance.onstart = () => speakButton?.classList.add("speaking");
  utterance.onend = () => speakButton?.classList.remove("speaking");
  utterance.onerror = () => speakButton?.classList.remove("speaking");
  window.speechSynthesis.speak(utterance);
}

function updateAutoSpeakButton() {
  const button = document.getElementById("autoSpeakBtn");
  button.textContent = autoSpeak ? "Auto: On" : "Auto: Off";
  button.setAttribute("aria-pressed", String(autoSpeak));
}

flashcard.addEventListener("click", reveal);
document.getElementById("nextBtn").addEventListener("click", next);
document.getElementById("prevBtn").addEventListener("click", prev);
document.getElementById("gotItBtn").addEventListener("click", () => {
  const card = deck[current];
  if (known.has(card.index)) known.delete(card.index);
  else known.add(card.index);
  localStorage.setItem("citizenshipKnown", JSON.stringify([...known]));
  render();
  setTimeout(next, 220);
});
document.getElementById("shuffleBtn").addEventListener("click", () => {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  current = 0;
  render();
});
document.getElementById("resetBtn").addEventListener("click", () => {
  known.clear();
  stopSpeaking();
  localStorage.removeItem("citizenshipKnown");
  render();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "ArrowRight") next();
  if (event.key === "ArrowLeft") prev();
  if (event.key === "v" || event.key === "V") {
    const card = deck[current];
    if (card) speak(showingAnswer ? card.answer : card.question);
  }
  if (event.target === document.body && (event.key === " " || event.key === "Enter")) {
    event.preventDefault();
    reveal();
  }
});
document.getElementById("speakBtn").addEventListener("click", (event) => {
  event.stopPropagation();
  if (!deck.length) return;
  const card = deck[current];
  speak(showingAnswer ? card.answer : card.question);
});

flashcard.addEventListener("keydown", (event) => {
  if (event.target === flashcard && (event.key === " " || event.key === "Enter")) {
    event.preventDefault();
    reveal();
  }
});

document.getElementById("autoSpeakBtn").addEventListener("click", () => {
  autoSpeak = !autoSpeak;
  localStorage.setItem("citizenshipAutoSpeak", String(autoSpeak));
  updateAutoSpeakButton();
  if (autoSpeak && deck.length) {
    const card = deck[current];
    speak(showingAnswer ? card.answer : card.question);
  } else {
    stopSpeaking();
  }
});

// Load the deck and initialize the auto-read control.
loadCards();
updateAutoSpeakButton();
