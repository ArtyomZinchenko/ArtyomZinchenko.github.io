"use strict";

// Renders each monitor's studies.json as a searchable list grouped by year.
const byId = id => document.getElementById(id);
const status = byId("monitor-status");
const list = byId("monitor-list");
const search = byId("monitor-search");
const topic = byId("monitor-topic");
const sort = byId("monitor-sort");
const count = byId("monitor-count");
const includeTec = byId("monitor-include-tec");
let studies = [];
let updatedLabel = "";

fetch("studies.json")
  .then(response => {
    if (!response.ok) throw new Error(response.status);
    return response.json();
  })
  .then(data => {
    studies = data.studies;
    const updated = new Date(data.updated + "T00:00:00");
    updatedLabel = updated.toLocaleDateString("en-GB", {day: "numeric", month: "long", year: "numeric"});
    byId("monitor-controls").hidden = false;
    updateFramework();
  })
  .catch(() => { status.textContent = "The list could not be loaded. Please reload the page."; });

function activeStudies() {
  return includeTec && !includeTec.checked
    ? studies.filter(study => study.framework !== "TEC")
    : studies;
}

function updateFramework() {
  const active = activeStudies();
  const selectedTopic = topic.value;
  const tags = new Map();
  for (const study of active) {
    for (const tag of study.tags || []) tags.set(tag, (tags.get(tag) || 0) + 1);
  }
  topic.options.length = 1;
  for (const tag of [...tags.keys()].sort()) topic.add(new Option(tag + " (" + tags.get(tag) + ")", tag));
  topic.value = tags.has(selectedTopic) ? selectedTopic : "";
  const tecCount = active.filter(study => study.framework === "TEC").length;
  const scope = includeTec
    ? (active.length - tecCount) + " BRAC" + (tecCount ? " + " + tecCount + " TEC" : "")
    : active.length;
  status.textContent = scope + " articles · last updated " + updatedLabel;
  render();
}

function render() {
  const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
  const chosen = topic.value;
  const active = activeStudies();
  const shown = active.filter(study =>
    (!chosen || (study.tags || []).includes(chosen)) && words.every(word => study.search.includes(word)));
  if (sort.value === "old") shown.reverse();

  count.textContent = shown.length === active.length
    ? "Showing all " + shown.length + " articles"
    : "Showing " + shown.length + " of " + active.length + " articles";

  const fragment = document.createDocumentFragment();
  let year = null;
  let group = null;
  for (const study of shown) {
    if (study.year !== year) {
      year = study.year;
      const heading = document.createElement("h2");
      heading.className = "monitor-year";
      heading.textContent = year;
      group = document.createElement("ol");
      group.className = "monitor-group";
      fragment.append(heading, group);
    }
    const item = document.createElement("li");
    // The citation HTML is generated and escaped by the build script.
    item.innerHTML = study.apa;
    const labels = study.tags || [];
    if (study.framework === "TEC" || labels.length) {
      const tags = document.createElement("span");
      tags.className = "monitor-tags";
      tags.textContent = (study.framework === "TEC" ? ["TEC", ...labels] : labels).join(" · ");
      item.append(tags);
    }
    group.append(item);
  }
  list.replaceChildren(fragment);
}

for (const control of [search, topic, sort]) control.addEventListener("input", render);
includeTec?.addEventListener("change", updateFramework);
