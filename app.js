
const $ = (selector) => document.querySelector(selector);
const KEY = "manu_infinity_v2";

let store = load();

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    return {
      chats: Array.isArray(saved.chats) ? saved.chats : [],
      active: saved.active || null,
      prefs: saved.prefs || {},
    };
  } catch {
    return { chats: [], active: null, prefs: {} };
  }
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    alert("Browser storage is full. Export chats and delete older conversations.");
  }
}

function current() {
  return store.chats.find((chat) => chat.id === store.active);
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function ensureChat() {
  let chat = current();

  if (!chat) {
    chat = {
      id: newId(),
      title: "New chat",
      messages: [],
      updated: Date.now(),
    };

    store.chats.unshift(chat);
    store.active = chat.id;
    persist();
  }

  return chat;
}

function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}

function inline(value) {
  return esc(value)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>");
}

function format(value) {
  const lines = String(value).split(/\r?\n/);
  const output = [];
  let inList = false;
  let inCode = false;

  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      if (inList) {
        output.push("</ul>");
        inList = false;
      }

      output.push(inCode ? "</code></pre>" : "<pre><code>");
      inCode = !inCode;
      continue;
    }

    if (inCode) {
      output.push(esc(line));
      continue;
    }

    const item = line.match(/^\s*[-*]\s+(.+)/);

    if (item) {
      if (!inList) {
        output.push("<ul>");
        inList = true;
      }

      output.push("<li>" + inline(item[1]) + "</li>");
      continue;
    }

    if (inList) {
      output.push("</ul>");
      inList = false;
    }

    if (/^###\s/.test(line)) {
      output.push("<h3>" + inline(line.slice(4)) + "</h3>");
    } else if (/^##\s/.test(line)) {
      output.push("<h2>" + inline(line.slice(3)) + "</h2>");
    } else if (/^#\s/.test(line)) {
      output.push("<h1>" + inline(line.slice(2)) + "</h1>");
    } else if (line.trim()) {
      output.push("<p>" + inline(line) + "</p>");
    }
  }

  if (inList) output.push("</ul>");
  if (inCode) output.push("</code></pre>");

  return output.join("");
}

function render() {
  const chat = current();
  $("#chat").innerHTML = "";

  if (chat) {
    chat.messages.forEach((message, index) => {
      const row = document.createElement("article");
      row.className = "message " + message.role;

      const avatar = document.createElement("div");
      avatar.className = "avatar";
      avatar.textContent = message.role === "user" ? "YOU" : "M";

      const body = document.createElement("div");
      body.className = "message-body";

      const bubble = document.createElement("div");
      bubble.className = "bubble";

      if (message.role === "assistant") {
        bubble.innerHTML = format(message.content);
      } else {
        bubble.textContent = message.content;
      }

      body.append(bubble);

      if (message.role === "assistant") {
        if (Array.isArray(message.sources) && message.sources.length) {
          const sourceBox = document.createElement("div");
          sourceBox.className = "sources-box";

          const heading = document.createElement("b");
          heading.textContent = "Web sources";
          sourceBox.append(heading);

          message.sources.forEach((source) => {
            const link = document.createElement("a");
            link.href = source.url;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = "[" + source.number + "] " + source.title;
            sourceBox.append(link);
          });

          body.append(sourceBox);
        }

        const tools = document.createElement("div");
        tools.className = "message-tools";

        const copy = document.createElement("button");
        copy.textContent = "Copy";
        copy.onclick = () => navigator.clipboard?.writeText(message.content);
        tools.append(copy);

        if (index === chat.messages.length - 1) {
          const regenerateButton = document.createElement("button");
          regenerateButton.textContent = "Regenerate";
          regenerateButton.onclick = () => regenerate();
          tools.append(regenerateButton);
        }

        body.append(tools);
      }

      row.append(avatar, body);
      $("#chat").append(row);
    });
  }

  $("#welcome").style.display =
    chat && chat.messages.length ? "none" : "block";

  $("#chatList").innerHTML = "";

  store.chats.sort((a, b) => b.updated - a.updated).forEach((item) => {
    const button = document.createElement("button");

    button.className =
      "chat-link" + (item.id === store.active ? " selected" : "");

    button.textContent = item.title || "New chat";
    button.title = item.title || "New chat";

    button.onclick = () => {
      store.active = item.id;
      persist();
      render();
      $("#sidebar").classList.remove("open");
    };

    $("#chatList").append(button);
  });

  $("#exportBtn").disabled = !chat || !chat.messages.length;
}

function scrollBottom() {
  $("#chat").scrollTop = $("#chat").scrollHeight;
}

function setBusy(busy) {
  $("#sendBtn").disabled = busy;
  $("#sendBtn").textContent = busy ? "…" : "↑";
}

function createProgressRow(initialMessage) {
  const row = document.createElement("article");
  row.className = "message assistant progress-message";
  row.dataset.phase = "thinking";

  row.innerHTML =
    '<div class="avatar">M</div>' +
    '<div class="message-body">' +
      '<div class="activity-status" role="status" aria-live="polite">' +
        '<span class="activity-dot" aria-hidden="true"></span>' +
        '<span class="activity-label"></span>' +
      '</div>' +
      '<div class="bubble stream-content"></div>' +
      '<div class="activity-notice" hidden></div>' +
    '</div>';

  row.querySelector(".activity-label").textContent = initialMessage;

  $("#chat").append(row);
  scrollBottom();

  return row;
}

