const toggle = document.getElementById("toggle");

chrome.storage.sync.get(["enabled"], (res) => {
  // İlk kurulumda enabled yok → false kabul
  toggle.checked = res.enabled === true;
});

toggle.addEventListener("change", () => {
  chrome.storage.sync.set({ enabled: toggle.checked });
});
