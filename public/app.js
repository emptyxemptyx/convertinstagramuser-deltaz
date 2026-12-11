const form = document.getElementById("lookup-form");
const usernameInput = document.getElementById("username");
const searchButton = document.getElementById("search-button");
const result = document.getElementById("result");
const resultUsername = document.getElementById("result-username");
const uidValue = document.getElementById("uid-value");
const copyButton = document.getElementById("copy-button");
const statusText = document.getElementById("status");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const username = usernameInput.value.trim().replace(/^@/, "");
  if (!username) return;

  result.classList.add("hidden");
  statusText.className = "status";
  statusText.textContent = "Sedang mencari UID...";
  searchButton.disabled = true;

  try {
    const response = await fetch(`/api/uid?username=${encodeURIComponent(username)}`, {
      headers: { "Accept": "application/json" }
    });
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      const body = await response.text();
      console.error("Respons API bukan JSON:", response.status, body.slice(0, 250));
      throw new Error(`Server mengirim halaman HTML (HTTP ${response.status}), bukan data UID. Periksa endpoint /api/uid atau konfigurasi deploy.`);
    }
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Pencarian gagal (HTTP ${response.status}).`);

    resultUsername.textContent = `Username: @${data.username}`;
    uidValue.textContent = data.uid;
    result.classList.remove("hidden");
    statusText.textContent = "";
  } catch (error) {
    statusText.className = "status error";
    statusText.textContent = error.message;
  } finally {
    searchButton.disabled = false;
  }
});

copyButton.addEventListener("click", async () => {
  const uid = uidValue.textContent;
  if (!uid) return;
  try {
    await navigator.clipboard.writeText(uid);
    statusText.className = "status";
    statusText.textContent = "UID berhasil disalin.";
  } catch {
    statusText.className = "status error";
    statusText.textContent = "Tidak dapat menyalin otomatis. Silakan salin UID secara manual.";
  }
});