function updateProgress(row, message) {
  const label = row.querySelector(".activity-label");
  const normalized = String(message || "").toLowerCase();

  let phase = "thinking";

  if (/search|web/.test(normalized)) {
    phase = "searching";
  } else if (/review|result|source/.test(normalized)) {
    phase = "reviewing";
  } else if (/writ|generat|compos|answer/.test(normalized)) {
    phase = "writing";
  }

  row.dataset.phase = phase;

  if (label) label.textContent = message;
  scrollBottom();
}

function showNotice(row, message) {
  const notice = row.querySelector(".activity-notice");

  if (!notice) return;

  notice.hidden = false;
  notice.textContent = message;
  scrollBottom();
}

function appendStreamText(row, answer) {
  const content = row.querySelector(".stream-content");

  if (content) {
    content.innerHTML = format(answer);
  }

  scrollBottom();
}

function parseSSEBlock(block, onEvent) {
  let eventName = "message";
  const dataLines = [];

  for (const line of block.split(/\r?\n/)) {
    if (line.startsWith("event:")) {
      eventName = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trim());
    }
  }

  if (!dataLines.length) return;

  let payload;

  try {
    payload = JSON.parse(dataLines.join("\n"));
  } catch {
    return;
  }

  onEvent(eventName, payload);
}

async function callAI(messages, onEvent = () => {}) {
  const preferences = store.prefs || {};

  const response = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "text/event-stream",
    },
    body: JSON.stringify({
      messages,
      style: $("#style").value,
      preferences,
    }),
  });

  const contentType = response.headers.get("content-type") || "";

  if (!response.ok) {
    let details = {};

    try {
      details = await response.json();
    } catch {}

    throw new Error(
      details.error || "AI request failed (HTTP " + response.status + ")"
    );
  }

  if (!contentType.includes("text/event-stream")) {
    const data = await response.json();

    if (!data.response) {
      throw new Error(
        data.error || "The server returned an empty response."
      );
    }

    onEvent("status", {
      message: "Writing your answer…",
    });

    onEvent("delta", {
      text: data.response,
    });

    return {
      response: data.response,
      sources: data.sources || [],
      search: data.search || {
        attempted: false,
        used: false,
      },
    };
  }

  if (!response.body) {
    throw new Error("The browser could not read the response stream.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  let buffer = "";
  let answer = "";
  let completed = false;

  let metadata = {
    sources: [],
    search: {
      attempted: false,
      used: false,
    },
  };

  function handleEvent(eventName, payload) {
    if (eventName === "status" || eventName === "notice") {
      onEvent(eventName, payload);
      return;
    }

    if (eventName === "delta") {
      const chunk =
        typeof payload.text === "string" ? payload.text : "";

      if (chunk) {
        answer += chunk;
        onEvent("delta", {
          text: chunk,
          answer,
        });
      }

      return;
    }

    if (eventName === "done") {
      completed = true;

      metadata = {
        sources: Array.isArray(payload.sources)
          ? payload.sources
          : [],
        search: payload.search || {
          attempted: false,
          used: false,
        },
      };

      return;
    }

    if (eventName === "error") {
      throw new Error(payload.message || "The AI stream failed.");
    }
  }

  try {
    while (true) {
      const { value, done } = await reader.read();

      if (done) break;

      buffer += decoder.decode(value, {
        stream: true,
      });

      let boundary;

      while ((boundary = buffer.indexOf("\n\n")) !== -1) {
        const block = buffer.slice(0, boundary).replace(/\r/g, "");

        buffer = buffer.slice(boundary + 2);

        parseSSEBlock(block, handleEvent);
      }
    }

    buffer += decoder.decode();

    if (buffer.trim()) {
      parseSSEBlock(buffer, handleEvent);
    }
  } finally {
    reader.releaseLock();
  }

  if (!completed) {
    throw new Error(
      "The response stream ended before the answer was complete. Please retry."
    );
  }

  if (!answer.trim()) {
    throw new Error(
      "The model returned an empty answer. Check the Workers AI model and binding."
    );
  }

  return {
    response: answer,
    ...metadata,
  };
}

async function runAssistant(chat, row) {
  let answer = "";

  const result = await callAI(
    chat.messages.slice(-20),
    (eventName, payload) => {
      if (eventName === "status") {
        updateProgress(
          row,
          payload.message || "Working on your request…"
        );
      } else if (eventName === "notice") {
        showNotice(
          row,
          payload.message || "A service is temporarily unavailable."
        );
      } else if (eventName === "delta") {
        answer += payload.text || "";
        appendStreamText(row, answer);
      }
    }
  );

  return result;
}

async function sendMessage(text) {
  text = text.trim();

  if (!text) return;

  const chat = ensureChat();

  chat.messages.push({
    role: "user",
    content: text,
  });

  if (
    chat.messages.filter(message => message.role === "user").length === 1
  ) {
    chat.title =
      text.slice(0, 38) + (text.length > 38 ? "…" : "");
  }

  chat.updated = Date.now();

  persist();
  render();

  const row = createProgressRow(
    "Thinking · understanding your request…"
  );

  setBusy(true);

  try {
    const result = await runAssistant(chat, row);

    chat.messages.push({
      role: "assistant",
      content: result.response,
      sources: result.sources || [],
      search: result.search || {},
    });

    chat.updated = Date.now();

    persist();
    render();
  } catch (error) {
    const body = row.querySelector(".message-body");
    body.innerHTML = "";

    const bubble = document.createElement("div");
    bubble.className = "bubble error";
    bubble.textContent =
      "Could not get a response: " + error.message;

    body.append(bubble);
  } finally {
    setBusy(false);
    $("#prompt").focus();
    scrollBottom();
  }
}

async function regenerate() {
  const chat = current();

  if (
    !chat ||
    !chat.messages.length ||
    chat.messages[chat.messages.length - 1].role !== "assistant"
  ) {
    return;
  }

  chat.messages.pop();

  persist();
  render();

  const row = createProgressRow(
    "Thinking · preparing a new answer…"
  );

  setBusy(true);

  try {
    const result = await runAssistant(chat, row);

    chat.messages.push({
      role: "assistant",
      content: result.response,
      sources: result.sources || [],
      search: result.search || {},
    });

    chat.updated = Date.now();

    persist();
    render();
  } catch (error) {
    const body = row.querySelector(".message-body");
    body.innerHTML = "";

    const bubble = document.createElement("div");
    bubble.className = "bubble error";
    bubble.textContent =
      "Could not regenerate: " + error.message;

    body.append(bubble);
  } finally {
    setBusy(false);
    scrollBottom();
  }
}

$("#chatForm").onsubmit = (event) => {
  event.preventDefault();

  const value = $("#prompt").value;

  $("#prompt").value = "";
  $("#prompt").style.height = "auto";
  $("#count").textContent = "0 / 6000";

  sendMessage(value);
};

$("#prompt").oninput = () => {
  $("#prompt").style.height = "auto";

  $("#prompt").style.height =
    Math.min($("#prompt").scrollHeight, 170) + "px";

  $("#count").textContent =
    $("#prompt").value.length + " / 6000";
};

$("#prompt").onkeydown = (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    $("#chatForm").requestSubmit();
  }
};

