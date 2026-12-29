/* ==========================================================================
   2027 布達佩斯＋義大利旅遊手帳 V3.2.4 (Build 2026-12-29)
   核心互動、雙模式地圖、離線保險箱與 GAS 五端同步
   （V3.2.4 完整整合修正：
     1. 恢復日式 Zakka 淺亞麻米色頁眉與方格紙底色，配合 black-translucent 維持頂端 y=0 無留白
     2. 自動偵測並補回 iOS 主畫面捷徑 black-translucent 模式被 WebKit 扣除之狀態列高度（82pt/88px），
        根除直向開啟與轉回橫向時底部殘留色塊與裁切，並保留虛擬鍵盤彈出自動頂起輸入框機制
     3. 天數尺 #dayRuler 與底部導覽列改用純水平 scrollTo，排除 iOS scrollIntoView 外層垂直偏移
     4. 直橫切換、鍵盤彈出、背景回前景與圖片載入時，討論室強制錨定最新留言置底；右摺獨立捲動）
   ========================================================================== */
(function () {
  'use strict';

  const LEGACY_KEY_DATA = 'eu2027_v31_data';
  const LEGACY_KEY_CFG = 'eu2027_v31_cfg';
  const LEGACY_KEY_QUEUE = 'eu2027_v31_queue';
  const FALLBACK_VER_KEY = 'eu2027_v32_fb_ver';
  const CURRENT_FB_VER = '324';

  const HUF_TO_EUR = 0.0026;
  const EUR_TO_TWD = 35.5;
  const MEMBERS_LIST = ['Mo爸', 'Kelly媽', 'Peggy'];

  const state = {
    tab: 'today',
    currentDay: 0,
    mapMode: 'svg',
    portraitMapOpen: false,
    cfg: {
      member: 'Mo爸',
      passcode: '',
      gasUrl: DEFAULT_GAS_URL
    },
    data: null,
    queue: [],
    editorCtx: null,
    chatGps: null,
    chatImgBase64: null,
    chatImgMime: null,
    activeBlobUrl: null,
    osmPortrait: null,
    osmLandscape: null,
    osmPortraitLayer: null,
    osmLandscapeLayer: null,
    toastTimer: null
  };

  /* ---------- 基礎工具函式 ---------- */
  function $(id) {
    return document.getElementById(id);
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\x22/g, '&quot;')
      .replace(/\x27/g, '&#39;');
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function toast(msg, duration) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      el.hidden = true;
    }, duration || 2800);
  }

  function cleanHHmm(raw) {
    if (!raw) return '09:00';
    const s = String(raw).trim();
    const m = s.match(/(\d{1,2})\s*[:：.]\s*(\d{2})/);
    if (m) {
      const hh = String(Math.min(23, Math.max(0, parseInt(m[1], 10)))).padStart(2, '0');
      const mm = String(Math.min(59, Math.max(0, parseInt(m[2], 10)))).padStart(2, '0');
      return `${hh}:${mm}`;
    }
    const m2 = s.match(/^(\d{1,2})(\d{2})$/);
    if (m2) {
      return `${m2[1].padStart(2, '0')}:${m2[2]}`;
    }
    return '09:00';
  }

  /**
   * #1 修復：嚴格檢查經緯度是否有效（排除 null、空字串與 0,0 非洲外海假座標）
   */
  function hasValidCoords(lat, lng) {
    if (lat === null || lat === undefined || lat === '' || lng === null || lng === undefined || lng === '') {
      return false;
    }
    if (typeof lat === 'boolean' || typeof lng === 'boolean') return false;
    const nLat = Number(lat);
    const nLng = Number(lng);
    return Number.isFinite(nLat) && Number.isFinite(nLng) && (Math.abs(nLat) > 0.001 || Math.abs(nLng) > 0.001);
  }

  /**
   * #9 解法 B：識別 D16 (2/2–2/3) 隔日清晨台灣桃園抵台項目
   */
  function isD16NextDayTwStop(s) {
    if (!s) return false;
    const idx = Number(s.dayIndex);
    const dLbl = String(s.dateLabel || '');
    if (idx !== 16 && !dLbl.includes('2/3')) return false;
    const combined = `${s.title || ''} ${s.mapQuery || ''}`;
    if (/2\/3|02\/03|桃園|抵台|返家|Taoyuan|TPE/i.test(combined)) return true;
    const hh = parseInt(cleanHHmm(s.time).split(':')[0], 10);
    return Number.isFinite(hh) && hh < 6;
  }

  function compareStopsChronological(a, b) {
    const dDiff = Number(a.dayIndex || 0) - Number(b.dayIndex || 0);
    if (dDiff !== 0) return dDiff;
    const nextA = isD16NextDayTwStop(a) ? 1 : 0;
    const nextB = isD16NextDayTwStop(b) ? 1 : 0;
    if (nextA !== nextB) return nextA - nextB;
    return cleanHHmm(a.time).localeCompare(cleanHHmm(b.time));
  }

  /**
   * #1 修復：為無座標站點推導純淨城市／國家搜尋輔助字（絕不使用含「競技場／維洛納➔米蘭」的主題欄）
   */
  function inferCleanSearchRegion(stop) {
    if (!stop) return '';
    const d = Number(stop.dayIndex || 0);
    const detailTxt = `${stop.title || ''} ${stop.detail || ''}`;
    if (/米蘭|Milan|Milano|Navigli|Brera|Duomo di Milano/i.test(detailTxt)) return 'Milano, Italy';
    if (/維洛納|Verona/i.test(detailTxt)) return 'Verona, Italy';
    if (/威尼斯|Venice|Venezia|Mestre|梅斯特雷|Burano|Murano/i.test(detailTxt)) return 'Venezia, Italy';
    if (/佛羅倫斯|Florence|Firenze/i.test(detailTxt)) return 'Firenze, Italy';
    if (/西恩納|Siena/i.test(detailTxt)) return 'Siena, Italy';
    if (/比薩|Pisa/i.test(detailTxt)) return 'Pisa, Italy';
    if (/羅馬|梵蒂岡|Rome|Roma|Vatican|Monti|Trastevere/i.test(detailTxt)) return 'Roma, Italy';
    if (/布達佩斯|Budapest/i.test(detailTxt)) return 'Budapest, Hungary';
    if (/維也納|Vienna|Wien/i.test(detailTxt)) return 'Wien, Austria';
    if (/桃園|台北|Taiwan|Taoyuan/i.test(detailTxt)) return 'Taiwan';

    if (d === 0) return 'Taiwan';
    if (d === 1 || d === 2) return 'Budapest, Hungary';
    if (d === 3) return cleanHHmm(stop.time) >= '19:30' ? 'Roma, Italy' : 'Budapest, Hungary';
    if (d >= 4 && d <= 6) return 'Roma, Italy';
    if (d === 7 || d === 8 || d === 10 || d === 12 || d === 14) return 'Italy';
    if (d === 9) return 'Firenze, Italy';
    if (d === 11) return 'Venezia, Italy';
    if (d === 13) return 'Milano, Italy';
    if (d === 15) return cleanHHmm(stop.time) >= '13:30' ? 'Wien, Austria' : 'Milano, Italy';
    if (d === 16) return isD16NextDayTwStop(stop) ? 'Taiwan' : 'Wien, Austria';
    return '';
  }

  function buildStopSearchQuery(stop) {
    if (!stop) return '';
    const base = String(stop.mapQuery || stop.title || '').trim();
    if (!base) return '';
    const hasRegion = /Hungary|Italy|Italia|Austria|Taiwan|Budapest|Rome|Roma|Vatican|Florence|Firenze|Venice|Venezia|Mestre|Verona|Milan|Milano|Vienna|Wien|Pisa|Siena|Maranello|Bagnoregio|Burano|Murano|Serravalle|桃園|台北|布達佩斯|羅馬|梵蒂岡|佛羅倫斯|威尼斯|梅斯特雷|維洛納|米蘭|維也納|西恩納|比薩/i.test(base);
    if (hasRegion) return base;
    const region = inferCleanSearchRegion(stop);
    return region ? `${base}, ${region}` : base;
  }

  function singlePointNavUrl(lat, lng, fallbackQuery) {
    if (hasValidCoords(lat, lng)) {
      return `https://www.google.com/maps/dir/?api=1&destination=${Number(lat)},${Number(lng)}`;
    }
    if (fallbackQuery && String(fallbackQuery).trim()) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(String(fallbackQuery).trim())}`;
    }
    return 'https://www.google.com/maps';
  }

  function buildStopNavUrl(stop) {
    if (!stop) return 'https://www.google.com/maps';
    if (hasValidCoords(stop.lat, stop.lng)) {
      return `https://www.google.com/maps/dir/?api=1&destination=${Number(stop.lat)},${Number(stop.lng)}`;
    }
    return singlePointNavUrl(null, null, buildStopSearchQuery(stop));
  }

  function normalizeChatNavUrl(lk) {
    if (!lk) return 'https://www.google.com/maps';
    if (hasValidCoords(lk.lat, lk.lng)) {
      return `https://www.google.com/maps/dir/?api=1&destination=${Number(lk.lat)},${Number(lk.lng)}`;
    }
    const raw = String(lk.navUrl || lk.url || '').trim();
    const coordMatch = raw.match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
    if (coordMatch && hasValidCoords(coordMatch[1], coordMatch[2])) {
      return `https://www.google.com/maps/dir/?api=1&destination=${coordMatch[1]},${coordMatch[2]}`;
    }
    if (raw.startsWith('http')) return raw;
    const label = lk.label || lk.name || '';
    return singlePointNavUrl(null, null, label);
  }

  function haversineMeters(lat1, lng1, lat2, lng2) {
    const toRad = (d) => (d * Math.PI) / 180;
    const R = 6371000;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function fmtDist(meters) {
    if (!Number.isFinite(meters) || meters <= 0) return '';
    if (meters < 1000) return `${Math.round(meters)}m`;
    return `${(meters / 1000).toFixed(1)}km`;
  }

  function nowStamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function todayIsoLocal() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  /* ---------- 純水平置中捲動（取代 scrollIntoView，防止 iOS WebKit 牽動外層隱藏容器垂直偏移） ---------- */
  function centerChildHorizontally(container, child, smooth = true) {
    if (!container || !child) return;
    container.scrollTop = 0;
    const targetLeft = Math.max(
      0,
      child.offsetLeft - (container.clientWidth - child.offsetWidth) / 2
    );
    try {
      container.scrollTo({
        left: targetLeft,
        top: 0,
        behavior: smooth ? 'smooth' : 'auto'
      });
    } catch (e) {
      container.scrollLeft = targetLeft;
    }
  }

  /* ---------- 討論室強制錨定最新留言（支援直橫向旋轉與圖片載入後重算） ---------- */
  function scrollChatToBottom() {
    const box = $('chatList');
    if (!box) return;
    const doScroll = () => {
      if (state.tab === 'chat' && box.scrollHeight >= 0) {
        box.scrollTop = box.scrollHeight;
      }
    };
    doScroll();
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => {
        doScroll();
        setTimeout(doScroll, 60);
        setTimeout(doScroll, 220);
      });
    } else {
      setTimeout(doScroll, 60);
      setTimeout(doScroll, 220);
    }
  }

  /* ---------- 重置所有非捲動外框之殘留垂直偏移（防 iOS WebApp 旋轉後頂部留白或裁切） ---------- */
  function resetOuterScrollOffsets() {
    window.scrollTo(0, 0);
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
    const shell = $('appShell');
    if (shell) shell.scrollTop = 0;
    const ws = document.querySelector('.workspace');
    if (ws) ws.scrollTop = 0;
    const cf = document.querySelector('.center-fold');
    if (cf) cf.scrollTop = 0;
    document.querySelectorAll('.view-pane').forEach((p) => {
      p.scrollTop = 0;
    });
    const ruler = $('dayRuler');
    if (ruler) ruler.scrollTop = 0;
  }

  /* ---------- V3.2.4 真實螢幕高度補償（解決 iOS black-translucent 主畫面捷徑直橫切換扣減 82pt 底部色塊） ---------- */
  function isStandaloneWebApp() {
    return Boolean(
      (window.navigator && window.navigator.standalone === true) ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
    );
  }

  function getStandaloneFullScreenHeight(innerW) {
    const sw = Number(window.screen && window.screen.width) || 0;
    const sh = Number(window.screen && window.screen.height) || 0;
    if (sw <= 0 || sh <= 0 || innerW <= 0) return 0;
    const sMax = Math.max(sw, sh);
    const sMin = Math.min(sw, sh);
    // 當 innerWidth 等於螢幕長邊（滿版橫向，排除 Split View 分割視窗），該方向真實滿版高度為短邊 sMin
    if (Math.abs(innerW - sMax) <= 24) {
      return sMin;
    }
    // 當 innerWidth 等於螢幕短邊（滿版直向，排除 Split View 分割視窗），該方向真實滿版高度為長邊 sMax
    if (Math.abs(innerW - sMin) <= 24) {
      return sMax;
    }
    return 0;
  }

  function fixViewportHeight() {
    const vv = window.visualViewport;
    const useVv = Boolean(vv && (!vv.scale || Math.abs(vv.scale - 1) < 0.06));
    const innerW = Math.round(useVv && vv.width ? vv.width : window.innerWidth);
    const rawVh = Math.round(useVv ? vv.height : window.innerHeight);

    const activeEl = document.activeElement;
    const activeTag = activeEl ? activeEl.tagName : '';
    const isEditingInput =
      activeTag === 'INPUT' ||
      activeTag === 'TEXTAREA' ||
      activeTag === 'SELECT' ||
      Boolean(activeEl && activeEl.isContentEditable);

    const standalone = isStandaloneWebApp();
    const fullScreenH = standalone ? getStandaloneFullScreenHeight(innerW) : 0;
    const refFullH = fullScreenH > 0 ? fullScreenH : window.innerHeight;

    // 虛擬鍵盤彈出判定：高度縮減超過 140px（狀態列扣減約 20~90px，鍵盤彈出至少 200px 以上）
    const isKbOpen = Boolean(
      isEditingInput &&
      ((vv && window.innerHeight - vv.height > 110) || (refFullH - rawVh > 140))
    );
    document.body.classList.toggle('kb-open', isKbOpen);

    let targetVh = rawVh;
    if (!isKbOpen && standalone && fullScreenH > targetVh) {
      const deficit = fullScreenH - targetVh;
      // 補回 WebKit 於 black-translucent 主畫面捷徑誤扣之狀態列高度（iPhone Duo 約 82pt / 一般 iPhone 44~59pt）
      if (deficit > 0 && deficit <= 140) {
        targetVh = fullScreenH;
      }
    }

    if (targetVh > 0) {
      document.documentElement.style.setProperty('--app-h', `${targetVh}px`);
    }

    resetOuterScrollOffsets();
    invalidateLeafletMaps();

    if (state.tab === 'chat') {
      scrollChatToBottom();
    }
  }

  function scheduleViewportSync() {
    fixViewportHeight();
    [90, 240, 480, 760].forEach((ms) => {
      setTimeout(fixViewportHeight, ms);
    });
  }

  function invalidateLeafletMaps() {
    [80, 260].forEach((delay) => {
      setTimeout(() => {
        if (state.osmPortrait) state.osmPortrait.invalidateSize();
        if (state.osmLandscape) state.osmLandscape.invalidateSize();
        updateBottomNavIndicators();
      }, delay);
    });
  }

  /* ---------- 本機儲存與 V3.1 / V3.2 無縫升級相容 ---------- */
  function ensureMinimumFallbackCollections(target) {
    const fb = deepClone(FALLBACK_DATA);
    ['itinerary', 'expenses', 'bookings', 'checklist', 'emergency', 'discussion', 'pendingProposals'].forEach((k) => {
      if (!Array.isArray(target[k])) target[k] = [];
    });
    if (target.itinerary.length === 0) target.itinerary = fb.itinerary;
    if (target.expenses.length === 0) target.expenses = fb.expenses;
    if (target.bookings.length === 0) target.bookings = fb.bookings;
    if (target.checklist.length === 0) target.checklist = fb.checklist;
    if (target.emergency.length === 0) target.emergency = fb.emergency;
    if (target.discussion.length === 0) target.discussion = fb.discussion;
    return target;
  }

  function loadLocal() {
    // 1. 讀取設定（向下相容 eu2027_v31_cfg 免重打統編密碼與成員）
    try {
      const rawCfg = localStorage.getItem(STORAGE_KEY_CFG) || localStorage.getItem(LEGACY_KEY_CFG);
      if (rawCfg) {
        const parsedCfg = JSON.parse(rawCfg);
        state.cfg = {
          member: parsedCfg.member || 'Mo爸',
          passcode: parsedCfg.passcode || '',
          gasUrl: (parsedCfg.gasUrl && parsedCfg.gasUrl.trim()) ? parsedCfg.gasUrl.trim() : DEFAULT_GAS_URL
        };
      }
    } catch (e) {
      console.warn('Config load fallback:', e);
    }

    // 2. 讀取離線佇列
    try {
      const rawQ = localStorage.getItem(STORAGE_KEY_QUEUE) || localStorage.getItem(LEGACY_KEY_QUEUE);
      if (rawQ) {
        const pq = JSON.parse(rawQ);
        if (Array.isArray(pq)) state.queue = pq;
      }
    } catch (e) {
      state.queue = [];
    }

    // 3. 讀取手帳資料（若尚未設密碼且無離線佇列、但底稿版號為舊版，自動換上最新離線底稿）
    try {
      const savedFbVer = localStorage.getItem(FALLBACK_VER_KEY) || '';
      const rawV32 = localStorage.getItem(STORAGE_KEY_DATA);
      if (!state.cfg.passcode && state.queue.length === 0 && savedFbVer !== CURRENT_FB_VER) {
        state.data = ensureMinimumFallbackCollections(deepClone(FALLBACK_DATA));
      } else if (rawV32) {
        state.data = ensureMinimumFallbackCollections(JSON.parse(rawV32));
      } else {
        const rawV31 = localStorage.getItem(LEGACY_KEY_DATA);
        if (rawV31) {
          state.data = ensureMinimumFallbackCollections(JSON.parse(rawV31));
        } else {
          state.data = ensureMinimumFallbackCollections(deepClone(FALLBACK_DATA));
        }
      }
      localStorage.setItem(FALLBACK_VER_KEY, CURRENT_FB_VER);
    } catch (e) {
      state.data = ensureMinimumFallbackCollections(deepClone(FALLBACK_DATA));
    }

    // 若今天正好落在旅程期間，預設定位到對應 Day
    const iso = todayIsoLocal();
    const matchIdx = DAY_ISO_DATES.indexOf(iso);
    if (matchIdx >= 0) {
      state.currentDay = matchIdx;
    } else if (iso === '2027-02-03') {
      state.currentDay = 16;
    }

    saveLocal();
  }

  function saveLocal() {
    try {
      localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(state.cfg));
      localStorage.setItem(STORAGE_KEY_QUEUE, JSON.stringify(state.queue));
      if (state.data) {
        localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify(state.data));
      }
    } catch (e) {
      console.warn('saveLocal error:', e);
    }
  }

  /* ---------- GAS 雲端五端同步與待拍板提案 ---------- */
  function setSyncUI(mode, label) {
    const dot = $('syncDot');
    const lbl = $('lblSync');
    if (dot) {
      dot.className = 'sync-dot ' + (mode || '');
    }
    if (lbl && label) {
      lbl.textContent = label;
    }
  }

  async function apiPost(payload) {
    const url = (state.cfg.gasUrl || DEFAULT_GAS_URL || '').trim();
    if (!url) throw new Error('尚未設定 GAS 同步網址');
    const bodyObj = Object.assign(
      {
        passcode: state.cfg.passcode || '',
        sender: state.cfg.member || 'Mo爸'
      },
      payload
    );
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(bodyObj)
    });
    const json = await resp.json();
    if (!json || json.ok === false) {
      throw new Error((json && json.error) || '伺服器回應異常');
    }
    return json;
  }

  function applyServerPayload(res) {
    if (!res) return;
    if (res.data && typeof res.data === 'object') {
      const incoming = res.data;
      ['itinerary', 'expenses', 'bookings', 'checklist', 'emergency', 'discussion'].forEach((k) => {
        if (Array.isArray(incoming[k]) && (incoming[k].length > 0 || k === 'discussion')) {
          state.data[k] = incoming[k];
        }
      });
      if (Array.isArray(incoming.pendingProposals)) {
        state.data.pendingProposals = incoming.pendingProposals;
      }
    }
    if (Array.isArray(res.pendingProposals)) {
      state.data.pendingProposals = res.pendingProposals;
    }
    saveLocal();
    renderAll();
  }

  async function syncWithServer(forceCheck = false, op = null) {
    if (op) {
      state.queue.push(op);
      saveLocal();
    }

    if (!state.cfg.passcode) {
      setSyncUI('off', state.queue.length ? `待同步(${state.queue.length})` : '待輸密碼');
      if (forceCheck) {
        toast('請先點右上角成員鈕輸入通關密碼（公司統編）');
        openProfileModal();
      }
      return;
    }

    if (!navigator.onLine) {
      setSyncUI('off', state.queue.length ? `離線暫存(${state.queue.length})` : '離線模式');
      if (forceCheck) toast('目前為離線狀態，變更已安全暫存於本機');
      return;
    }

    setSyncUI('busy', forceCheck ? '巡檢中…' : '同步中…');
    try {
      let lastRes = null;
      while (state.queue.length > 0) {
        const nextOp = state.queue[0];
        lastRes = await apiPost({
          action: 'op',
          op: nextOp,
          forceCheck: Boolean(forceCheck && state.queue.length === 1)
        });
        state.queue.shift();
        saveLocal();
      }

      if (!lastRes || forceCheck) {
        lastRes = await apiPost({
          action: 'syncAll',
          forceCheck: Boolean(forceCheck)
        });
      }

      applyServerPayload(lastRes);
      setSyncUI('ok', '已同步');
      if (forceCheck) {
        const pCount = (state.data.pendingProposals || []).length;
        toast(pCount > 0 ? `巡檢完成：發現 ${pCount} 項待拍板變更！` : '✅ 已與雲端母檔＆行事曆完成同步');
      }
    } catch (err) {
      console.warn('syncWithServer error:', err);
      setSyncUI('err', state.queue.length ? `待重試(${state.queue.length})` : '連線失敗');
      if (forceCheck) {
        toast(`同步提醒：${err.message}`);
      }
    }
  }

  async function resolveProposal(proposalId, decision, inlineObj) {
    if (!state.cfg.passcode) {
      toast('請先輸入通關密碼後再拍板變更');
      openProfileModal();
      return;
    }
    setSyncUI('busy', '寫入母檔…');
    try {
      const res = await apiPost({
        action: 'resolveProposal',
        proposalId: proposalId || '',
        decision: decision,
        proposalObj: inlineObj || null
      });
      if (proposalId && Array.isArray(state.data.pendingProposals)) {
        state.data.pendingProposals = state.data.pendingProposals.filter((p) => String(p.id) !== String(proposalId));
      }
      applyServerPayload(res);
      setSyncUI('ok', '已拍板');
      toast(decision === 'APPROVE' ? '✅ 已同意覆蓋旅遊手冊與行事曆！' : '已略過此項變更提案');
    } catch (err) {
      setSyncUI('err', '拍板失敗');
      toast(`處理提案失敗：${err.message}`);
    }
  }

  function renderProposalBanner() {
    const box = $('proposalBanner');
    if (!box) return;
    const list = Array.isArray(state.data && state.data.pendingProposals) ? state.data.pendingProposals : [];
    if (list.length === 0) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    box.hidden = false;
    box.innerHTML = list
      .map((p) => {
        const pid = esc(p.id || '');
        const src = esc(p.source || '喵特助／母檔巡檢');
        const summary = esc(p.summary || p.text || p.message || '偵測到行程或預訂變更提案');
        const tm = p.time ? `<span class="badge">${esc(p.time)}</span>` : '';
        return `
          <div class="proposal-item">
            <div>
              <strong>🔔 待拍板變更（${src}）</strong> ${tm}
              <div style="margin-top:4px;">${summary}</div>
            </div>
            <div class="proposal-actions">
              <button type="button" class="btn-pill btn-sage" data-action="proposal-approve" data-id="${pid}">✅ 同意覆蓋手冊與行事曆</button>
              <button type="button" class="btn-pill btn-outline" data-action="proposal-dismiss" data-id="${pid}">✕ 略過</button>
            </div>
          </div>`;
      })
      .join('');
    fixViewportHeight();
  }

  /* ---------- 7 大主分頁切換與直向底部滑動列連動 ---------- */
  function switchTab(tabName) {
    const validTabs = ['today', 'itinerary', 'bookings', 'chat', 'expenses', 'checklist', 'emergency'];
    const target = validTabs.includes(tabName) ? tabName : 'today';
    state.tab = target;

    document.querySelectorAll('.view-pane').forEach((pane) => {
      pane.classList.toggle('active', pane.id === `view-${target}`);
    });

    document.querySelectorAll('.snav-btn, .bnav-btn').forEach((btn) => {
      const isMatch = btn.getAttribute('data-tab') === target;
      btn.classList.toggle('active', isMatch);
      if (isMatch && btn.classList.contains('bnav-btn')) {
        centerChildHorizontally($('bottomNavTrack'), btn, true);
      }
    });

    const rightFold = $('rightMapFold');
    if (rightFold) {
      rightFold.hidden = !(target === 'today' || target === 'itinerary');
    }

    if (target === 'today') {
      renderToday();
      renderMaps();
    } else if (target === 'itinerary') {
      renderItinerary();
      renderMaps();
    } else if (target === 'bookings') {
      renderBookings();
      renderVault();
    } else if (target === 'chat') {
      renderChat();
      scrollChatToBottom();
    } else if (target === 'expenses') {
      renderExpenses();
    } else if (target === 'checklist') {
      renderChecklist();
    } else if (target === 'emergency') {
      renderEmergency();
    }

    resetOuterScrollOffsets();
    updateBottomNavIndicators();
    invalidateLeafletMaps();
  }

  function updateBottomNavIndicators() {
    const track = $('bottomNavTrack');
    const thumb = $('bottomNavThumb');
    const hintBtn = $('btnNavScrollHint');
    if (!track) return;

    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const cur = Math.max(0, track.scrollLeft);

    if (thumb) {
      if (maxScroll <= 4) {
        thumb.style.width = '100%';
        thumb.style.left = '0%';
      } else {
        const visibleRatio = Math.max(0.26, Math.min(0.85, track.clientWidth / track.scrollWidth));
        const thumbWidthPct = visibleRatio * 100;
        const maxLeftPct = 100 - thumbWidthPct;
        const progress = Math.min(1, Math.max(0, cur / maxScroll));
        thumb.style.width = `${thumbWidthPct.toFixed(1)}%`;
        thumb.style.left = `${(progress * maxLeftPct).toFixed(1)}%`;
      }
    }

    if (hintBtn) {
      const atEnd = maxScroll > 4 && cur >= maxScroll - 14;
      hintBtn.textContent = atEnd ? '❮' : '❯';
      hintBtn.classList.toggle('at-end', atEnd);
      hintBtn.setAttribute('aria-label', atEnd ? '向左滑回前段功能' : '向右滑動查看更多功能');
    }
  }

  /* ---------- ① 今日提醒主頁渲染 ---------- */
  function isBookingConfirmed(statusStr) {
    const s = String(statusStr || '');
    return s.includes('已確認') || s.includes('已開票') || s.includes('已預訂') || s.includes('🟢');
  }

  function renderToday() {
    const heroBox = $('todayHeroBox');
    const deadlinesBox = $('todayDeadlinesList');
    const shortcutsBox = $('todayShortcutsBox');
    const statsBox = $('todayStatsBox');
    if (!heroBox || !state.data) return;

    const now = new Date();
    const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startMid = new Date(2027, 0, 17); // 2027-01-17
    const endMid = new Date(2027, 1, 3); // 2027-02-03
    const diffDays = Math.round((startMid - todayMid) / 86400000);
    const iso = todayIsoLocal();

    let kickerHtml = '';
    let headlineHtml = '';
    let subHtml = '';

    if (todayMid >= startMid && todayMid <= endMid) {
      const dIdx = DAY_ISO_DATES.indexOf(iso) >= 0 ? DAY_ISO_DATES.indexOf(iso) : 16;
      const dm = DAYS_META[dIdx] || { idx: dIdx, date: iso, city: '歐洲旅途' };
      const stopsCount = getDayStops(dIdx).length;
      kickerHtml = `✈️ 歐洲家族旅途進行中 ｜ ${esc(dm.date)}`;
      headlineHtml = `今日為 Day ${dm.idx}：${esc(dm.city)}（共 ${stopsCount} 個行程站點）`;
      subHtml = `點選下方按鈕可立即查看今日路線地圖，或在討論室傳定位呼叫喵特助。`;
    } else if (diffDays > 0) {
      const dm0 = DAYS_META[state.currentDay] || DAYS_META[0];
      kickerHtml = `🐾 2027/01/17 – 02/03 布達佩斯＋義大利 17 日`;
      headlineHtml = `距離 2027/1/17 維也納出發還有 ${diffDays} 天（行前衝刺期）`;
      subHtml = `目前預覽：Day ${dm0.idx}（${esc(dm0.date)}・${esc(dm0.city)}）｜ 三人同行：Mo爸、Kelly媽、Peggy`;
    } else {
      kickerHtml = `🎉 旅程回憶珍藏手帳`;
      headlineHtml = `2027 布達佩斯＋義大利 17 天家族之旅圓滿完成`;
      subHtml = `所有行程路線、共同記帳退稅與憑證紀錄皆已安全保存於手帳中。`;
    }

    heroBox.innerHTML = `
      <span class="hero-kicker">${kickerHtml}</span>
      <h2 class="hero-headline">${headlineHtml}</h2>
      <p class="hero-subtext">${subHtml}</p>
      <div class="hero-actions-row">
        <button type="button" class="btn-pill btn-sage" data-action="goto-tab" data-tab="chat">💬 進入三人討論室</button>
        <button type="button" class="btn-pill btn-outline" data-action="goto-tab" data-tab="itinerary">🗓️ 今日行程＆地圖</button>
      </div>
    `;

    if (deadlinesBox) {
      const cards = [];
      const urgentChecks = (state.data.checklist || []).filter((c) => {
        if (c.done) return false;
        const txt = `${c.group || ''} ${c.title || ''}`;
        return /預辦登機|報到|Ryanair|easyJet|CI063|三證|護照|預訂|旅平險|MID/i.test(txt);
      });

      urgentChecks.slice(0, 4).forEach((c) => {
        cards.push(`
          <div class="deadline-card urgent" data-action="goto-tab" data-tab="checklist">
            <div class="stop-top-row">
              <span class="badge badge-terra">⚠️ 行前必辦未勾選</span>
              <span class="badge">${esc(c.group || '行前清單')}</span>
            </div>
            <div class="deadline-title">${esc(c.title)}</div>
            ${c.note ? `<div class="deadline-desc">${esc(c.note)}</div>` : ''}
          </div>
        `);
      });

      const impStops = (state.data.itinerary || [])
        .filter((s) => s.important === true)
        .slice()
        .sort(compareStopsChronological);

      impStops.slice(0, 6).forEach((s) => {
        const dm = DAYS_META[s.dayIndex] || { date: s.dateLabel || '', city: s.city || '' };
        const dispDate = isD16NextDayTwStop(s) ? '2/3 (三)' : dm.date;
        cards.push(`
          <div class="deadline-card" data-action="jump-day" data-day="${Number(s.dayIndex)}">
            <div class="stop-top-row">
              <span class="badge badge-terra">⏰ 關鍵時限｜Day ${Number(s.dayIndex)}（${esc(dispDate)}）</span>
              <span class="stop-time">${esc(cleanHHmm(s.time))}</span>
            </div>
            <div class="deadline-title">${esc(s.title)}</div>
            ${s.detail ? `<div class="deadline-desc">${esc(s.detail)}</div>` : ''}
          </div>
        `);
      });

      deadlinesBox.innerHTML = cards.length
        ? cards.join('')
        : `<div class="zakka-card">🎉 目前所有預辦登機與必辦時限皆已確認完畢！</div>`;
    }

    if (shortcutsBox) {
      shortcutsBox.innerHTML = `
        <button type="button" class="shortcut-tile" data-action="shortcut-ztl">
          <span>🚗 1/24–1/27 義大利自駕 ZTL 停車場</span>
          <span class="shortcut-tile-sub">直達 Day 7–10 禁行區外圍安全車場導航</span>
        </button>
        <button type="button" class="shortcut-tile" data-action="shortcut-vault">
          <span>🧳 航班合併計重規則（Ryanair 60kg / easyJet 78kg）＆ 離線憑證箱</span>
          <span class="shortcut-tile-sub">查看 PNR 訂位代號與本機 PDF／QR 保險箱</span>
        </button>
        <button type="button" class="shortcut-tile" data-action="shortcut-expense">
          <span>💶 快速記一筆開支 ＆ €70.01 退稅標記</span>
          <span class="shortcut-tile-sub">支援 EUR / TWD / HUF 與集中同箱退稅追蹤</span>
        </button>
        <button type="button" class="shortcut-tile" data-action="shortcut-sync">
          <span>🔄 立即強制巡檢 LINE 喵特助／母檔新變更</span>
          <span class="shortcut-tile-sub">執行 forceCheck 同步最新雲端母檔與提案</span>
        </button>
        <button type="button" class="shortcut-tile" data-action="shortcut-emergency">
          <span>🧰 緊急救難 ＆ 主力信用卡海外掛失專線</span>
          <span class="shortcut-tile-sub">歐盟 112、駐外館處、安達旅平險一鍵直撥</span>
        </button>
      `;
    }

    if (statsBox) {
      const bks = state.data.bookings || [];
      const bkOk = bks.filter((b) => isBookingConfirmed(b.status)).length;
      const chks = state.data.checklist || [];
      const chkOk = chks.filter((c) => Boolean(c.done)).length;
      const expTotals = computeExpenseTotals();

      statsBox.innerHTML = `
        <div class="stat-mini-card" data-action="goto-tab" data-tab="bookings" style="cursor:pointer;">
          <span class="stat-mini-label">✈️ 機酒車門票已確認</span>
          <strong class="stat-mini-val">${bkOk} / ${bks.length} 項</strong>
        </div>
        <div class="stat-mini-card" data-action="goto-tab" data-tab="checklist" style="cursor:pointer;">
          <span class="stat-mini-label">✅ 行前清單已完成</span>
          <strong class="stat-mini-val">${chkOk} / ${chks.length} 項</strong>
        </div>
        <div class="stat-mini-card" data-action="goto-tab" data-tab="expenses" style="cursor:pointer;">
          <span class="stat-mini-label">💶 共同記帳累計</span>
          <strong class="stat-mini-val">€${expTotals.eur.toFixed(2)}（待退稅 ${expTotals.taxCount} 筆）</strong>
        </div>
      `;
    }
  }

  /* ---------- ② 每日行程、ZTL 警示卡與雙模式地圖 ---------- */
  function getDayStops(dayIdx) {
    const idx = Number(dayIdx);
    return (state.data.itinerary || [])
      .filter((s) => Number(s.dayIndex) === idx)
      .slice()
      .sort(compareStopsChronological);
  }

  function selectDay(dayIdx) {
    const idx = Math.max(0, Math.min(DAYS_META.length - 1, Number(dayIdx) || 0));
    state.currentDay = idx;
    renderDayRuler();
    renderItinerary();
    renderMaps();
    const sc = $('itineraryScroll');
    if (sc) sc.scrollTop = 0;
    const rf = $('rightMapFold');
    if (rf) rf.scrollTop = 0;
  }

  function renderDayRuler() {
    const ruler = $('dayRuler');
    if (!ruler) return;
    ruler.innerHTML = DAYS_META.map((dm) => {
      const active = Number(dm.idx) === Number(state.currentDay);
      const shortDate = String(dm.date || '').replace(/^2027\//, '').split('(')[0];
      const shortCity = String(dm.city || '').split('→')[0].split('・')[0].slice(0, 5);
      return `
        <button type="button" class="day-chip${active ? ' active' : ''}" data-action="select-day" data-day="${dm.idx}">
          <span>D${dm.idx}・${esc(shortDate)}</span>
          <span class="day-chip-sub">${esc(shortCity)}</span>
        </button>`;
    }).join('');

    const activeChip = ruler.querySelector('.day-chip.active');
    if (activeChip) {
      centerChildHorizontally(ruler, activeChip, true);
    }
  }

  function renderItinerary() {
    renderDayRuler();
    const dIdx = Number(state.currentDay);
    const dm = DAYS_META[dIdx] || { idx: dIdx, date: '', city: '' };
    const stops = getDayStops(dIdx);

    const titleEl = $('dayTitle');
    const subEl = $('daySub');
    if (titleEl) titleEl.textContent = `Day ${dm.idx}｜${dm.city}`;
    const isoText = dIdx === 16 ? '2027-02-02 ～ 02-03' : (DAY_ISO_DATES[dIdx] || '');
    if (subEl) subEl.textContent = `${dm.date}（${isoText}）・共 ${stops.length} 個停靠站`;

    const ztlBox = $('ztlBox');
    if (ztlBox) {
      const allowedZtlDays = [7, 8, 9, 10];
      const parks = allowedZtlDays.includes(dIdx) ? (DAY_ZTL_PARKING[dIdx] || DAY_ZTL_PARKING[String(dIdx)]) : null;
      if (allowedZtlDays.includes(dIdx) && Array.isArray(parks) && parks.length > 0) {
        ztlBox.hidden = false;
        ztlBox.innerHTML = `
          <div class="ztl-card">
            <h3 class="ztl-title">🚗 義大利自駕 ZTL 禁行區警示＆推薦外圍停車場</h3>
            <div class="ztl-note">請直接導航至下列 ZTL 外圍安全停車場，切勿駛入紅圈白底「Zona Traffico Limitato」標誌路段！</div>
            <div class="ztl-park-list">
              ${parks
                .map((pk) => {
                  const navUrl = singlePointNavUrl(pk.lat, pk.lng, pk.name);
                  return `
                    <div class="ztl-park-item">
                      <div>
                        <strong style="font-size:18px;">🅿️ ${esc(pk.name)}</strong>
                        ${pk.note ? `<div class="pane-desc">${esc(pk.note)}</div>` : ''}
                      </div>
                      <a class="btn-pill btn-terra" href="${esc(navUrl)}" target="_blank" rel="noopener">📍 導航車場</a>
                    </div>`;
                })
                .join('')}
            </div>
          </div>`;
      } else {
        ztlBox.hidden = true;
        ztlBox.innerHTML = '';
      }
    }

    const listEl = $('timelineList');
    if (!listEl) return;

    if (stops.length === 0) {
      listEl.innerHTML = `<div class="zakka-card">本日尚無排定站點，可點右上角「＋ 新增行程」補上。</div>`;
      return;
    }

    listEl.innerHTML = stops
      .map((s, idx) => {
        const hhmm = cleanHHmm(s.time);
        const navUrl = buildStopNavUrl(s);
        const isNextDayTw = isD16NextDayTwStop(s);
        const nextDayBadge = isNextDayTw ? `<span class="badge badge-sage">隔日 2/3（台灣時間）</span>` : '';

        let distBadge = '';
        if (idx > 0 && !isNextDayTw) {
          const prev = stops[idx - 1];
          if (hasValidCoords(prev.lat, prev.lng) && hasValidCoords(s.lat, s.lng)) {
            const dStr = fmtDist(haversineMeters(Number(prev.lat), Number(prev.lng), Number(s.lat), Number(s.lng)));
            if (dStr) distBadge = `<span class="badge">距上站 ${esc(dStr)}</span>`;
          }
        }
        return `
          <article class="stop-card${s.important ? ' important' : ''}">
            <div class="stop-top-row">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="stop-num-badge">${idx + 1}</span>
                <span class="stop-time">${esc(hhmm)}</span>
                ${nextDayBadge}
                ${s.transport ? `<span class="transport-badge">${esc(s.transport)}</span>` : ''}
                ${s.important ? `<span class="badge badge-terra">⭐ 必看時限</span>` : ''}
                ${distBadge}
              </div>
              <div class="stop-actions">
                <a class="btn-pill btn-sage" href="${esc(navUrl)}" target="_blank" rel="noopener">📍 導航</a>
                <button type="button" class="btn-pill btn-outline" data-action="edit-stop" data-id="${esc(s.id)}">✎ 編輯</button>
              </div>
            </div>
            <h3 class="stop-title">${esc(s.title)}</h3>
            ${s.detail ? `<p class="stop-detail">${esc(s.detail)}</p>` : ''}
          </article>`;
      })
      .join('');
  }

  function buildFullDayRouteUrl(dayIdx) {
    const stops = getDayStops(dayIdx);
    const pts = stops
      .filter((s) => !isD16NextDayTwStop(s))
      .map((s) => {
        if (hasValidCoords(s.lat, s.lng)) {
          return `${Number(s.lat)},${Number(s.lng)}`;
        }
        const q = buildStopSearchQuery(s);
        return q ? encodeURIComponent(q) : '';
      })
      .filter(Boolean);

    if (pts.length === 0) return 'https://www.google.com/maps';
    if (pts.length === 1) return `https://www.google.com/maps/dir/?api=1&destination=${pts[0]}`;

    const origin = pts[0];
    const dest = pts[pts.length - 1];
    const waypoints = pts.slice(1, -1).slice(0, 8).join('|');
    const mode = [7, 8, 9, 10].includes(Number(dayIdx)) ? 'driving' : 'walking';
    return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}${waypoints ? `&waypoints=${waypoints}` : ''}&travelmode=${mode}`;
  }

  function drawSvgMap(containerId, stops) {
    const box = $(containerId);
    if (!box) return;

    const valid = stops
      .map((s, i) => ({
        num: i + 1,
        title: s.title || `站點 ${i + 1}`,
        time: cleanHHmm(s.time),
        validCoord: hasValidCoords(s.lat, s.lng),
        lat: Number(s.lat),
        lng: Number(s.lng)
      }))
      .filter((p) => p.validCoord);

    const W = 520;
    const H = 310;
    const padX = 64;
    const padY = 54;

    if (valid.length === 0) {
      box.innerHTML = `
        <svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
          <rect width="${W}" height="${H}" fill="#F6F1E6"/>
          <text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="#5C5147" font-size="18" font-weight="700">本日為長途飛行／彈性移動日（點卡片導航可直接搜尋）</text>
        </svg>`;
      return;
    }

    let minLat = Math.min(...valid.map((p) => p.lat));
    let maxLat = Math.max(...valid.map((p) => p.lat));
    let minLng = Math.min(...valid.map((p) => p.lng));
    let maxLng = Math.max(...valid.map((p) => p.lng));

    const meanLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
    const cosLat = Math.max(0.4, Math.cos(meanLatRad));

    if (maxLat - minLat < 0.004) {
      minLat -= 0.002;
      maxLat += 0.002;
    }
    if (maxLng - minLng < 0.004) {
      minLng -= 0.002;
      maxLng += 0.002;
    }

    const spanX = (maxLng - minLng) * cosLat;
    const spanY = maxLat - minLat;
    const availW = W - padX * 2;
    const availH = H - padY * 2;
    const scale = Math.min(availW / spanX, availH / spanY);

    const usedW = spanX * scale;
    const usedH = spanY * scale;
    const offsetX = (W - usedW) / 2;
    const offsetY = (H - usedH) / 2;

    const pts = valid.map((p) => ({
      ...p,
      x: offsetX + (p.lng - minLng) * cosLat * scale,
      y: H - (offsetY + (p.lat - minLat) * scale)
    }));

    let gridLines = '';
    for (let gx = 26; gx < W; gx += 26) {
      gridLines += `<line x1="${gx}" y1="0" x2="${gx}" y2="${H}" stroke="rgba(180,162,138,0.25)" stroke-width="1"/>`;
    }
    for (let gy = 26; gy < H; gy += 26) {
      gridLines += `<line x1="0" y1="${gy}" x2="${W}" y2="${gy}" stroke="rgba(180,162,138,0.25)" stroke-width="1"/>`;
    }

    let edgesSvg = '';
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const distTxt = fmtDist(haversineMeters(a.lat, a.lng, b.lat, b.lng));
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      edgesSvg += `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="#B85D43" stroke-width="3" stroke-dasharray="7 5" stroke-linecap="round"/>`;
      if (distTxt) {
        const bw = distTxt.length * 9.5 + 16;
        edgesSvg += `
          <g transform="translate(${mx.toFixed(1)}, ${my.toFixed(1)})">
            <rect x="${(-bw / 2).toFixed(1)}" y="-12" width="${bw.toFixed(1)}" height="24" rx="10" fill="#FFFEFA" stroke="#C6B9A6" stroke-width="1.3"/>
            <text x="0" y="5" text-anchor="middle" fill="#5C5147" font-size="14.5" font-weight="800">${esc(distTxt)}</text>
          </g>`;
      }
    }

    let nodesSvg = '';
    pts.forEach((p, idx) => {
      const shortTitle = p.title.length > 10 ? p.title.slice(0, 10) + '…' : p.title;
      const labelAbove = idx % 2 === 0;
      const ly = labelAbove ? p.y - 22 : p.y + 32;
      const clampedX = Math.max(66, Math.min(W - 66, p.x));
      nodesSvg += `
        <g>
          <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="16" fill="#5F7462" stroke="#FFFEFA" stroke-width="3"/>
          <text x="${p.x.toFixed(1)}" y="${(p.y + 5.5).toFixed(1)}" text-anchor="middle" fill="#FFFFFF" font-size="15.5" font-weight="800">${p.num}</text>
          <text x="${clampedX.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" fill="#2F2721" font-size="15.5" font-weight="800" paint-order="stroke" stroke="#FAF7F0" stroke-width="4.5" stroke-linejoin="round">${esc(shortTitle)}</text>
        </g>`;
    });

    box.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="手繪方位路線圖">
        <rect width="${W}" height="${H}" fill="#F6F1E6"/>
        ${gridLines}
        <g transform="translate(${W - 48}, 28)">
          <rect x="-32" y="-16" width="64" height="32" rx="16" fill="#FFFEFA" stroke="#B09F88" stroke-width="1.5"/>
          <text x="0" y="6" text-anchor="middle" fill="#B85D43" font-size="15.5" font-weight="800">▲ 北</text>
        </g>
        ${edgesSvg}
        ${nodesSvg}
      </svg>`;
  }

  function drawOsmMap(which, stops) {
    if (typeof window.L === 'undefined') return;
    const isPortrait = which === 'portrait';
    const containerId = isPortrait ? 'osmMapPortrait' : 'osmMapLandscape';
    const el = $(containerId);
    if (!el || el.hidden) return;

    let mapInst = isPortrait ? state.osmPortrait : state.osmLandscape;
    let layerGrp = isPortrait ? state.osmPortraitLayer : state.osmLandscapeLayer;

    if (!mapInst) {
      mapInst = window.L.map(el, { zoomControl: true }).setView([45.44, 12.32], 6);
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      }).addTo(mapInst);
      layerGrp = window.L.layerGroup().addTo(mapInst);
      if (isPortrait) {
        state.osmPortrait = mapInst;
        state.osmPortraitLayer = layerGrp;
      } else {
        state.osmLandscape = mapInst;
        state.osmLandscapeLayer = layerGrp;
      }
    }

    layerGrp.clearLayers();

    const valid = stops
      .map((s, i) => ({
        rawStop: s,
        num: i + 1,
        title: s.title || '',
        time: cleanHHmm(s.time),
        validCoord: hasValidCoords(s.lat, s.lng),
        lat: Number(s.lat),
        lng: Number(s.lng)
      }))
      .filter((p) => p.validCoord);

    if (valid.length === 0) {
      mapInst.setView([46.2, 14.5], 5);
      setTimeout(() => mapInst.invalidateSize(), 60);
      return;
    }

    const latlngs = [];
    valid.forEach((p) => {
      const ll = [p.lat, p.lng];
      latlngs.push(ll);
      const icon = window.L.divIcon({
        className: 'zakka-osm-pin',
        html: `<div style="width:30px;height:30px;border-radius:50%;background:#5F7462;color:#fff;border:2.5px solid #fff;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:800;box-shadow:0 2px 6px rgba(0,0,0,0.28);">${p.num}</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15]
      });
      const navUrl = buildStopNavUrl(p.rawStop);
      window.L.marker(ll, { icon })
        .bindPopup(
          `<div style="font-size:16px;line-height:1.5;"><strong>${p.num}. ${esc(p.title)}</strong><br>🕒 ${esc(p.time)}<br><a href="${esc(navUrl)}" target="_blank" rel="noopener" style="font-weight:800;color:#5F7462;">📍 開啟 Google 單點導航</a></div>`
        )
        .addTo(layerGrp);
    });

    if (latlngs.length > 1) {
      window.L.polyline(latlngs, { color: '#B85D43', weight: 4, dashArray: '8, 6' }).addTo(layerGrp);
      mapInst.fitBounds(window.L.latLngBounds(latlngs), { padding: [32, 32], maxZoom: 15 });
    } else {
      mapInst.setView(latlngs[0], 14);
    }

    setTimeout(() => mapInst.invalidateSize(), 80);
  }

  function setMapMode(mode) {
    state.mapMode = mode === 'osm' ? 'osm' : 'svg';
    document.querySelectorAll('.btn-mapmode').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-mapmode') === state.mapMode);
    });

    const isOsm = state.mapMode === 'osm';
    if ($('svgMapPortrait')) $('svgMapPortrait').hidden = isOsm;
    if ($('osmMapPortrait')) $('osmMapPortrait').hidden = !isOsm;
    if ($('svgMapLandscape')) $('svgMapLandscape').hidden = isOsm;
    if ($('osmMapLandscape')) $('osmMapLandscape').hidden = !isOsm;

    renderMaps();
  }

  function renderMaps() {
    const stops = getDayStops(state.currentDay);
    if (state.mapMode === 'svg') {
      drawSvgMap('svgMapPortrait', stops);
      drawSvgMap('svgMapLandscape', stops);
    } else {
      if (state.portraitMapOpen) drawOsmMap('portrait', stops);
      drawOsmMap('landscape', stops);
    }

    const stopListEl = $('landscapeStopList');
    if (stopListEl) {
      if (stops.length === 0) {
        stopListEl.innerHTML = `<div class="pane-desc">本日無固定停靠站點</div>`;
      } else {
        stopListEl.innerHTML = stops
          .map((s, idx) => {
            const navUrl = buildStopNavUrl(s);
            const nextTag = isD16NextDayTwStop(s) ? ' (2/3)' : '';
            return `
              <a class="landscape-stop-item" href="${esc(navUrl)}" target="_blank" rel="noopener">
                <span><strong>${idx + 1}. ${esc(cleanHHmm(s.time))}${nextTag}</strong> ${esc(s.title)}</span>
                <span class="badge badge-sage">📍 導航</span>
              </a>`;
          })
          .join('');
      }
    }
  }

  function openStopEditor(stopId) {
    const list = state.data.itinerary || [];
    const existing = stopId ? list.find((x) => String(x.id) === String(stopId)) : null;
    const dIdx = existing ? Number(existing.dayIndex) : Number(state.currentDay);

    state.editorCtx = { kind: 'stop', id: existing ? existing.id : null };
    $('editorTitle').textContent = existing ? '✎ 編輯行程站點' : `＋ 新增 Day ${dIdx} 行程站點`;
    $('btnEditorDelete').hidden = !existing;

    const dayOpts = DAYS_META.map(
      (d) => `<option value="${d.idx}"${Number(d.idx) === dIdx ? ' selected' : ''}>Day ${d.idx}｜${esc(d.date)} ${esc(d.city)}</option>`
    ).join('');

    const hasCoord = existing && hasValidCoords(existing.lat, existing.lng);

    $('editorBody').innerHTML = `
      <div class="form-group">
        <label class="form-label" for="st-day">所屬天數</label>
        <select id="st-day" class="zakka-input">${dayOpts}</select>
      </div>
      <div class="form-group">
        <label class="form-label" for="st-time">時間（HH:mm）</label>
        <input type="time" id="st-time" class="zakka-input" value="${esc(cleanHHmm(existing ? existing.time : '09:30'))}">
      </div>
      <div class="form-group">
        <label class="form-label" for="st-title">景點／行程名稱</label>
        <input type="text" id="st-title" class="zakka-input" value="${esc(existing ? existing.title : '')}" placeholder="例：聖母百花大教堂">
      </div>
      <div class="form-group">
        <label class="form-label" for="st-transport">交通／移動方式</label>
        <input type="text" id="st-transport" class="zakka-input" value="${esc(existing ? existing.transport || '' : '🚶 步行')}" placeholder="例：🚶 步行 / 🚗 自駕 / 🚆 高鐵">
      </div>
      <div class="form-group">
        <label class="form-label" for="st-detail">重點說明與備註</label>
        <textarea id="st-detail" class="zakka-input" rows="3" placeholder="門票、停車或必吃提醒…">${esc(existing ? existing.detail || '' : '')}</textarea>
      </div>
      <div class="form-group">
        <label class="form-label" for="st-mapq">Google 導航關鍵字（建議填「店名＋城市」，免填座標也能精準導航）</label>
        <input type="text" id="st-mapq" class="zakka-input" value="${esc(existing ? existing.mapQuery || '' : '')}" placeholder="例：Trattoria Luzzi, Rome">
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-group">
          <label class="form-label" for="st-lat">緯度 Lat（選填，可留白）</label>
          <input type="number" step="any" id="st-lat" class="zakka-input" value="${hasCoord ? esc(existing.lat) : ''}">
        </div>
        <div class="form-group">
          <label class="form-label" for="st-lng">經度 Lng（選填，可留白）</label>
          <input type="number" step="any" id="st-lng" class="zakka-input" value="${hasCoord ? esc(existing.lng) : ''}">
        </div>
      </div>
      <label class="form-check-row">
        <input type="checkbox" id="st-imp"${existing && existing.important ? ' checked' : ''}>
        <span>⭐ 標記為重要時限提醒（同步顯示於「今日提醒」首頁與行事曆鬧鐘）</span>
      </label>
    `;
    openModal('modalEditor');
  }

  function saveStop() {
    const title = ($('st-title').value || '').trim();
    if (!title) {
      toast('請輸入景點／行程名稱');
      return;
    }
    const dayIndex = Number($('st-day').value) || 0;
    const dm = DAYS_META[dayIndex] || { date: '', city: '' };
    const latRaw = $('st-lat').value.trim();
    const lngRaw = $('st-lng').value.trim();
    const parsedLat = latRaw !== '' ? Number(latRaw) : null;
    const parsedLng = lngRaw !== '' ? Number(lngRaw) : null;
    const validCoord = hasValidCoords(parsedLat, parsedLng);
    const id = (state.editorCtx && state.editorCtx.id) || `IT_${Date.now()}`;

    const payload = {
      id,
      dayIndex,
      dateLabel: dm.date || '',
      city: dm.city || '',
      time: cleanHHmm($('st-time').value),
      transport: ($('st-transport').value || '').trim(),
      title,
      detail: ($('st-detail').value || '').trim(),
      important: Boolean($('st-imp').checked),
      mapQuery: ($('st-mapq').value || '').trim() || title,
      lat: validCoord ? parsedLat : null,
      lng: validCoord ? parsedLng : null
    };

    const arr = state.data.itinerary || [];
    const idx = arr.findIndex((x) => String(x.id) === String(id));
    if (idx >= 0) arr[idx] = payload;
    else arr.push(payload);

    state.currentDay = dayIndex;
    saveLocal();
    closeModal('modalEditor');
    renderAll();
    toast('已儲存行程站點');
    syncWithServer(false, { type: 'saveItinerary', payload });
  }

  function deleteStop(id) {
    if (!id) return;
    state.data.itinerary = (state.data.itinerary || []).filter((x) => String(x.id) !== String(id));
    saveLocal();
    closeModal('modalEditor');
    renderAll();
    toast('已刪除行程站點');
    syncWithServer(false, { type: 'deleteItinerary', id });
  }

  /* ---------- ③ 機酒車憑證（5 大類別下拉選單）＋ IndexedDB 離線憑證保險箱 ---------- */
  function renderBookings() {
    const box = $('bookingsList');
    if (!box || !state.data) return;
    const list = state.data.bookings || [];
    if (list.length === 0) {
      box.innerHTML = `<div class="zakka-card">尚無預訂項目，請點右上角「＋ 新增預訂」。</div>`;
      return;
    }

    box.innerHTML = list
      .map((b) => {
        const confirmed = isBookingConfirmed(b.status);
        const navUrl = b.mapQuery ? singlePointNavUrl(null, null, b.mapQuery) : '';
        return `
          <article class="booking-card">
            <div class="stop-top-row">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="badge">${esc(b.type || '🏨 住宿飯店')}</span>
                <span class="status-badge ${confirmed ? 'status-ok' : 'status-warn'}">${esc(b.status || '🟡 待預訂')}</span>
                ${b.dateRange ? `<span class="badge">${esc(b.dateRange)}</span>` : ''}
              </div>
              <div class="card-actions">
                ${navUrl ? `<a class="btn-pill btn-sage" href="${esc(navUrl)}" target="_blank" rel="noopener">📍 導航</a>` : ''}
                <button type="button" class="btn-pill btn-outline" data-action="edit-booking" data-id="${esc(b.id)}">✎ 編輯</button>
              </div>
            </div>
            <h3 class="booking-title">${esc(b.title)}</h3>
            ${b.code ? `<div>訂位代號／PNR：<span class="booking-code">${esc(b.code)}</span></div>` : ''}
            ${b.detail ? `<p class="booking-detail">${esc(b.detail)}</p>` : ''}
            ${b.note ? `<p class="booking-note">💡 ${esc(b.note)}</p>` : ''}
          </article>`;
      })
      .join('');
  }

  function openBookingEditor(bookingId) {
    const list = state.data.bookings || [];
    const existing = bookingId ? list.find((x) => String(x.id) === String(bookingId)) : null;

    state.editorCtx = { kind: 'booking', id: existing ? existing.id : null };
    $('editorTitle').textContent = existing ? '✎ 編輯機酒車／門票憑證' : '＋ 新增機酒車／門票憑證';
    $('btnEditorDelete').hidden = !existing;

    const baseOptions = Array.isArray(BOOKING_TYPE_OPTIONS) && BOOKING_TYPE_OPTIONS.length === 5
      ? BOOKING_TYPE_OPTIONS.slice()
      : ['🏨 住宿飯店', '✈️ 國際／歐陸航班', '🚗 跨城租車', '🚆 火車／高鐵／巴士', '🎟️ 必搶門票／憑證'];

    const currentType = existing && existing.type ? String(existing.type) : baseOptions[0];
    const typeList = baseOptions.slice();
    if (currentType && !typeList.includes(currentType)) {
      typeList.unshift(currentType);
    }

    const typeOptionsHtml = typeList
      .map((opt) => `<option value="${esc(opt)}"${opt === currentType ? ' selected' : ''}>${esc(opt)}</option>`)
      .join('');

    const statusPresets = ['🟢 已確認', '🟡 待預訂', '🟡 待房東確認', '🔵 待付款／待開票', '⚪ 候補／備案'];
    const curStatus = existing && existing.status ? String(existing.status) : '🟡 待預訂';
    if (!statusPresets.includes(curStatus)) statusPresets.unshift(curStatus);
    const statusOptsHtml = statusPresets
      .map((st) => `<option value="${esc(st)}"${st === curStatus ? ' selected' : ''}>${esc(st)}</option>`)
      .join('');

    $('editorBody').innerHTML = `
      <div class="form-group">
        <label class="form-label" for="bk-type">預訂類別（5 大分類）</label>
        <select id="bk-type" class="zakka-input">${typeOptionsHtml}</select>
      </div>
      <div class="form-group">
        <label class="form-label" for="bk-status">預訂狀態</label>
        <select id="bk-status" class="zakka-input">${statusOptsHtml}</select>
      </div>
      <div class="form-group">
        <label class="form-label" for="bk-title">項目名稱（航班／飯店／租車行／門票）</label>
        <input type="text" id="bk-title" class="zakka-input" value="${esc(existing ? existing.title : '')}" placeholder="例：AC Hotel Firenze（ZTL 外＋自有車庫）">
      </div>
      <div class="form-group">
        <label class="form-label" for="bk-date">日期區間／時段</label>
        <input type="text" id="bk-date" class="zakka-input" value="${esc(existing ? existing.dateRange || '' : '')}" placeholder="例：1/24 – 1/27（3晚）">
      </div>
      <div class="form-group">
        <label class="form-label" for="bk-code">訂位代號／訂單編號（PNR）</label>
        <input type="text" id="bk-code" class="zakka-input" value="${esc(existing ? existing.code || '' : '')}" placeholder="例：T474YC / OCO5245895 / 待訂">
      </div>
      <div class="form-group">
        <label class="form-label" for="bk-detail">規格明細（行李合併計重／房型／取還車點）</label>
        <textarea id="bk-detail" class="zakka-input" rows="2" placeholder="例：三人房、禁菸房、有電梯、含早餐">${esc(existing ? existing.detail || '' : '')}</textarea>
      </div>
      <div class="form-group">
        <label class="form-label" for="bk-mapq">Google Maps 導航地點關鍵字</label>
        <input type="text" id="bk-mapq" class="zakka-input" value="${esc(existing ? existing.mapQuery || '' : '')}" placeholder="例：AC Hotel Firenze">
      </div>
      <div class="form-group">
        <label class="form-label" for="bk-note">重要提醒備註</label>
        <input type="text" id="bk-note" class="zakka-input" value="${esc(existing ? existing.note || '' : '')}" placeholder="例：起飛前完成 App 線上預辦登機">
      </div>
    `;
    openModal('modalEditor');
  }

  function saveBooking() {
    const title = ($('bk-title').value || '').trim();
    if (!title) {
      toast('請輸入預訂項目名稱');
      return;
    }
    const id = (state.editorCtx && state.editorCtx.id) || `BK_${Date.now()}`;
    const payload = {
      id,
      type: $('bk-type').value,
      status: $('bk-status').value,
      dateRange: ($('bk-date').value || '').trim(),
      title,
      code: ($('bk-code').value || '').trim() || '待訂',
      detail: ($('bk-detail').value || '').trim(),
      mapQuery: ($('bk-mapq').value || '').trim(),
      note: ($('bk-note').value || '').trim()
    };

    const arr = state.data.bookings || [];
    const idx = arr.findIndex((x) => String(x.id) === String(id));
    if (idx >= 0) arr[idx] = payload;
    else arr.unshift(payload);

    saveLocal();
    closeModal('modalEditor');
    renderAll();
    toast('已儲存機酒車／門票憑證');
    syncWithServer(false, { type: 'saveBooking', payload });
  }

  function deleteBooking(id) {
    if (!id) return;
    state.data.bookings = (state.data.bookings || []).filter((x) => String(x.id) !== String(id));
    saveLocal();
    closeModal('modalEditor');
    renderAll();
    toast('已刪除預訂項目');
    syncWithServer(false, { type: 'deleteBooking', id });
  }

  /* ---------- IndexedDB EuropeOfflineVaultDB 離線憑證保險箱 ---------- */
  function openVaultDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error('此瀏覽器不支援 IndexedDB 離線資料庫'));
        return;
      }
      const req = window.indexedDB.open('EuropeOfflineVaultDB', 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('files')) {
          db.createObjectStore('files', { keyPath: 'id' });
        }
      };
      req.onsuccess = (e) => resolve(e.target.result);
      req.onerror = (e) => reject(e.target.error || new Error('無法開啟離線憑證箱'));
    });
  }

  async function renderVault() {
    const box = $('vaultList');
    if (!box) return;
    try {
      const db = await openVaultDB();
      const files = await new Promise((resolve, reject) => {
        const tx = db.transaction('files', 'readonly');
        const req = tx.objectStore('files').getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });

      if (files.length === 0) {
        box.innerHTML = `<div class="zakka-card" style="grid-column:1/-1;">目前本機保險箱尚無檔案。建議出發前將「華航／Ryanair／easyJet 登機證、訂房確認單、租車單、羅馬競技場與梵蒂岡 PDF」上傳至此，歐洲地下城或無訊號時也能離線秒開！</div>`;
        return;
      }

      files.sort((a, b) => String(b.id).localeCompare(String(a.id)));
      box.innerHTML = files
        .map((f) => {
          const isImg = String(f.mime || '').startsWith('image/');
          const previewThumb = isImg
            ? `<img class="vault-thumb" src="${f.dataUrl}" alt="${esc(f.name)}">`
            : `<div class="vault-pdf-icon">📄 PDF 離線憑證</div>`;
          return `
            <div class="vault-item-card">
              <div data-action="vault-preview" data-id="${esc(f.id)}" style="cursor:pointer;">
                ${previewThumb}
                <div class="vault-name" style="margin-top:8px;">${esc(f.name)}</div>
                <div class="vault-meta">存入時間：${esc(f.addedAt || '')}</div>
              </div>
              <div class="card-actions">
                <button type="button" class="btn-pill btn-sage" data-action="vault-preview" data-id="${esc(f.id)}">👁️ 預覽</button>
                <button type="button" class="btn-pill btn-outline" data-action="vault-download" data-id="${esc(f.id)}">⬇️ 下載</button>
                <button type="button" class="btn-pill btn-terra" data-action="vault-delete" data-id="${esc(f.id)}">🗑️</button>
              </div>
            </div>`;
        })
        .join('');
    } catch (err) {
      box.innerHTML = `<div class="zakka-card">離線憑證箱讀取失敗：${esc(err.message)}</div>`;
    }
  }

  function dataUrlToBlobUrl(dataUrl) {
    const parts = String(dataUrl).split(',');
    const meta = parts[0] || '';
    const b64 = parts[1] || '';
    const mimeMatch = meta.match(/data:([^;]+)/);
    const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes], { type: mime }));
  }

  async function getVaultFileById(id) {
    const db = await openVaultDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('files', 'readonly');
      const req = tx.objectStore('files').get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function previewVaultFile(id) {
    try {
      const f = await getVaultFileById(id);
      if (!f) {
        toast('找不到該憑證檔案');
        return;
      }
      if (state.activeBlobUrl) {
        URL.revokeObjectURL(state.activeBlobUrl);
        state.activeBlobUrl = null;
      }
      $('vaultPreviewTitle').textContent = f.name || '憑證預覽';
      const body = $('vaultPreviewBody');
      const isPdf = String(f.mime || '').toLowerCase().includes('pdf') || String(f.name || '').toLowerCase().endsWith('.pdf');

      if (isPdf) {
        const blobUrl = dataUrlToBlobUrl(f.dataUrl);
        state.activeBlobUrl = blobUrl;
        body.innerHTML = `
          <div style="margin-bottom:12px;display:flex;gap:10px;flex-wrap:wrap;">
            <a class="btn-pill btn-sage" href="${esc(blobUrl)}" target="_blank" rel="noopener">🔗 全螢幕開啟 PDF</a>
            <a class="btn-pill btn-outline" href="${esc(blobUrl)}" download="${esc(f.name || 'voucher.pdf')}">⬇️ 下載儲存</a>
          </div>
          <iframe src="${esc(blobUrl)}" title="${esc(f.name)}"></iframe>`;
      } else {
        body.innerHTML = `
          <div style="margin-bottom:12px;display:flex;justify-content:flex-end;">
            <a class="btn-pill btn-outline" href="${f.dataUrl}" download="${esc(f.name || 'voucher.jpg')}">⬇️ 下載圖片</a>
          </div>
          <img src="${f.dataUrl}" alt="${esc(f.name)}">`;
      }
      openModal('modalVaultPreview');
    } catch (err) {
      toast(`預覽失敗：${err.message}`);
    }
  }

  async function downloadVaultFile(id) {
    try {
      const f = await getVaultFileById(id);
      if (!f) return;
      const a = document.createElement('a');
      a.href = f.dataUrl;
      a.download = f.name || 'eu2027_voucher';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      toast(`下載失敗：${err.message}`);
    }
  }

  async function deleteVaultFile(id) {
    try {
      const db = await openVaultDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      toast('已從本機憑證箱移除檔案');
      renderVault();
    } catch (err) {
      toast(`刪除失敗：${err.message}`);
    }
  }

  async function handleVaultUpload(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    try {
      const db = await openVaultDB();
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (ev) => resolve(ev.target.result);
          reader.onerror = () => reject(new Error('讀取檔案失敗'));
          reader.readAsDataURL(file);
        });
        await new Promise((resolve, reject) => {
          const tx = db.transaction('files', 'readwrite');
          tx.objectStore('files').put({
            id: `VF_${Date.now()}_${i}`,
            name: file.name,
            mime: file.type || 'application/octet-stream',
            dataUrl,
            addedAt: new Date().toLocaleString('zh-TW', { hour12: false })
          });
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      }
      toast(`✅ 已存入 ${files.length} 份離線憑證！`);
      renderVault();
    } catch (err) {
      toast(`存入憑證失敗：${err.message}`);
    }
  }

  /* ---------- ④ 三人討論室（navLinks 單點導航鈕、GPS、Canvas 壓縮照片、泡泡內拍板） ---------- */
  function renderChat() {
    const box = $('chatList');
    if (!box || !state.data) return;
    const msgs = state.data.discussion || [];

    if (msgs.length === 0) {
      box.innerHTML = `<div class="zakka-card">尚無討論訊息，歡迎留言或拍照問喵特助！</div>`;
      return;
    }

    box.innerHTML = msgs
      .map((m) => {
        const sender = m.sender || m.author || '旅伴';
        const isMe = sender === state.cfg.member;
        const timeStr = m.time || m.createdAt || '';
        const bodyText = m.text || m.message || m.content || '';

        let navHtml = '';
        if (Array.isArray(m.navLinks) && m.navLinks.length > 0) {
          const links = m.navLinks.slice(0, 3);
          navHtml = `<div class="nav-pills-wrap">${links
            .map((lk) => {
              const label = lk.label || lk.name || lk.title || '導航地點';
              const url = normalizeChatNavUrl(lk);
              return `<a class="btn-pill btn-sage" href="${esc(url)}" target="_blank" rel="noopener">📍 ${esc(label)}</a>`;
            })
            .join('')}</div>`;
        } else if (m.navUrl && String(m.navUrl).startsWith('http')) {
          const fallbackUrl = normalizeChatNavUrl({ url: m.navUrl });
          navHtml = `<div class="nav-pills-wrap"><a class="btn-pill btn-sage" href="${esc(fallbackUrl)}" target="_blank" rel="noopener">📍 開啟地圖導航</a></div>`;
        }

        const photoHtml = m.photoPreview
          ? `<img class="chat-photo" src="${m.photoPreview}" alt="討論室附加照片">`
          : '';

        let inlinePropHtml = '';
        let propObj = null;
        if (m.proposalJson) {
          try {
            propObj = typeof m.proposalJson === 'string' ? JSON.parse(m.proposalJson) : m.proposalJson;
          } catch (e) {
            propObj = null;
          }
        } else if (m.proposal && typeof m.proposal === 'object') {
          propObj = m.proposal;
        }

        if (propObj) {
          const encJson = encodeURIComponent(JSON.stringify(propObj));
          const pid = esc(propObj.id || m.proposalId || '');
          const sumTxt = esc(propObj.summary || propObj.title || '喵特助已整理好行程更新提案');
          inlinePropHtml = `
            <div class="inline-proposal-card">
              <div><strong>🐾 待確認行程變更：</strong>${sumTxt}</div>
              <div>
                <button type="button" class="btn-pill btn-sage" data-action="inline-proposal-approve" data-id="${pid}" data-prop="${encJson}">✅ 同意覆蓋手冊與行事曆</button>
              </div>
            </div>`;
        }

        return `
          <div class="chat-bubble${isMe ? ' mine' : ''}">
            <div class="chat-meta">
              <strong>🐾 ${esc(sender)}</strong>
              <span>${esc(timeStr)}</span>
            </div>
            <div>${esc(bodyText)}</div>
            ${photoHtml}
            ${navHtml}
            ${inlinePropHtml}
          </div>`;
      })
      .join('');

    box.querySelectorAll('.chat-photo').forEach((img) => {
      if (!img.complete) {
        img.addEventListener('load', scrollChatToBottom, { once: true });
      }
    });

    scrollChatToBottom();
  }

  function updateChatAttachHint() {
    const hint = $('chatAttachHint');
    if (!hint) return;
    const parts = [];
    if (state.chatGps) {
      parts.push(`📍 已附座標 (${state.chatGps.lat.toFixed(4)}, ${state.chatGps.lng.toFixed(4)})`);
    }
    if (state.chatImgBase64) {
      parts.push(`📷 已附壓縮照片`);
    }
    if (parts.length === 0) {
      hint.hidden = true;
      hint.innerHTML = '';
    } else {
      hint.hidden = false;
      hint.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <span>${esc(parts.join(' ＋ '))}</span>
          <button type="button" class="btn-pill btn-outline" data-action="clear-chat-attach" style="min-height:36px;padding:4px 12px;">✕ 清除附件</button>
        </div>`;
    }
  }

  function attachGpsToChat() {
    if (!navigator.geolocation) {
      toast('此裝置不支援 GPS 定位');
      return;
    }
    toast('正在取得目前 GPS 座標…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        state.chatGps = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude
        };
        updateChatAttachHint();
        toast('📍 已附加目前 GPS 座標！');
      },
      (err) => {
        toast(`無法取得定位：${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function compressChatImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const maxSide = 1280;
          let w = img.width;
          let h = img.height;
          if (w > maxSide || h > maxSide) {
            if (w >= h) {
              h = Math.round((h * maxSide) / w);
              w = maxSide;
            } else {
              w = Math.round((w * maxSide) / h);
              h = maxSide;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
          resolve({
            dataUrl,
            base64: dataUrl.split(',')[1] || '',
            mime: 'image/jpeg'
          });
        };
        img.onerror = () => reject(new Error('圖片解碼失敗'));
        img.src = ev.target.result;
      };
      reader.onerror = () => reject(new Error('讀取圖片失敗'));
      reader.readAsDataURL(file);
    });
  }

  async function sendChatMessage() {
    const inp = $('inpChatText');
    const btn = $('btnSendChat');
    const text = (inp.value || '').trim();
    if (!text && !state.chatGps && !state.chatImgBase64) {
      toast('請輸入訊息、附加定位或拍張菜單／路牌照片');
      return;
    }

    const gpsSnap = state.chatGps ? { ...state.chatGps } : null;
    const imgB64Snap = state.chatImgBase64;
    const imgMimeSnap = state.chatImgMime;

    const localMsg = {
      id: `MSG_${Date.now()}`,
      sender: state.cfg.member,
      time: nowStamp(),
      text: text || (imgB64Snap ? '📷 [傳送照片請喵特助判讀]' : '📍 [分享目前定位]'),
      navLinks: gpsSnap
        ? [{ label: `${state.cfg.member}目前位置`, lat: gpsSnap.lat, lng: gpsSnap.lng }]
        : []
    };
    state.data.discussion = state.data.discussion || [];
    state.data.discussion.push(localMsg);
    inp.value = '';
    state.chatGps = null;
    state.chatImgBase64 = null;
    state.chatImgMime = null;
    updateChatAttachHint();
    saveLocal();
    renderChat();

    if (!state.cfg.passcode || !navigator.onLine) {
      toast(!state.cfg.passcode ? '已記錄本機留言（輸入通關密碼後可連線呼叫喵特助）' : '離線中，留言已先存入本機手帳');
      return;
    }

    btn.disabled = true;
    btn.textContent = '思考中…';
    setSyncUI('busy', '喵特助回覆中…');
    try {
      const payload = {
        action: 'askMeow',
        text: localMsg.text
      };
      if (gpsSnap) {
        payload.lat = gpsSnap.lat;
        payload.lng = gpsSnap.lng;
      }
      if (imgB64Snap) {
        payload.imageBase64 = imgB64Snap;
        payload.imageMime = imgMimeSnap || 'image/jpeg';
      }
      const res = await apiPost(payload);
      applyServerPayload(res);
      setSyncUI('ok', '已同步');
    } catch (err) {
      setSyncUI('err', '連線異常');
      toast(`喵特助連線失敗：${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = '送出';
    }
  }

  /* ---------- ⑤ 記帳退稅（EUR / TWD / HUF ＋ 滿 €70.01 退稅標記） ---------- */
  function computeExpenseTotals() {
    const list = (state.data && state.data.expenses) || [];
    let eurOnly = 0;
    let twdDirect = 0;
    let taxCount = 0;

    list.forEach((e) => {
      const amt = Number(e.amount) || 0;
      const cur = String(e.currency || 'EUR').toUpperCase();
      if (cur === 'EUR') eurOnly += amt;
      else if (cur === 'HUF') eurOnly += amt * HUF_TO_EUR;
      else if (cur === 'TWD') twdDirect += amt;
      if (e.taxFree) taxCount += 1;
    });

    return {
      eur: eurOnly,
      twdTotal: Math.round(twdDirect + eurOnly * EUR_TO_TWD),
      taxCount
    };
  }

  function renderExpenses() {
    if (!state.data) return;
    const totals = computeExpenseTotals();
    if ($('kpiEur')) $('kpiEur').textContent = `€${totals.eur.toFixed(2)}`;
    if ($('kpiTwd')) $('kpiTwd').textContent = `NT$ ${totals.twdTotal.toLocaleString()}`;
    if ($('kpiTax')) $('kpiTax').textContent = `${totals.taxCount} 筆`;

    const box = $('expensesList');
    if (!box) return;
    const list = (state.data.expenses || []).slice().reverse();
    if (list.length === 0) {
      box.innerHTML = `<div class="zakka-card">尚無記帳紀錄，點右上角「＋ 記一筆」開始記錄！</div>`;
      return;
    }

    box.innerHTML = list
      .map((e) => {
        const cur = String(e.currency || 'EUR').toUpperCase();
        const amt = Number(e.amount) || 0;
        const sym = cur === 'EUR' ? '€' : cur === 'TWD' ? 'NT$ ' : 'HUF ';
        const amtFormatted = cur === 'EUR' ? amt.toFixed(2) : Math.round(amt).toLocaleString();
        return `
          <article class="expense-card">
            <div class="expense-top">
              <div>
                <div class="expense-title">${esc(e.title)}</div>
                <div class="expense-meta">
                  <span>📅 ${esc(e.date || '')}</span> ・
                  <span>🏷️ ${esc(e.category || '其他')}</span> ・
                  <span>💳 付款人：<strong>${esc(e.payer || 'Mo爸')}</strong></span>
                </div>
              </div>
              <div class="expense-amount">${sym}${amtFormatted}</div>
            </div>
            ${e.taxFree ? `<div style="margin-top:8px;"><span class="tax-badge">🧾 滿 €70.01 已開退稅單（集中同箱）</span></div>` : ''}
            ${e.note ? `<div class="pane-desc" style="margin-top:6px;">備註：${esc(e.note)}</div>` : ''}
            <div class="card-actions" style="margin-top:10px;justify-content:flex-end;">
              <button type="button" class="btn-pill btn-outline" data-action="delete-expense" data-id="${esc(e.id)}">🗑️ 刪除</button>
            </div>
          </article>`;
      })
      .join('');
  }

  function openExpenseEditor() {
    state.editorCtx = { kind: 'expense', id: null };
    $('editorTitle').textContent = '💶 新增共同記帳＆退稅標記';
    $('btnEditorDelete').hidden = true;

    const payerOpts = MEMBERS_LIST.map(
      (m) => `<option value="${esc(m)}"${m === state.cfg.member ? ' selected' : ''}>${esc(m)}</option>`
    ).join('');

    const catOpts = ['🎟️ 門票／預約', '🍽️ 餐飲美食', '🛍️ 購物退稅', '🚗 交通／加油／停車', '🏨 住宿／城市稅', '📦 其他雜支']
      .map((c) => `<option value="${esc(c)}">${esc(c)}</option>`)
      .join('');

    $('editorBody').innerHTML = `
      <div class="form-group">
        <label class="form-label" for="ex-title">消費項目名稱</label>
        <input type="text" id="ex-title" class="zakka-input" placeholder="例：佛羅倫斯皮件／羅馬晚餐">
      </div>
      <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:10px;">
        <div class="form-group">
          <label class="form-label" for="ex-amount">金額</label>
          <input type="number" step="0.01" inputmode="decimal" id="ex-amount" class="zakka-input" placeholder="0.00">
        </div>
        <div class="form-group">
          <label class="form-label" for="ex-currency">幣別</label>
          <select id="ex-currency" class="zakka-input">
            <option value="EUR">EUR €（歐元）</option>
            <option value="TWD">TWD NT$（台幣）</option>
            <option value="HUF">HUF Ft（福林）</option>
          </select>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-group">
          <label class="form-label" for="ex-payer">付款人</label>
          <select id="ex-payer" class="zakka-input">${payerOpts}</select>
        </div>
        <div class="form-group">
          <label class="form-label" for="ex-date">消費日期</label>
          <input type="date" id="ex-date" class="zakka-input" value="${esc(todayIsoLocal())}">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label" for="ex-cat">分類</label>
        <select id="ex-cat" class="zakka-input">${catOpts}</select>
      </div>
      <label class="form-check-row" style="margin-bottom:14px;">
        <input type="checkbox" id="ex-tax">
        <span>🧾 滿 €70.01 已開退稅單（集中同箱方便維也納機場退稅查驗）</span>
      </label>
      <div class="form-group">
        <label class="form-label" for="ex-note">備註（選填）</label>
        <input type="text" id="ex-note" class="zakka-input" placeholder="例：Global Blue 已刷護照條碼">
      </div>
    `;
    openModal('modalEditor');
  }

  function addExpense() {
    const title = ($('ex-title').value || '').trim();
    const amount = parseFloat($('ex-amount').value);
    if (!title || !Number.isFinite(amount) || amount <= 0) {
      toast('請填寫消費項目與大於 0 的金額');
      return;
    }
    const payload = {
      id: `EX_${Date.now()}`,
      date: ($('ex-date').value || todayIsoLocal()).replace(/-/g, '/'),
      title,
      category: $('ex-cat').value,
      amount,
      currency: $('ex-currency').value,
      payer: $('ex-payer').value,
      taxFree: Boolean($('ex-tax').checked),
      note: ($('ex-note').value || '').trim()
    };

    state.data.expenses = state.data.expenses || [];
    state.data.expenses.push(payload);
    saveLocal();
    closeModal('modalEditor');
    renderAll();
    toast('💶 已新增一筆共同記帳！');
    syncWithServer(false, { type: 'addExpense', payload });
  }

  function deleteExpense(id) {
    if (!id) return;
    state.data.expenses = (state.data.expenses || []).filter((x) => String(x.id) !== String(id));
    saveLocal();
    renderAll();
    toast('已刪除該筆記帳');
    syncWithServer(false, { type: 'deleteExpense', id });
  }

  /* ---------- ⑥ 行前清單（分組渲染、大勾選框、新增與刪除） ---------- */
  function renderChecklist() {
    const box = $('checklistList');
    if (!box || !state.data) return;
    const list = state.data.checklist || [];
    const doneCount = list.filter((c) => Boolean(c.done)).length;

    if ($('chkProgress')) {
      $('chkProgress').textContent = `已完成 ${doneCount} / ${list.length} 項`;
    }

    if (list.length === 0) {
      box.innerHTML = `<div class="zakka-card">尚無行前清單項目，點右上角「＋ 新增項目」建立。</div>`;
      return;
    }

    const groups = new Map();
    list.forEach((item) => {
      const g = item.group || '📋 行前準備';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(item);
    });

    const htmlParts = [];
    groups.forEach((items, gName) => {
      const rowsHtml = items
        .map((c) => {
          const byTxt = c.updatedBy ? `（由 ${esc(c.updatedBy)} 勾選）` : '';
          return `
            <div class="chk-item${c.done ? ' done' : ''}">
              <label class="chk-label-wrap">
                <input type="checkbox" class="chk-box" data-action="toggle-checklist" data-id="${esc(c.id)}"${c.done ? ' checked' : ''}>
                <span>
                  <span class="chk-title">${esc(c.title)}</span>
                  ${c.note || byTxt ? `<span class="chk-note">${esc(c.note || '')} ${byTxt}</span>` : ''}
                </span>
              </label>
              <button type="button" class="btn-pill btn-outline" data-action="delete-checklist" data-id="${esc(c.id)}" aria-label="刪除清單項目" style="padding:6px 12px;">🗑️</button>
            </div>`;
        })
        .join('');

      htmlParts.push(`
        <section class="checklist-group-card">
          <h3 class="group-heading">${esc(gName)}</h3>
          <div>${rowsHtml}</div>
        </section>`);
    });

    box.innerHTML = htmlParts.join('');
  }

  function toggleChecklist(id, done) {
    const item = (state.data.checklist || []).find((c) => String(c.id) === String(id));
    if (!item) return;
    item.done = Boolean(done);
    item.updatedBy = item.done ? state.cfg.member : '';
    saveLocal();
    renderChecklist();
    renderToday();
    syncWithServer(false, {
      type: 'toggleChecklist',
      id: item.id,
      done: item.done,
      updatedBy: item.updatedBy
    });
  }

  function openChecklistEditor() {
    state.editorCtx = { kind: 'checklist', id: null };
    $('editorTitle').textContent = '✅ 新增行前清單項目';
    $('btnEditorDelete').hidden = true;

    const grpPresets = [
      '🔥 行前預訂與預辦登機',
      '🪪 護照與自駕三證',
      '🎟️ 門票與飯店確認',
      '💳 金融退稅與通訊',
      '🧳 隨身裝備與防盜'
    ];
    const grpOpts = grpPresets.map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join('');

    $('editorBody').innerHTML = `
      <div class="form-group">
        <label class="form-label" for="ck-group">所屬分組</label>
        <select id="ck-group" class="zakka-input">${grpOpts}</select>
      </div>
      <div class="form-group">
        <label class="form-label" for="ck-title">待辦／必帶項目名稱</label>
        <input type="text" id="ck-title" class="zakka-input" placeholder="例：準備暖暖包與保溫瓶">
      </div>
      <div class="form-group">
        <label class="form-label" for="ck-note">補充提醒（選填）</label>
        <input type="text" id="ck-note" class="zakka-input" placeholder="例：每人隨身放兩包">
      </div>
    `;
    openModal('modalEditor');
  }

  function addChecklist() {
    const title = ($('ck-title').value || '').trim();
    if (!title) {
      toast('請輸入清單項目名稱');
      return;
    }
    const payload = {
      id: `CK_${Date.now()}`,
      group: $('ck-group').value,
      title,
      done: false,
      note: ($('ck-note').value || '').trim(),
      updatedBy: ''
    };
    state.data.checklist = state.data.checklist || [];
    state.data.checklist.push(payload);
    saveLocal();
    closeModal('modalEditor');
    renderAll();
    toast('已新增行前清單項目');
    syncWithServer(false, { type: 'addChecklist', payload });
  }

  function deleteChecklist(id) {
    if (!id) return;
    state.data.checklist = (state.data.checklist || []).filter((c) => String(c.id) !== String(id));
    saveLocal();
    renderAll();
    toast('已刪除清單項目');
    syncWithServer(false, { type: 'deleteChecklist', id });
  }

  /* ---------- ⑦ 緊急救難（歐盟 112、駐外館處、安達旅平險、主力信用卡掛失一鍵直撥＋編輯／刪除） ---------- */
  function renderEmergency() {
    const box = $('emergencyList');
    if (!box || !state.data) return;
    const list = state.data.emergency || [];
    if (list.length === 0) {
      box.innerHTML = `<div class="zakka-card">尚無緊急聯絡電話，點右上角「＋ 新增專線」建立。</div>`;
      return;
    }

    const groups = new Map();
    list.forEach((em) => {
      const g = em.group || '🚨 緊急救援專線';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(em);
    });

    const htmlParts = [];
    groups.forEach((items, gName) => {
      const rowsHtml = items
        .map((em) => {
          const cleanTel = String(em.phone || '').replace(/[^\d+]/g, '');
          const dialBtn = cleanTel
            ? `<a class="btn-pill btn-terra" href="tel:${esc(cleanTel)}">📞 一鍵直撥</a>`
            : '';
          return `
            <div class="em-item">
              <div style="flex:1 1 240px;">
                <div class="em-title">${esc(em.title)}</div>
                <div class="em-phone">${esc(em.phone || '')}</div>
                ${em.note ? `<div class="em-note">${esc(em.note)}</div>` : ''}
              </div>
              <div class="card-actions">
                ${dialBtn}
                <button type="button" class="btn-pill btn-outline" data-action="edit-emergency" data-id="${esc(em.id)}" aria-label="編輯專線">✎</button>
              </div>
            </div>`;
        })
        .join('');

      htmlParts.push(`
        <section class="emergency-group-card">
          <h3 class="group-heading">${esc(gName)}</h3>
          <div>${rowsHtml}</div>
        </section>`);
    });

    box.innerHTML = htmlParts.join('');
  }

  function openEmergencyEditor(emId) {
    const list = state.data.emergency || [];
    const existing = emId ? list.find((x) => String(x.id) === String(emId)) : null;

    state.editorCtx = { kind: 'emergency', id: existing ? existing.id : null };
    $('editorTitle').textContent = existing ? '✎ 編輯緊急救難／掛失專線' : '＋ 新增緊急救難／掛失專線';
    $('btnEditorDelete').hidden = !existing;

    const grpPresets = [
      '🚨 當地緊急報案',
      '🇹🇼 外交部與駐外館處',
      '🏥 海外旅平險救援',
      '💳 信用卡海外緊急掛失'
    ];
    const curGrp = existing && existing.group ? existing.group : grpPresets[2];
    if (!grpPresets.includes(curGrp)) grpPresets.unshift(curGrp);
    const grpOpts = grpPresets
      .map((g) => `<option value="${esc(g)}"${g === curGrp ? ' selected' : ''}>${esc(g)}</option>`)
      .join('');

    $('editorBody').innerHTML = `
      <div class="form-group">
        <label class="form-label" for="em-group">專線分類</label>
        <select id="em-group" class="zakka-input">${grpOpts}</select>
      </div>
      <div class="form-group">
        <label class="form-label" for="em-title">單位／銀行名稱</label>
        <input type="text" id="em-title" class="zakka-input" value="${esc(existing ? existing.title : '')}" placeholder="例：安達產險海外 24h 急難救援">
      </div>
      <div class="form-group">
        <label class="form-label" for="em-phone">直撥電話號碼（含國碼 +886 / +39）</label>
        <input type="tel" id="em-phone" class="zakka-input" value="${esc(existing ? existing.phone || '' : '')}" placeholder="例：+886-2-6623-1688">
      </div>
      <div class="form-group">
        <label class="form-label" for="em-note">保單號碼／備註說明</label>
        <input type="text" id="em-note" class="zakka-input" value="${esc(existing ? existing.note || '' : '')}" placeholder="例：受理號 TWO2612AA12318F">
      </div>
    `;
    openModal('modalEditor');
  }

  function saveEmergency() {
    const title = ($('em-title').value || '').trim();
    const phone = ($('em-phone').value || '').trim();
    if (!title || !phone) {
      toast('請填寫單位名稱與直撥電話號碼');
      return;
    }
    const id = (state.editorCtx && state.editorCtx.id) || `EM_${Date.now()}`;
    const payload = {
      id,
      group: $('em-group').value,
      title,
      phone,
      note: ($('em-note').value || '').trim()
    };

    const arr = state.data.emergency || [];
    const idx = arr.findIndex((x) => String(x.id) === String(id));
    if (idx >= 0) arr[idx] = payload;
    else arr.push(payload);

    saveLocal();
    closeModal('modalEditor');
    renderAll();
    toast('已儲存緊急聯絡專線');
    syncWithServer(false, { type: 'saveEmergency', payload });
  }

  function deleteEmergency(id) {
    if (!id) return;
    state.data.emergency = (state.data.emergency || []).filter((x) => String(x.id) !== String(id));
    saveLocal();
    closeModal('modalEditor');
    renderAll();
    toast('已刪除緊急專線');
    syncWithServer(false, { type: 'deleteEmergency', id });
  }

  /* ---------- 彈窗與成員身分設定 ---------- */
  function openModal(id) {
    const m = $(id);
    if (m) m.hidden = false;
  }

  function closeModal(id) {
    const m = $(id);
    if (m) m.hidden = true;
    if (id === 'modalVaultPreview' && state.activeBlobUrl) {
      URL.revokeObjectURL(state.activeBlobUrl);
      state.activeBlobUrl = null;
    }
    setTimeout(fixViewportHeight, 60);
  }

  function openProfileModal() {
    document.querySelectorAll('.member-opt').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-member') === state.cfg.member);
    });
    if ($('inpPasscode')) $('inpPasscode').value = state.cfg.passcode || '';
    if ($('inpGasUrl')) $('inpGasUrl').value = state.cfg.gasUrl || DEFAULT_GAS_URL || '';
    openModal('modalProfile');
  }

  function saveProfileModal() {
    const activeMemberBtn = document.querySelector('.member-opt.active');
    if (activeMemberBtn) {
      state.cfg.member = activeMemberBtn.getAttribute('data-member') || 'Mo爸';
    }
    state.cfg.passcode = ($('inpPasscode').value || '').trim();
    const gUrl = ($('inpGasUrl').value || '').trim();
    state.cfg.gasUrl = gUrl || DEFAULT_GAS_URL;

    if ($('lblMember')) $('lblMember').textContent = state.cfg.member;
    saveLocal();
    closeModal('modalProfile');
    renderChat();

    if (state.cfg.passcode) {
      syncWithServer(true);
    } else {
      setSyncUI('off', '待輸密碼');
      toast(`已切換成員為 ${state.cfg.member}`);
    }
  }

  /* ---------- 全域重新渲染 ---------- */
  function renderAll() {
    if ($('lblMember')) $('lblMember').textContent = state.cfg.member || 'Mo爸';
    renderProposalBanner();
    renderToday();
    renderItinerary();
    renderMaps();
    renderBookings();
    renderChat();
    renderExpenses();
    renderChecklist();
    renderEmergency();
  }

  /* ---------- 事件綁定與初始化 ---------- */
  function bindEvents() {
    window.addEventListener('resize', fixViewportHeight);
    window.addEventListener('orientationchange', scheduleViewportSync);
    window.addEventListener('pageshow', scheduleViewportSync);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) scheduleViewportSync();
    });
    if (window.screen && window.screen.orientation && typeof window.screen.orientation.addEventListener === 'function') {
      window.screen.orientation.addEventListener('change', scheduleViewportSync);
    }
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', fixViewportHeight);
      window.visualViewport.addEventListener('scroll', resetOuterScrollOffsets);
    }

    document.addEventListener('focusin', (e) => {
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) {
        setTimeout(fixViewportHeight, 120);
        setTimeout(fixViewportHeight, 320);
      }
    });
    document.addEventListener('focusout', () => {
      setTimeout(fixViewportHeight, 100);
      setTimeout(fixViewportHeight, 320);
    });

    window.addEventListener('online', () => {
      if (state.cfg.passcode) syncWithServer(false);
    });
    window.addEventListener('offline', () => {
      setSyncUI('off', state.queue.length ? `離線暫存(${state.queue.length})` : '離線模式');
    });

    document.querySelectorAll('.snav-btn, .bnav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchTab(btn.getAttribute('data-tab'));
      });
    });

    const bTrack = $('bottomNavTrack');
    if (bTrack) {
      bTrack.addEventListener('scroll', updateBottomNavIndicators, { passive: true });
    }
    const hintBtn = $('btnNavScrollHint');
    if (hintBtn && bTrack) {
      hintBtn.addEventListener('click', () => {
        const maxScroll = Math.max(0, bTrack.scrollWidth - bTrack.clientWidth);
        const atEnd = bTrack.scrollLeft >= maxScroll - 14;
        bTrack.scrollTo({
          left: atEnd ? 0 : Math.min(maxScroll, bTrack.scrollLeft + bTrack.clientWidth * 0.78),
          top: 0,
          behavior: 'smooth'
        });
      });
    }

    if ($('btnOpenProfile')) $('btnOpenProfile').addEventListener('click', openProfileModal);
    if ($('btnSaveProfile')) $('btnSaveProfile').addEventListener('click', saveProfileModal);
    if ($('btnSyncNow')) $('btnSyncNow').addEventListener('click', () => syncWithServer(true));

    document.querySelectorAll('.member-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.member-opt').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    if ($('btnTogglePortraitMap')) {
      $('btnTogglePortraitMap').addEventListener('click', () => {
        state.portraitMapOpen = !state.portraitMapOpen;
        const body = $('portraitMapBody');
        const arrow = $('portraitMapArrow');
        if (body) body.hidden = !state.portraitMapOpen;
        if (arrow) arrow.textContent = state.portraitMapOpen ? '▴' : '▾';
        $('btnTogglePortraitMap').setAttribute('aria-expanded', String(state.portraitMapOpen));
        if (state.portraitMapOpen) {
          renderMaps();
          invalidateLeafletMaps();
        }
      });
    }

    document.querySelectorAll('.btn-mapmode').forEach((btn) => {
      btn.addEventListener('click', () => setMapMode(btn.getAttribute('data-mapmode')));
    });

    const openFullRoute = () => {
      window.open(buildFullDayRouteUrl(state.currentDay), '_blank', 'noopener');
    };
    if ($('btnPortraitRoute')) $('btnPortraitRoute').addEventListener('click', openFullRoute);
    if ($('btnLandscapeRoute')) $('btnLandscapeRoute').addEventListener('click', openFullRoute);

    if ($('btnAddStop')) $('btnAddStop').addEventListener('click', () => openStopEditor(null));
    if ($('btnAddBooking')) $('btnAddBooking').addEventListener('click', () => openBookingEditor(null));
    if ($('btnAddExpense')) $('btnAddExpense').addEventListener('click', openExpenseEditor);
    if ($('btnAddChecklist')) $('btnAddChecklist').addEventListener('click', openChecklistEditor);
    if ($('btnAddEmergency')) $('btnAddEmergency').addEventListener('click', () => openEmergencyEditor(null));

    if ($('btnEditorSave')) {
      $('btnEditorSave').addEventListener('click', () => {
        if (!state.editorCtx) return;
        const k = state.editorCtx.kind;
        if (k === 'stop') saveStop();
        else if (k === 'booking') saveBooking();
        else if (k === 'expense') addExpense();
        else if (k === 'checklist') addChecklist();
        else if (k === 'emergency') saveEmergency();
      });
    }

    if ($('btnEditorDelete')) {
      $('btnEditorDelete').addEventListener('click', () => {
        if (!state.editorCtx || !state.editorCtx.id) return;
        const k = state.editorCtx.kind;
        const id = state.editorCtx.id;
        if (k === 'stop') deleteStop(id);
        else if (k === 'booking') deleteBooking(id);
        else if (k === 'emergency') deleteEmergency(id);
      });
    }

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close-modal')));
    });
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });

    if ($('inpVaultFile')) {
      $('inpVaultFile').addEventListener('change', (e) => {
        handleVaultUpload(e.target.files);
        e.target.value = '';
      });
    }

    if ($('btnAttachGps')) $('btnAttachGps').addEventListener('click', attachGpsToChat);
    if ($('inpChatImg')) {
      $('inpChatImg').addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          toast('正在壓縮照片…');
          const res = await compressChatImage(file);
          state.chatImgBase64 = res.base64;
          state.chatImgMime = res.mime;
          updateChatAttachHint();
          toast('📷 照片已壓縮附加！可輸入問題後送出');
        } catch (err) {
          toast(`照片處理失敗：${err.message}`);
        } finally {
          e.target.value = '';
        }
      });
    }
    if ($('btnSendChat')) $('btnSendChat').addEventListener('click', sendChatMessage);

    document.addEventListener('change', (e) => {
      const t = e.target;
      if (t && t.getAttribute('data-action') === 'toggle-checklist') {
        toggleChecklist(t.getAttribute('data-id'), t.checked);
      }
    });

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const act = btn.getAttribute('data-action');
      const id = btn.getAttribute('data-id');

      if (act === 'goto-tab') {
        switchTab(btn.getAttribute('data-tab'));
      } else if (act === 'jump-day') {
        switchTab('itinerary');
        selectDay(Number(btn.getAttribute('data-day')) || 0);
      } else if (act === 'select-day') {
        selectDay(Number(btn.getAttribute('data-day')) || 0);
      } else if (act === 'shortcut-ztl') {
        switchTab('itinerary');
        selectDay(7);
      } else if (act === 'shortcut-vault') {
        switchTab('bookings');
        setTimeout(() => {
          const vCard = $('vaultSectionCard');
          if (vCard) vCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      } else if (act === 'shortcut-expense') {
        switchTab('expenses');
        openExpenseEditor();
      } else if (act === 'shortcut-sync') {
        syncWithServer(true);
      } else if (act === 'shortcut-emergency') {
        switchTab('emergency');
      } else if (act === 'edit-stop') {
        openStopEditor(id);
      } else if (act === 'edit-booking') {
        openBookingEditor(id);
      } else if (act === 'delete-expense') {
        deleteExpense(id);
      } else if (act === 'delete-checklist') {
        deleteChecklist(id);
      } else if (act === 'edit-emergency') {
        openEmergencyEditor(id);
      } else if (act === 'vault-preview') {
        previewVaultFile(id);
      } else if (act === 'vault-download') {
        downloadVaultFile(id);
      } else if (act === 'vault-delete') {
        deleteVaultFile(id);
      } else if (act === 'clear-chat-attach') {
        state.chatGps = null;
        state.chatImgBase64 = null;
        state.chatImgMime = null;
        updateChatAttachHint();
      } else if (act === 'proposal-approve') {
        resolveProposal(id, 'APPROVE', null);
      } else if (act === 'proposal-dismiss') {
        resolveProposal(id, 'DISMISS', null);
      } else if (act === 'inline-proposal-approve') {
        let parsed = null;
        try {
          parsed = JSON.parse(decodeURIComponent(btn.getAttribute('data-prop') || ''));
        } catch (err) {}
        resolveProposal(id, 'APPROVE', parsed);
      }
    });
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('./sw.js?v=324')
          .then((reg) => {
            if (reg && typeof reg.update === 'function') {
              reg.update().catch(() => {});
            }
          })
          .catch((err) => {
            console.warn('SW register skipped:', err);
          });
      });
    }
  }

  /* ---------- 匯出核心介面至全域供測試與外部呼叫 ---------- */
  window.switchTab = switchTab;
  window.selectDay = selectDay;
  window.syncWithServer = syncWithServer;
  window.resolveProposal = resolveProposal;
  window.saveStop = saveStop;
  window.deleteStop = deleteStop;
  window.saveBooking = saveBooking;
  window.deleteBooking = deleteBooking;
  window.addExpense = addExpense;
  window.deleteExpense = deleteExpense;
  window.toggleChecklist = toggleChecklist;
  window.addChecklist = addChecklist;
  window.deleteChecklist = deleteChecklist;
  window.saveEmergency = saveEmergency;
  window.deleteEmergency = deleteEmergency;

  document.addEventListener('DOMContentLoaded', () => {
    scheduleViewportSync();
    loadLocal();
    bindEvents();
    renderAll();
    renderVault();
    updateBottomNavIndicators();
    registerServiceWorker();

    if (state.cfg.passcode) {
      if (navigator.onLine) {
        syncWithServer(false);
      } else {
        setSyncUI('off', state.queue.length ? `離線暫存(${state.queue.length})` : '離線模式');
      }
    } else {
      setSyncUI('off', state.queue.length ? `待同步(${state.queue.length})` : '待輸密碼');
    }
  });
})();
