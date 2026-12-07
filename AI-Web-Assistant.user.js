// ==UserScript==
// @name         AI Web Assistant
// @namespace    ai-web-assistant
// @version      1.0
// @description  ИИ-помощник для веб-страниц
// @match        *://*/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  if (window.__aiWebAssistantLoaded) return;
  window.__aiWebAssistantLoaded = true;

  const WORKER_URL = 'https://quiz-ai.adrianbukatsin.workers.dev';

  const style = document.createElement('style');
  style.textContent = `
    #aiwa-button {
      position: fixed; right: 18px; bottom: 25px; z-index: 2147483647;
      background: #2563eb; color: white; border: 0; border-radius: 50px;
      padding: 14px 19px; font-size: 16px; font-weight: bold;
      box-shadow: 0 4px 15px #0005;
    }
    #aiwa-panel {
      position: fixed; right: 12px; bottom: 85px; z-index: 2147483647;
      width: min(340px, calc(100vw - 24px)); height: 440px;
      background: #fff; color: #111; border-radius: 16px;
      box-shadow: 0 5px 30px #0005; display: none;
      flex-direction: column; overflow: hidden;
      font: 14px Arial, sans-serif;
    }
    #aiwa-header {
      background: #2563eb; color: white; padding: 14px;
      display: flex; justify-content: space-between; font-weight: bold;
    }
    #aiwa-close { background: none; color: white; border: 0; font-size: 22px; }
    #aiwa-messages {
      flex: 1; overflow-y: auto; padding: 12px;
      display: flex; flex-direction: column; gap: 9px;
    }
    .aiwa-msg {
      padding: 10px 12px; border-radius: 12px;
      max-width: 90%; white-space: pre-wrap; overflow-wrap: anywhere;
      line-height: 1.4;
    }
    .aiwa-user { align-self: flex-end; background: #dbeafe; }
    .aiwa-bot { align-self: flex-start; background: #f1f5f9; }
    #aiwa-form { display: flex; gap: 7px; padding: 10px; border-top: 1px solid #ddd; }
    #aiwa-input {
      flex: 1; min-width: 0; border: 1px solid #ccc; border-radius: 9px;
      padding: 10px; font-size: 14px; color: #111; background: white;
    }
    #aiwa-send {
      border: 0; border-radius: 9px; background: #2563eb;
      color: white; padding: 0 14px; font-weight: bold;
    }
  `;
  document.documentElement.appendChild(style);

  const button = document.createElement('button');
  button.id = 'aiwa-button';
  button.textContent = '🤖 AI Помощник';

  const panel = document.createElement('div');
  panel.id = 'aiwa-panel';
  panel.innerHTML = `
    <div id="aiwa-header">
      <span>AI Web Assistant</span>
      <button id="aiwa-close">×</button>
    </div>
    <div id="aiwa-messages">
      <div class="aiwa-msg aiwa-bot">
        Привет! Я могу объяснить, что находится на странице и куда нажать. Что нужно сделать?
      </div>
    </div>
    <form id="aiwa-form">
      <input id="aiwa-input" placeholder="Напиши свой вопрос..." autocomplete="off">
      <button id="aiwa-send" type="submit">➤</button>
    </form>
  `;

  document.body.append(button, panel);

  const messages = panel.querySelector('#aiwa-messages');
  const input = panel.querySelector('#aiwa-input');
  const form = panel.querySelector('#aiwa-form');
  const send = panel.querySelector('#aiwa-send');

  button.addEventListener('click', () => {
    panel.style.display = panel.style.display === 'flex' ? 'none' : 'flex';
  });

  panel.querySelector('#aiwa-close').addEventListener('click', () => {
    panel.style.display = 'none';
  });

  function addMessage(text, type) {
    const item = document.createElement('div');
    item.className = 'aiwa-msg ' + type;
    item.textContent = text;
    messages.appendChild(item);
    messages.scrollTop = messages.scrollHeight;
    return item;
  }

  function getPageText() {
    const clone = document.body.cloneNode(true);
    clone.querySelectorAll(
      'script,style,noscript,iframe,svg,canvas,textarea,input,select,button'
    ).forEach(el => el.remove());

    return (clone.innerText || clone.textContent || '')
      .replace(/\s+/g, ' ')
      .slice(0, 12000);
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();

    const question = input.value.trim();
    if (!question) return;

    addMessage(question, 'aiwa-user');
    input.value = '';
    send.disabled = true;

    const loading = addMessage('Думаю...', 'aiwa-bot');

    try {
      const response = await fetch(WORKER_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'assistant',
          message: question,
          pageTitle: document.title,
          pageUrl: location.href,
          pageText: getPageText()
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Ошибка сервера: ' + response.status);
      }

      loading.textContent = data.text || 'ИИ не вернул ответ.';
    } catch (error) {
      loading.textContent = 'Ошибка: ' + error.message;
    } finally {
      send.disabled = false;
      input.focus();
    }
  });
})();
