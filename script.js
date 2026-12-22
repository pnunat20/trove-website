const sheetURL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vSXxxanvdsuF_vjCGQjki2TSbsrCbxX_-c3iPgJuCvudgP-j4mXsvSxUK2RtdeVQwQ9PigUtQlEstLF/pub?output=csv";
const FORM_URL = "https://docs.google.com/forms/d/e/1FAIpQLSdxOJOTQD4HIleqi6Saezly0iWhGex-7s-fBNA3MXOrkrtYJw/viewform";

function normalizeTitle(s){
  if(!s && s !== 0) return '';
  return s.toString().toLowerCase().replace(/[:'"\u2019]/g,'')
    .replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
}

function parseCSV(text){
  const rows=[]; let cur='', row=[], inQuotes=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i], nxt=text[i+1];
    if(ch==='"'){
      if(inQuotes&&nxt==='"'){cur+='"'; i++;}
      else inQuotes=!inQuotes;
    } else if(ch===','&&!inQuotes){
      row.push(cur); cur='';
    } else if((ch==='\n'||ch==='\r')&&!inQuotes){
      row.push(cur);
      if(!(row.length===1&&row[0]==='')) rows.push(row);
      row=[]; cur='';
    } else cur+=ch;
  }
  if(cur!==''||row.length>0){ row.push(cur); rows.push(row); }
  return rows;
}

// ===== YOUR GAME LIST =====
// Replace the next line with your whole "const games = { ... };" block from your old script.js.
const games = {};
// ===== END OF GAME LIST =====

let statusData = {};

