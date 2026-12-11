const list = document.getElementById("jobs");
const savedList = document.getElementById("saved-jobs");
const search = document.getElementById("search");
const message = document.getElementById("message");

function jobText(job) {
  return `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month.`;
}

function showEmpty(target, text) {
  const li = document.createElement("li");
  li.className = "empty";
  li.textContent = text;
  target.append(li);
}

async function request(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

async function showJobs(query = "") {
  const jobs = await request(`/api/jobs?q=${encodeURIComponent(query)}`);
  list.replaceChildren();
  if (!jobs.length) showEmpty(list, "No jobs found.");
  for (const job of jobs) {
    const li = document.createElement("li");
    const copy = document.createElement("span");
    copy.className = "job-copy";
    copy.textContent = jobText(job);
    const button = document.createElement("button");
    button.textContent = "Save";
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        await request("/api/saved", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ jobId: job.id })
        });
        message.textContent = "Job saved.";
        await showSavedJobs();
      } catch (error) {
        message.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    });
    li.append(copy, button);
    list.append(li);
  }
}

async function showSavedJobs() {
  const jobs = await request("/api/saved");
  savedList.replaceChildren();
  if (!jobs.length) showEmpty(savedList, "You haven't saved any jobs yet.");
  for (const job of jobs) {
    const li = document.createElement("li");
    const copy = document.createElement("span");
    copy.className = "job-copy";
    copy.textContent = jobText(job);
    const button = document.createElement("button");
    button.className = "remove";
    button.textContent = "Remove";
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        await request(`/api/saved/${encodeURIComponent(job.id)}`, { method: "DELETE" });
        message.textContent = "Job removed.";
        await showSavedJobs();
      } catch (error) {
        message.textContent = error.message;
        button.disabled = false;
      }
    });
    li.append(copy, button);
    savedList.append(li);
  }
}

search.addEventListener("input", () => {
  showJobs(search.value).catch((error) => { message.textContent = error.message; });
});

async function init() {
  try {
    await Promise.all([showJobs(), showSavedJobs()]);
  } catch (error) {
    message.textContent = error.message;
  }
}

init();
