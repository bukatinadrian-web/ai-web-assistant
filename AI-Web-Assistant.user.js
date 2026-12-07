
// ==UserScript==
// @name         AI Web Assistant
// @namespace    ai-web-assistant
// @version      3.0
// @description  ИИ-помощник с поддержкой фотографий
// @match        *://*/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  if (window.__aiWebAssistantV3) return;
  window.__aiWebAssistantV3 = true;

  const WORKER_URL = 'https://quiz-ai.adrianbukatsin.workers.dev';

  const style = document.createElement('style');
  style.textContent = `
    #aiwa-button {
      position:fixed;right:18px;bottom:25px;z-index:2147483647;
      background:#2563eb;color:white;border:0;border-radius:30px;
      padding:14px 18px;font-size:16px;font-weight:bold;
      box-shadow:0 4px 15px #0005;
    }
    #aiwa-panel {
      position:fixed;right:10px;bottom:85px;z-index:2147483647;
      width:calc(100vw - 20px);max-width:380px;height:470px;
      max-height:75vh;background:white;color:#111;
      border-radius:17px;box-shadow:0 5px 30px #0005;
      display:none;flex-direction:column;overflow:hidden;
      font:14px Arial,sans-serif;
    }
    #aiwa-header {
      background:#2563eb;color:white;padding:14px;
      display:flex;justify-content:space-between;
      align-items:center;font-weight:bold;
    }
    #aiwa-close {
      background:none;color:white;border:0;font-size:24px;
    }
    #aiwa-messages {
      flex:1;overflow-y:auto;padding:12px;
      display:flex;flex-direction:column;gap:9px;
    }
    .aiwa-msg {
      padding:10px 12px;border-radius:12px;
      max-width:90%;white-space:pre-wrap;
      overflow-wrap:anywhere;line-height:1.4;
    }
    .aiwa-user {align-self:flex-end;background:#dbeafe}
    .aiwa-bot {align-self:flex-start;background:#f1f5f9}
    #aiwa-preview {
      display:none;padding:8px 12px;
      background:#eff6ff;align-items:center;gap:10px;
    }
    #aiwa-preview img {
      width:48px;height:48px;object-fit:cover;border-radius:7px;
    }
    #aiwa-remove {
      border:0;background:#fee2e2;color:#991b1b;
      border-radius:7px;padding:7px;
    }
    #aiwa-form {
      display:flex;gap:6px;padding:9px;
      border-top:1px solid #ddd;align-items:center;
    }
    #aiwa-input {
      flex:1;min-width:0;width:100px;
      border:1px solid #ccc;border-radius:9px;
      padding:11px;font-size:14px;color:#111;background:white;
    }
    #aiwa-photo,#aiwa-send {
      border:0;border-radius:9px;background:#2563eb;
      color:white;padding:11px;font-size:18px;
    }
    #aiwa-send:disabled {opacity:.5}
  `;

  document.documentElement.appendChild(style);

  const button = document.createElement('button');
  button.id = 'aiwa-button';
  button.textContent = '🤖 AI Помощник';

  const panel = document.createElement('div');
  panel.id = 'aiwa-panel';

  panel.innerHTML = `
    <div id="aiwa-header">
      <span>🤖 AI Web Assistant</span>
      <button id="aiwa-close">×</button>
    </div>

    <div id="aiwa-messages">
      <div class="aiwa-msg aiwa-bot">
        Привет! Я могу помогать с сайтами, отвечать на вопросы и анализировать фотографии. 📷
      </div>
    </div>

    <div id="aiwa-preview">
      <img id="aiwa-thumb" alt="Фото">
      <span>Фото прикреплено</span>
      <button id="aiwa-remove">Убрать</button>
    </div>

    <form id="aiwa-form">
      <button type="button" id="aiwa-photo">📷</button>
      <input id="aiwa-file" type="file" accept="image/*" hidden>
      <input id="aiwa-input" placeholder="Напиши вопрос..." autocomplete="off">
      <button id="aiwa-send" type="submit">➤</button>
    </form>
  `;

  document.body.append(button, panel);

  const messages = panel.querySelector('#aiwa-messages');
  const input = panel.querySelector('#aiwa-input');
  const fileInput = panel.querySelector('#aiwa-file');
  const preview = panel.querySelector('#aiwa-preview');
  const thumb = panel.querySelector('#aiwa-thumb');
  const send = panel.querySelector('#aiwa-send');

  let selectedImage = null;

  button.addEventListener('click', () => {
    panel.style.display =
      panel.style.display === 'flex' ? 'none' : 'flex';
  });

  panel.querySelector('#aiwa-close').addEventListener('click', () => {
    panel.style.display = 'none';
  });

  panel.querySelector('#aiwa-photo').addEventListener('click', () => {
    fileInput.click();
  });

  function addMessage(text, type) {
    const item = document.createElement('div');
    item.className = 'aiwa-msg ' + type;
    item.textContent = text;
    messages.appendChild(item);
    messages.scrollTop = messages.scrollHeight;
    return item;
  }

  function clearPhoto() {
    selectedImage = null;
    fileInput.value = '';
    thumb.removeAttribute('src');
    preview.style.display = 'none';
  }

  panel.querySelector('#aiwa-remove').addEventListener('click', clearPhoto);

  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onerror = () => reject(new Error('Не удалось прочитать фото'));

      reader.onload = () => {
        const image = new Image();

        image.onerror = () => reject(new Error('Не удалось открыть изображение'));

        image.onload = () => {
          const maxSide = 1200;
          const scale = Math.min(
            1,
            maxSide / Math.max(image.width, image.height)
          );

          const canvas = document.createElement('canvas');
          canvas.width = Math.round(image.width * scale);
          canvas.height = Math.round(image.height * scale);

          const context = canvas.getContext('2d');

          if (!context) {
            reject(new Error('Не удалось обработать изображение'));
            return;
          }

          context.drawImage(
            image, 0, 0, canvas.width, canvas.height
          );

          resolve(canvas.toDataURL('image/jpeg', 0.75));
        };

        image.src = reader.result;
      };

      reader.readAsDataURL(file);
    });
  }

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      addMessage('Выбери изображение.', 'aiwa-bot');
      return;
    }

    try {
      selectedImage = await compressImage(file);
      thumb.src = selectedImage;
      preview.style.display = 'flex';
    } catch (error) {
      clearPhoto();
      addMessage('Ошибка фотографии: ' + error.message, 'aiwa-bot');
    }
  });

  function getPageText() {
    const clone = document.body.cloneNode(true);

    clone.querySelectorAll(
      'script,style,noscript,iframe,svg,canvas,textarea,input,select,button'
    ).forEach(element => element.remove());

    return (clone.innerText || clone.textContent || '')
      .replace(/\s+/g, ' ')
      .slice(0, 10000);
  }

  panel.querySelector('#aiwa-form').addEventListener('submit', async event => {
    event.preventDefault();

    const question = input.value.trim();

    if (!question && !selectedImage) return;

    const imageToSend = selectedImage;

    addMessage(
      (question || 'Проанализируй фотографию') +
      (imageToSend ? '\n📷 Фото прикреплено' : ''),
      'aiwa-user'
    );

    input.value = '';
    send.disabled = true;

    const loading = addMessage('Анализирую...', 'aiwa-bot');

    try {
      const response = await fetch(WORKER_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          mode: 'assistant',
          message: question || 'Подробно проанализируй фотографию.',
          pageTitle: document.title,
          pageUrl: location.href,
          pageText: getPageText(),
          imageData: imageToSend
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Ошибка сервера ' + response.status);
      }

      loading.textContent = data.text || 'Нет ответа от ИИ.';

      if (selectedImage === imageToSend) {
        clearPhoto();
      }

    } catch (error) {
      loading.textContent = 'Ошибка: ' + error.message;
    } finally {
      send.disabled = false;
      input.focus();
    }
  });

})();
