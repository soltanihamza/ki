const urlInput = document.getElementById('url-input');
const loadBtn = document.getElementById('load-btn');
const monitorBtn = document.getElementById('monitor-btn');
const logsContainer = document.getElementById('logs');

let isMonitoring = false;

loadBtn.addEventListener('click', () => {
  const url = urlInput.value.trim();
  if (url) {
    window.electronAPI.loadUrl(url);
    addLog('System', `Loading URL: ${url}`);
  }
});

monitorBtn.addEventListener('click', () => {
  isMonitoring = !isMonitoring;
  window.electronAPI.toggleMonitoring(isMonitoring);

  if (isMonitoring) {
    monitorBtn.textContent = 'Stop Monitoring';
    monitorBtn.classList.remove('start');
    monitorBtn.classList.add('stop');
    addLog('System', 'Started monitoring chat...');
  } else {
    monitorBtn.textContent = 'Start Monitoring';
    monitorBtn.classList.remove('stop');
    monitorBtn.classList.add('start');
    addLog('System', 'Stopped monitoring chat.');
  }
});

let messageBatch = [];
const BATCH_INTERVAL_MS = 5000; // 5 seconds
const aiSuggestionText = document.getElementById('ai-suggestion-text');
const languageInput = document.getElementById('language-input');

const usernameInput = document.getElementById('username-input');

window.electronAPI.onChatMessage((data) => {
  // Ignore Botrix messages completely
  if (data.sender && data.sender === 'BotRix') {
    return;
  }

  // Always show in the UI logs
  addLog(data.sender, data.message, data.timestamp);

  // Add to batch if we are monitoring and it's not a system message
  if (isMonitoring && data.sender !== 'System') {
    messageBatch.push({
      sender: data.sender,
      message: data.message,
      timestamp: data.timestamp,
      currentUser: data.currentUser // Save so we can resolve targetUser later
    });
  }
});

setInterval(async () => {
  if (!isMonitoring || messageBatch.length === 0) return;

  const currentBatch = [...messageBatch];
  messageBatch = []; // Clear the batch
  const selectedLanguage = languageInput ? languageInput.value.trim() : '';

  // Determine who the target user is right now
  let latestDOMUser = currentBatch.reduce((acc, msg) => msg.currentUser || acc, '');
  let userToMatch = (usernameInput && usernameInput.value.trim()) ? usernameInput.value.trim() : (latestDOMUser || targetUsername);

  try {
    const response = await fetch('http://localhost:3000/analyze-chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messages: currentBatch,
        language: selectedLanguage,
        targetUser: userToMatch
      })
    });

    const data = await response.json();

    if (data.suggestion) {
      // Add a simple fade-in effect by resetting the animation
      aiSuggestionText.style.animation = 'none';
      aiSuggestionText.offsetHeight; /* trigger reflow */
      aiSuggestionText.style.animation = 'slideIn 0.3s ease';

      aiSuggestionText.textContent = data.suggestion;

      // Type the suggestion in the chat input if it's an actual suggestion
      if (!data.suggestion.startsWith("Listening...") && 
          !data.suggestion.startsWith("Wait") && 
          !data.suggestion.startsWith("Error") && 
          !data.suggestion.startsWith("API Key")) {
          window.electronAPI.typeInChat(data.suggestion);
      }
    }
  } catch (err) {
    console.error('Failed to analyze chat:', err);
    aiSuggestionText.textContent = "Error connecting to AI backend.";
  }
}, BATCH_INTERVAL_MS);

function addLog(sender, message, timestamp = new Date().toISOString()) {
  const timeStr = new Date(timestamp).toLocaleTimeString();

  const entry = document.createElement('div');
  entry.className = 'log-entry';

  // Create safe text nodes to prevent XSS
  const senderSpan = document.createElement('span');
  senderSpan.className = 'log-sender';
  senderSpan.textContent = sender + ':';

  const timeSpan = document.createElement('span');
  timeSpan.className = 'log-time';
  timeSpan.textContent = timeStr;

  const messageNode = document.createTextNode(' ' + message);

  if (sender === 'System') {
    entry.style.borderLeftColor = '#94a3b8';
    senderSpan.style.color = '#94a3b8';
  }

  entry.appendChild(timeSpan);
  entry.appendChild(senderSpan);
  entry.appendChild(messageNode);

  logsContainer.appendChild(entry);

  // Auto scroll to bottom
  logsContainer.scrollTop = logsContainer.scrollHeight;
}
