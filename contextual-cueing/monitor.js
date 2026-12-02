"use strict";

// Renders studies.json (built by the cc-monitor scripts) as a searchable list grouped by year.
const byId = id => document.getElementById(id);
const status = byId("monitor-status");
const list = byId("monitor-list");
const search = byId("monitor-search");
const topic = byId("monitor-topic");
const sort = byId("monitor-sort");
const count = byId("monitor-count");
let studies = [];

fetch("studies.json")
  .then(response => {
    if (!response.ok) throw new Error(response.status);
    return response.json();
  })
  .then(data => {
    studies = data.studies;
    const updated = new Date(data.updated + "T00:00:00");
    status.textContent = data.count + " articles · last updated "
      + updated.toLocaleDateString("en-GB", {day: "numeric", month: "long", year: "numeric"});
    const tags = {};
    for (const study of studies) for (const tag of study.tags || []) tags[tag] = (tags[tag] || 0) + 1;
    for (const tag of Object.keys(tags).sort()) topic.add(new Option(tag + " (" + tags[tag] + ")", tag));
    byId("monitor-controls").hidden = false;
    render();
  })
  .catch(() => { status.textContent = "The list could not be loaded. Please reload the page."; });

function render() {
  const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
  const chosen = topic.value;
  const shown = studies.filter(study =>
    (!chosen || (study.tags || []).includes(chosen)) && words.every(word => study.search.includes(word)));
  if (sort.value === "old") shown.reverse();

  count.textContent = shown.length === studies.length
    ? "Showing all " + shown.length + " articles"
    : "Showing " + shown.length + " of " + studies.length + " articles";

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
    if (study.tags && study.tags.length) {
      const tags = document.createElement("span");
      tags.className = "monitor-tags";
      tags.textContent = study.tags.join(" · ");
      item.append(tags);
    }
    group.append(item);
  }
  list.replaceChildren(fragment);
}

for (const control of [search, topic, sort]) control.addEventListener("input", render);
