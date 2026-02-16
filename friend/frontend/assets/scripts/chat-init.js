// Shared Botpress chat initialization and button state manager
/**
 * Botpress Chat Loader & Diagnostics
 * Adds:
 *  - Dynamic script injection if missing
 *  - Explicit init hook (fill CONFIG below when provided)
 *  - Detailed console diagnostics & status transitions
 *  - Graceful timeout + retry button state
 */
(function initBotpressChat(){
  const MAX_WAIT_MS = 15000;           // initial wait before marking unavailable
  const RETRY_INTERVAL_MS = 10000;     // passive retry interval after failure
  const POLL_INTERVAL_MS = 500;        // poll cadence
  let waited = 0;
  let ready = false;
  let poll;

  // PLACEHOLDER CONFIG — ask user for real values
  // Provide: botId, clientId OR channelId, and optional hostUrl/webchatUrl/messagingUrl.
  const CONFIG = {
    // botId: 'YOUR_BOT_ID',
    // clientId: 'YOUR_CLIENT_ID',
    // messagingUrl: 'https://messaging.botpress.cloud',
    // webchatUrl: 'https://cdn.botpress.cloud/webchat/v3',
    // webhookId: 'optional',
  };

  function log(...a){ console.log('[BotpressChat]', ...a); }
  function warn(...a){ console.warn('[BotpressChat][WARN]', ...a); }
  function err(...a){ console.error('[BotpressChat][ERROR]', ...a); }

  function setBtnState(text, colorVar){
    const btn = document.getElementById('bp-chat-btn');
    if (!btn) return;
    btn.textContent = text;
    if (colorVar){ btn.style.background = `var(${colorVar})`; }
  }

  function markReady(){
    ready = true;
    setBtnState('💬 Chat (Ready)','--success');
    log('Chat ready.');
  }

  function attemptInit(){
    if (!window.botpressWebChat){ return false; }
    try {
      // If user supplies config, call init once.
      if (Object.keys(CONFIG).length){
        if (!window.__bpInitialized){
          log('Attempting explicit init with provided CONFIG');
          window.botpressWebChat.init(CONFIG);
          window.__bpInitialized = true;
        }
      } else {
        log('CONFIG empty; relying on external script auto-init.');
      }
      markReady();
      return true;
    } catch(e){
      err('Init failed:', e);
    }
    return false;
  }

  function finishUnavailable(){
    setBtnState('💬 Chat (Unavailable)','--danger');
    warn('Chat not detected after timeout. Will retry periodically.');
    // Passive retry: look again later (maybe user provided config later)
    setTimeout(()=>{ if (!ready) startPolling(true); }, RETRY_INTERVAL_MS);
  }

  function startPolling(isRetry){
    if (poll){ clearInterval(poll); }
    waited = 0;
    if (isRetry){ setBtnState('💬 Chat (Retrying...)'); }
    poll = setInterval(()=>{
      waited += POLL_INTERVAL_MS;
      if (attemptInit()){
        clearInterval(poll);
        return;
      }
      if (waited >= MAX_WAIT_MS){
        clearInterval(poll);
        finishUnavailable();
      }
    }, POLL_INTERVAL_MS);
  }

  // Dynamic injection if script tag missing (defensive)
  function ensureScript(){
    const existing = document.querySelector('script[src*="cdn.botpress.cloud/webchat"]');
    if (existing){
      log('Found existing inject script.');
      return;
    }
    log('Inject script not found, dynamically adding.');
    const s = document.createElement('script');
    s.src = 'https://cdn.botpress.cloud/webchat/v3.4/inject.js';
    s.async = true;
    s.onload = () => { log('Dynamic inject.js loaded.'); };
    s.onerror = () => { err('Failed loading inject.js'); finishUnavailable(); };
    document.head.appendChild(s);
  }

  // Public helper bound to custom button
  window.openSupportChat = function(){
    const btn = document.getElementById('bp-chat-btn');
    if (window.botpressWebChat && typeof window.botpressWebChat.open === 'function'){
      window.botpressWebChat.open();
    } else {
      warn('Open requested but chat not ready yet.');
      if (btn){
        btn.disabled = true;
        btn.textContent = 'Loading…';
        setTimeout(()=>{
          btn.disabled = false;
          btn.textContent = ready ? '💬 Chat (Ready)' : '💬 Chat';
        }, 1200);
      }
    }
  };

  // Kick-off
  ensureScript();
  startPolling(false);
})();
