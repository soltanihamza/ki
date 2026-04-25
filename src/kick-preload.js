const { ipcRenderer } = require('electron');

let observer = null;
let isMonitoring = false;

function startMonitoring() {
  if (observer) return;
  
  const targetNode = document.body;
  const config = { childList: true, subtree: true };

  const callback = function(mutationsList) {
    if (!isMonitoring) return;

    for (let mutation of mutationsList) {
      if (mutation.type === 'childList') {
        mutation.addedNodes.forEach(node => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            // Check if it's a chat entry based on Kick's structure
            let isChatNode = false;
            if (node.hasAttribute && node.hasAttribute('data-index')) {
              if (node.querySelector('button.inline.font-bold')) {
                isChatNode = true;
              }
            } else if (node.querySelector && node.querySelector('button.inline.font-bold')) {
              isChatNode = true;
            }

            if (isChatNode) {
                const senderEl = node.querySelector('button.inline.font-bold');
                const contentEl = node.querySelector('span.leading-\\[1\\.55\\]') || node.querySelector('.break-words');
                
                let sender = senderEl ? senderEl.innerText.trim() : 'Unknown';
                let message = '';
                
                if (contentEl) {
                    // Extract text including emotes
                    function extractTextWithEmotes(el) {
                        let text = '';
                        for (let child of el.childNodes) {
                            if (child.nodeType === Node.TEXT_NODE) {
                                text += child.textContent;
                            } else if (child.nodeType === Node.ELEMENT_NODE) {
                                if (child.tagName === 'IMG' && child.hasAttribute('alt')) {
                                    text += ' ' + child.getAttribute('alt') + ' ';
                                } else {
                                    text += extractTextWithEmotes(child);
                                }
                            }
                        }
                        return text;
                    }
                    message = extractTextWithEmotes(contentEl).trim();
                    
                    // Fallback to replacing sender from full text
                    if (!message) {
                       let fullText = node.innerText || '';
                       message = fullText.replace(sender, '').replace(/^[\s:]+/, '').trim();
                    }
                } else {
                    let fullText = node.innerText || '';
                    message = fullText.replace(sender, '').replace(/^[\s:]+/, '').trim();
                }

                if (message && message.length > 0) {
                    let currentUser = '';
                    const profileImg = document.querySelector('button[aria-haspopup="menu"] img[alt]');
                    if (profileImg) {
                        currentUser = profileImg.getAttribute('alt');
                    }

                    ipcRenderer.send('kick-chat-message', {
                        sender: sender,
                        message: message,
                        timestamp: new Date().toISOString(),
                        currentUser: currentUser
                    });
                }
            }
          }
        });
      }
    }
  };

  observer = new MutationObserver(callback);
  observer.observe(targetNode, config);
}

function stopMonitoring() {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
}

ipcRenderer.on('set-monitoring', (event, monitoringState) => {
  isMonitoring = monitoringState;
  if (isMonitoring) {
    startMonitoring();
  } else {
    stopMonitoring();
  }
});

ipcRenderer.on('type-in-chat', (event, text) => {
    // Target the specific Lexical editor wrapper used by Kick
    const editor = document.querySelector('[data-testid="chat-input"]') || 
                   document.querySelector('div[contenteditable="true"]');
                   
    if (editor) {
        editor.focus();
        // Use execCommand to insert text natively
        document.execCommand('selectAll', false, null);
        document.execCommand('insertText', false, text);
        
        // Dispatch an input event just in case Lexical relies on it instead of beforeinput
        editor.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));

        // Wait for React state to process the input and enable the send button
        setTimeout(() => {
            const sendBtn = document.querySelector('#chat-input-wrapper > button:last-child') || 
                            document.querySelector('#chat-input-wrapper button:last-of-type');
                            
            if (sendBtn) {
                // Simulate a real user click lifecycle
                sendBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
                sendBtn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
                sendBtn.click();
            }
            
            // Also dispatch the Enter key directly on the editor as a backup
            editor.dispatchEvent(new KeyboardEvent('keydown', {
                bubbles: true, cancelable: true, keyCode: 13, key: 'Enter', code: 'Enter'
            }));
            editor.dispatchEvent(new KeyboardEvent('keyup', {
                bubbles: true, cancelable: true, keyCode: 13, key: 'Enter', code: 'Enter'
            }));
            
        }, 300);
    }
});
