chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "SAVE_JOB") {
    fetch("https://ai-resume-enhancer-mu.vercel.app/api/jobs/save-linkedin", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(msg.payload),
    })
      .then(async (res) => {
        const response = await res.json(); // ✅ await
        if (res.status === "ok") {
          sendResponse({ success: true, message: response.message });
        } else {
          sendResponse({ success: false, message: response.message || "Failed to save job" });
        }
      })
      .catch((err) => {
        sendResponse({ success: false, message: err.message });
      });
    return true; // ✅ important for async sendResponse
  }
});
