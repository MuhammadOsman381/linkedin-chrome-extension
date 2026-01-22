(function () {
  'use strict';

  function waitFor(selector, timeout = 15000) {
    return new Promise((resolve, reject) => {
      const start = Date.now();
      const timer = setInterval(() => {
        const el = document.querySelector(selector);
        if (el) {
          clearInterval(timer);
          resolve(el);
        }
        if (Date.now() - start > timeout) {
          clearInterval(timer);
          reject(new Error(`Timeout waiting for ${selector}`));
        }
      }, 400);
    });
  }

  function getPostText(post) {
    const selectors = [
      '.update-components-text',
      '.feed-shared-update-v2__description-wrapper',
      '.update-components-update-content',
      'div[dir="ltr"][style*="text-align"]',
      '.ql-editor',
      '.feed-shared-text'
    ];

    let text = '';

    for (const sel of selectors) {
      const container = post.querySelector(sel);
      if (container && container.innerText.trim().length > 20) {
        text = container.innerText.trim();
        break;
      }
    }

    if (!text) {
      const allText = [...post.querySelectorAll('span, div, p')]
        .map(el => el.innerText.trim())
        .filter(t => t.length > 30);
      text = allText.sort((a, b) => b.length - a.length)[0] || '';
    }

    if (!text) return { cleanText: '', emails: [], jobTitle: null };

    const cleanText = text
      .replace(/\s*(hashtag\s*#?|#)[\p{L}\p{N}_]+\s*/giu, ' ')
      .replace(/\bhashtag\b/gi, ' ')
      .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    let normalizedText = cleanText.normalize('NFKC');

    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const emails = normalizedText.match(emailRegex) || [];

    function extractJobTitle(text) {
      const normalized = text.normalize("NFKD");
      const cleaned = normalized.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '');

      const patterns = [
        /hiring\s*[—-]\s*([^(]+)/i,
        /looking\s+for\s+(?:an?\s+)?(.+?)\s+to\s+join/i,
        /we[’']?re\s+hiring\s+(.+)/i,
        /([\w\s/-]+(?:Developer|Engineer|Designer))/i
      ];

      for (const pattern of patterns) {
        const match = cleaned.match(pattern);
        if (match) return match[1].trim();
      }

      return null;
    }

    const jobTitle = extractJobTitle(cleanText);

    return {
      cleanText,
      emails,
      jobTitle
    };
  }

  function checkEmail() {
    let email = localStorage.getItem('userEmail');
    if (!email) {
      email = prompt("Please enter your email:");
      if (email && email.includes("@")) {
        localStorage.setItem('userEmail', email);
      } else {
        alert("Valid email is required!");
      }
    }
    return email;
  }

  function showSavePostDialog(postText, emails = [], jobTitle = "") {
    const existing = document.getElementById("save-post-dialog");
    if (existing) existing.remove();

    const dialog = document.createElement("div");
    dialog.id = "save-post-dialog";
    dialog.style.position = "fixed";
    dialog.style.top = "0";
    dialog.style.left = "0";
    dialog.style.width = "100%";
    dialog.style.height = "100%";
    dialog.style.backgroundColor = "rgba(0,0,0,0.5)";
    dialog.style.display = "flex";
    dialog.style.alignItems = "center";
    dialog.style.justifyContent = "center";
    dialog.style.zIndex = "999999";

    const emailInputsHtml = emails
      .map(
        (email, index) => `
      <input
        class="post-email"
        data-index="${index}"
        placeholder="Email"
        value="${email}"
        style="
          width: 100%;
          margin-bottom:10px;
          padding:5px;
          border-radius:5px;
          border:1px solid #ccc;
          background-color: white;
          color: black;
        "
      />
    `
      )
      .join("");

    dialog.innerHTML = `
<div style="
  background-color: white;
  color: black;
  padding: 20px;
  width: 400px;
  border-radius: 10px;
  position: relative;
  box-shadow: 0 0 10px rgba(0,0,0,0.3);
  border: 1px solid #ccc;
">
  <button id="close-dialog" style="
    position: absolute;
    top: 10px;
    right: 10px;
    background: none;
    border: none;
    color: black;
    font-size: 20px;
    cursor: pointer;
  ">×</button>

  <div style="text-align:center; margin-bottom:10px;">
    <img src="${chrome.runtime.getURL("icons/download.png")}"
         style="width:50px; height:50px;" />
  </div>

  <h4 style="text-align:center; margin-bottom:10px;">
    Save Job to Resume Enhancer
  </h4>

  <input
    id="post-title"
    placeholder="Title"
    value="${jobTitle}"
    style="
      width: 100%;
      margin-bottom:10px;
      padding:5px;
      border-radius:5px;
      border:1px solid #ccc;
      background-color: white;
      color: black;
    "
  />

  <textarea
    id="post-text"
    style="
      width: 100%;
      height:150px;
      padding:5px;
      border-radius:5px;
      border:1px solid #ccc;
      background-color: white;
      color: black;
      margin-bottom:10px;
    "
  >${postText}</textarea>

  ${emailInputsHtml}

  <button id="save-post-btn" style="
    margin-top:10px;
    width:100%;
    padding:8px;
    border:none;
    border-radius:5px;
    background-color: black;
    color:#fff;
    cursor:pointer;
  ">Save</button>
</div>
`;

    document.body.appendChild(dialog);

    dialog.querySelector("#close-dialog").onclick = () => dialog.remove();

    dialog.querySelector("#save-post-btn").onclick = () => {
      const title = dialog.querySelector("#post-title").value.trim();
      const text = dialog.querySelector("#post-text").value.trim();

      const emailValues = [...dialog.querySelectorAll(".post-email")]
        .map((el) => el.value.trim())
        .filter(Boolean);

      if (!title || !text || emailValues.length === 0) {
        alert("Title, Text, and at least one Email are required!");
        return;
      }

      chrome.runtime.sendMessage({
        type: "SAVE_JOB",
        payload: {
          title,
          description: text,
          emails: emailValues,
          email: localStorage.getItem('userEmail')
        },
      },
        (response) => {
          if (response.success) {
            alert(response.message || "Job saved successfully!");
          } else {
            alert(response.message || "Failed to save job");
          }
        }
      );

      dialog.remove();
    };
  }

  function addSavePostButton(post) {
    if (post.dataset.textReaderAdded) return;
    post.dataset.textReaderAdded = 'true';

    const { cleanText, emails, jobTitle } = getPostText(post);

    if (!cleanText || emails.length === 0) return;

    const btn = document.createElement('button');
    btn.textContent = 'Save Job';
    btn.style.position = 'absolute';
    btn.style.top = '6px';
    btn.style.right = '50px';
    btn.style.padding = '5px 10px';
    btn.style.backgroundColor = 'black';
    btn.style.color = '#fff';
    btn.style.border = 'none';
    btn.style.borderRadius = '5px';
    btn.style.cursor = 'pointer';
    btn.style.fontSize = '12px';

    btn.onmouseover = () => btn.style.backgroundColor = 'black';
    btn.onmouseout = () => btn.style.backgroundColor = 'black';

    btn.onclick = () => {
      showSavePostDialog(cleanText, emails, jobTitle);
    };

    const header = post.querySelector('.update-components-actor, .feed-shared-actor');
    if (header) {
      header.style.position = 'relative';
      header.appendChild(btn);
    } else {
      post.style.position = 'relative';
      post.appendChild(btn);
    }
  }

  const observer = new MutationObserver((mutations) => {
    for (const mut of mutations) {
      for (const node of mut.addedNodes) {
        if (node.nodeType !== 1) continue;

        if (node.matches('.feed-shared-update-v2, article, [data-id^="urn:li:activity"]')) {
          addSavePostButton(node);
        }

        node.querySelectorAll?.('.feed-shared-update-v2, article, [data-id^="urn:li:activity"]').forEach(addSavePostButton);
      }
    }
  });

  async function init() {
    checkEmail();

    try {
      const feed = await waitFor('.scaffold-layout__main, #feed-wrapper, main');
      observer.observe(feed, { childList: true, subtree: true });

      document.querySelectorAll('.feed-shared-update-v2, article, [data-id^="urn:li:activity"]').forEach(addSavePostButton);
    } catch (e) {
      console.warn("[LinkedIn Text Reader]", e);
    }
  }

  if (document.body) {
    init();
  } else {
    document.addEventListener('DOMContentLoaded', init);
  }

})();

const originalConsoleError = console.error;

console.error = function (...args) {
  if (args.some(arg => typeof arg === 'string' && arg.includes('chrome-extension://invalid/'))) {
    return;
  }
  originalConsoleError.apply(console, args);
};
