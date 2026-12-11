import { readFile, writeFile } from "node:fs/promises";

export async function loadSavedIds(path) {
  try {
    const saved = JSON.parse(await readFile(path, "utf8"));
    if (!Array.isArray(saved) || !saved.every((id) => typeof id === "string")) {
      throw new Error("Saved jobs file must contain an array of job IDs");
    }
    return [...new Set(saved)];
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

export async function saveJob(path, jobId) {
  const ids = await loadSavedIds(path);
  if (!ids.includes(jobId)) ids.push(jobId);
  await writeFile(path, JSON.stringify(ids, null, 2) + "\n", "utf8");
  return ids;
}

export async function removeSavedJob(path, jobId) {
  const ids = await loadSavedIds(path);
  const remaining = ids.filter((id) => id !== jobId);
  await writeFile(path, JSON.stringify(remaining, null, 2) + "\n", "utf8");
  return remaining;
}