async function loadStatus() {
  try {
    const res = await fetch(sheetURL + "&_=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const rows = parseCSV(await res.text());
    const headers = (rows.shift() || []).map(h => h.trim());
    const escapeHTML = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const fromSheet = {};
    statusData = {};

    rows.forEach((r, n) => {
      const o = {};
      headers.forEach((h, i) => o[h] = (r[i] || "").trim());
      const title = o["Title"];
      if (!title) return;

      const t = normalizeTitle(title);
      const key = Object.keys(games).find(k => normalizeTitle(games[k].title) === t) ||
                  Object.keys(games).find(k => normalizeTitle(games[k].title).startsWith(t + " "));
      const g = key ? games[key] : {
        category: "Category 1", players: "", playtime: "", description: "",
        includes: [], copies: 1, donor: "", images: []
      };

      const set = (field, value) => { if (value) g[field] = value; };
      set("title", title);
      set("category", o["Category"]);
      set("players", o["Players"]);
      set("playtime", o["Playtime"]);
      set("description", o["Game Description"]);
      set("copies", o["Copies"] && parseInt(o["Copies"], 10));
      set("donor", o["Donor"]);
      set("link", /^https?:\/\//.test(o["Borrowing Link"]) && o["Borrowing Link"]);

      const items = (o["Components Checklist"] || "").split(/\r?\n/)
        .map(s => s.replace(/^[\s☑☐•-]+/, "").trim()).filter(Boolean).map(escapeHTML);
      if (items.length) g.includes = items;

      const images = (o["Game images"] || "").split(/\s+/).filter(u => /^https?:\/\//.test(u));
      if (images.length) g.images = images;

      fromSheet[key || "sheet-" + n] = g;
      statusData[normalizeTitle(g.title)] = (o["Status"] || "Available").toLowerCase();
    });

    // The sheet decides which games are listed, and in what order
    if (Object.keys(fromSheet).length) {
      Object.keys(games).forEach(k => delete games[k]);
      Object.assign(games, fromSheet);
    }
  } catch (error) {
    console.error("Error loading the sheet:", error);
  }
  renderAll();
}

function renderAll(){
  document.querySelectorAll('.game-grid').forEach(g => g.innerHTML = '');
  for (let k in games) {
    const g = games[k];
    renderCard(g, statusData[normalizeTitle(g.title)] || "available");
  }
}

function renderCard(g, stat) {
  const grid = document.getElementById("grid-" + g.category.toLowerCase().replace(/\s+/g, '-'));
  if (!grid) return;
  const d = document.createElement("div");
  d.className = "card";
  d.onclick = () => showDetails(g, stat);
  const imgSrc = (g.images && g.images.length)
    ? g.images[0]
    : "https://via.placeholder.com/300x140?text=" + encodeURIComponent(g.title);
  d.innerHTML = `
    <img src="${imgSrc}" alt="${g.title}" class="card-img">
    <h4>${g.title}</h4>
    <p>${g.players}</p>
    <p>${g.playtime}</p>
    <p class="status ${stat}">${stat.toUpperCase()}</p>
  `;
  grid.appendChild(d);
}

const $ = id => document.getElementById(id);

function showDetails(g, stat){
  ["hero","guidelinesSection","howToBorrowSection"].forEach(id => $(id).style.display="none");
  document.querySelectorAll(".section").forEach(s=>s.style.display="none");
  $("detailsCategory").innerText=g.category;
  $("detailsTitle").innerText=g.title;
  $("detailsPlayers").innerText=g.players;
  $("detailsPlaytime").innerText=g.playtime;
  $("detailsStatus").innerText=stat.toUpperCase();
  $("detailsStatus").className="status "+stat;
  $("detailsCopies").innerText=g.copies;
  $("detailsDonor").innerText=g.donor;
  $("detailsIncludes").innerHTML=g.includes.map(i=>`<li>${i}</li>`).join("");
  $("detailsDesc").innerText=g.description;
  document.querySelector("#detailsView .reserve-btn").onclick = () => window.open(g.link || FORM_URL, "_blank");
  const thumbs=$("thumbs"), main=$("mainImg");
  thumbs.innerHTML="";
  main.src = g.images.length ? g.images[0] : "https://via.placeholder.com/300x300?text="+encodeURIComponent(g.title);
  g.images.forEach(src=>{
    const im=document.createElement("img");
    im.src=src; im.onclick=()=>{main.src=src};
    thumbs.appendChild(im);
  });
  $("detailsView").classList.add("active");
  $("detailsView").setAttribute("aria-hidden","false");
}

function hideDetails(){
  $("detailsView").classList.remove("active");
  $("detailsView").setAttribute("aria-hidden","true");
  $("hero").style.display="block";
  document.querySelectorAll(".section").forEach(s=>s.style.display="block");
}

function showPage(active){
  ["hero","guidelinesSection","howToBorrowSection","faqSection"]
    .forEach(id => $(id).style.display = id===active ? "block" : "none");
  document.querySelectorAll(".section").forEach(s=>s.style.display = active==="hero" ? "block" : "none");
  $("detailsView").classList.remove("active");
}
function showHero(){ showPage("hero"); }
function showGuidelines(){ showPage("guidelinesSection"); }
function showHowToBorrow(){ showPage("howToBorrowSection"); }
function showFAQ(){ showPage("faqSection"); }
function goToCollection(id){ showHero(); $(id).scrollIntoView({behavior:"smooth"}); }

// Accordion behavior
document.addEventListener("click", function(e) {
  if (!e.target.classList.contains("accordion")) return;
  e.target.classList.toggle("active");
  const panel = e.target.nextElementSibling;
  panel.style.maxHeight = panel.style.maxHeight ? null : panel.scrollHeight + "px";
});

loadStatus();

// Toggle this to true when under renovation
const SITE_UNAVAILABLE = false;
window.addEventListener("DOMContentLoaded", () => {
  if (SITE_UNAVAILABLE) $("maintenanceModal").style.display = "block";
});
function closeMaintenance() { $("maintenanceModal").style.display = "none"; }

$('eligibilityIcon').src="https://i.imgur.com/8Ojhue6.png";
$('memberPerkIcon').src="https://i.imgur.com/t7soEjL.png";