$("#newChat").onclick = () => {
  store.active = null;

  ensureChat();
  persist();
  render();

  $("#prompt").focus();
  $("#sidebar").classList.remove("open");
};

$("#clearHistory").onclick = () => {
  if (confirm("Permanently delete all chats saved in this browser?")) {
    store.chats = [];
    store.active = null;

    persist();
    render();
  }
};

$("#exportBtn").onclick = () => {
  const chat = current();
  if (!chat) return;

  const markdown =
    "# " + chat.title + "\n\n" +
    chat.messages.map(message =>
      (message.role === "user" ? "## You" : "## MANU AI") +
      "\n\n" + message.content
    ).join("\n\n");

  const link = document.createElement("a");

  const objectUrl = URL.createObjectURL(
    new Blob([markdown], {
      type: "text/markdown",
    })
  );

  link.href = objectUrl;
  link.download = "manu-ai-chat.md";
  link.click();

  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
};

document.querySelectorAll("[data-prompt]").forEach(button => {
  button.onclick = () => {
    $("#prompt").value = button.dataset.prompt;
    $("#chatForm").requestSubmit();
  };
});

$("#menuBtn").onclick = () => {
  $("#sidebar").classList.toggle("open");
};

function openSettings() {
  const preferences = store.prefs || {};

  $("#userLabel").value = preferences.userLabel || "";
  $("#memory").value = preferences.memory || "";
  $("#instructions").value = preferences.instructions || "";

  $("#settingsModal").classList.remove("hidden");
}

$("#settingsBtn").onclick = openSettings;
$("#settingsTop").onclick = openSettings;

$("#closeSettings").onclick = () => {
  $("#settingsModal").classList.add("hidden");
};

$("#saveSettings").onclick = () => {
  store.prefs = {
    userLabel: $("#userLabel").value.trim(),
    memory: $("#memory").value.trim(),
    instructions: $("#instructions").value.trim(),
  };

  persist();
  $("#settingsModal").classList.add("hidden");
};

$("#resetSettings").onclick = () => {
  if (confirm("Clear personalisation notes?")) {
    $("#userLabel").value = "";
    $("#memory").value = "";
    $("#instructions").value = "";
  }
};

$("#settingsModal").onclick = (event) => {
  if (event.target.id === "settingsModal") {
    event.currentTarget.classList.add("hidden");
  }
};

fetch("/api/status")
  .then(response => response.json())
  .then(data => {
    $("#status").textContent =
      data.ai ? "AI connected" : "Setup needed";

    $("#status").style.color =
      data.ai ? "#9ce4b2" : "#f0d58a";
  })
  .catch(() => {
    $("#status").textContent = "Setup needed";
  });

render();
