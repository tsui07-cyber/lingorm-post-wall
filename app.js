(() => {
  const LS_URL = "lingorm_wall_gas_url";
  const LS_TOKEN = "lingorm_wall_api_token";
  const LS_THEME = "lingorm_wall_theme";
  const PAGE_SIZE = 25;
  const DESKTOP_PLAYER_WIDTH = 760;

  const FOLDERS = [
    "all",
    "linglingkwong",
    "orm.kornnaphat",
    "lingormch3",
    "Hebe Tien",
    "alwayswonder.co",
    "keepsilent.co",
    "koy.narumon",
    "others",
  ];

  const KINDS = [
    { id: "all", label: "全部類型" },
    { id: "story", label: "Story 存檔" },
    { id: "post", label: "Post" },
    { id: "reel", label: "Reel" },
    { id: "threads", label: "Threads" },
  ];

  let allItems = [];
  let filteredItems = [];
  let visibleCount = PAGE_SIZE;
  let activeFolder = "all";
  let activeKind = "all";
  let searchQuery = "";
  let lbZoomed = false;
  let activeVideoCleanup = null;

  const $ = (id) => document.getElementById(id);

  function driveImgUrl(fileId) {
    return `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}=w1200`;
  }

  function driveThumbUrl(fileId) {
    return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w1000`;
  }

  function drivePreviewUrl(fileId) {
    return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`;
  }

  function driveDownloadUrl(fileId) {
    return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
  }

  function driveViewUrl(fileId) {
    return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`;
  }

  function stopActiveVideo(restorePoster = true) {
    if (typeof activeVideoCleanup === "function") {
      const fn = activeVideoCleanup;
      activeVideoCleanup = null;
      fn(restorePoster);
    }
  }

  function mountDesktopDrivePlayer(vbox, m, restorePosterFn, startFullscreen = false) {
    stopActiveVideo(true);

    vbox.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "video-iframe-wrap";

    const iframe = document.createElement("iframe");
    iframe.className = "video-iframe-scaled";
    iframe.src = drivePreviewUrl(m.drive_file_id);
    iframe.allow = "autoplay; fullscreen";
    iframe.allowFullscreen = true;

    const exitBtn = document.createElement("button");
    exitBtn.type = "button";
    exitBtn.className = "fs-exit-btn";
    exitBtn.textContent = "✕ 退出全屏";

    wrap.append(iframe, exitBtn);
    vbox.appendChild(wrap);

    let ro = null;
    let usedNativeFs = false;

    function applyScale() {
      if (!wrap.isConnected) {
        cleanupListeners();
        return;
      }
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      // 只有 iframe 本身進入瀏覽器全螢幕先取消縮放；外層 wrap 全螢幕會保留 760px 電腦版窄控制列
      if (fsEl === iframe) {
        iframe.style.width = "100%";
        iframe.style.height = "100%";
        iframe.style.transform = "none";
        return;
      }
      const w = wrap.clientWidth || Math.min(window.innerWidth - 28, DESKTOP_PLAYER_WIDTH);
      const h = wrap.clientHeight || 500;
      if (w > 0 && w < DESKTOP_PLAYER_WIDTH) {
        const scale = Math.max(0.4, Math.min(1, w / DESKTOP_PLAYER_WIDTH));
        iframe.style.width = `${Math.ceil(w / scale)}px`;
        iframe.style.height = `${Math.ceil(h / scale)}px`;
        iframe.style.transform = `scale(${scale})`;
        iframe.style.transformOrigin = "0 0";
      } else {
        iframe.style.width = "100%";
        iframe.style.height = "100%";
        iframe.style.transform = "none";
      }
    }

    async function enterCustomFullscreen() {
      if (!wrap.isConnected) return;
      wrap.classList.add("is-fullscreen");
      document.body.classList.add("no-scroll");
      usedNativeFs = false;
      const reqFs = wrap.requestFullscreen || wrap.webkitRequestFullscreen;
      if (typeof reqFs === "function") {
        try {
          await reqFs.call(wrap);
          usedNativeFs = true;
        } catch (_) {
          // 瀏覽器不允許原生全螢幕時，自動保留 CSS 滿版覆蓋
        }
      }
      applyScale();
      setTimeout(applyScale, 150);
    }

    function exitCustomFullscreen() {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (fsEl === wrap) {
        const exitFs = document.exitFullscreen || document.webkitExitFullscreen;
        if (typeof exitFs === "function") {
          try { exitFs.call(document); } catch (_) {}
        }
      }
      usedNativeFs = false;
      wrap.classList.remove("is-fullscreen");
      document.body.classList.remove("no-scroll");
      applyScale();
      setTimeout(applyScale, 150);
    }

    function onFsChange() {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (usedNativeFs && fsEl !== wrap) {
        usedNativeFs = false;
        wrap.classList.remove("is-fullscreen");
        document.body.classList.remove("no-scroll");
      }
      applyScale();
      setTimeout(applyScale, 150);
    }

    function onKeyDown(e) {
      if (e.key === "Escape" && wrap.classList.contains("is-fullscreen")) {
        exitCustomFullscreen();
      }
    }

    function cleanupListeners() {
      if (ro) {
        try { ro.disconnect(); } catch (_) {}
        ro = null;
      }
      window.removeEventListener("resize", applyScale);
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
      document.removeEventListener("keydown", onKeyDown);
      document.body.classList.remove("no-scroll");
    }

    exitBtn.onclick = exitCustomFullscreen;

    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(applyScale);
      ro.observe(wrap);
    }
    window.addEventListener("resize", applyScale);
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    document.addEventListener("keydown", onKeyDown);

    applyScale();
    requestAnimationFrame(applyScale);

    const controller = {
      enterFullscreen: enterCustomFullscreen,
      exitFullscreen: exitCustomFullscreen,
    };

    activeVideoCleanup = (shouldRestore) => {
      exitCustomFullscreen();
      cleanupListeners();
      if (shouldRestore && vbox.isConnected && typeof restorePosterFn === "function") {
        restorePosterFn();
      }
    };

    if (startFullscreen) {
      enterCustomFullscreen();
    }

    return controller;
  }

  function formatHkt(isoStr) {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    return d.toLocaleString("zh-HK", {
      timeZone: "Asia/Hong_Kong",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  }

  function initTheme() {
    const saved = localStorage.getItem(LS_THEME) || "light";
    document.documentElement.setAttribute("data-theme", saved);
    $("btnTheme").textContent = saved === "dark" ? "☀️" : "🌙";
  }

  function toggleTheme() {
    const cur = document.documentElement.getAttribute("data-theme") || "light";
    const next = cur === "dark" ? "light" : "dark";
    localStorage.setItem(LS_THEME, next);
    initTheme();
  }

  function renderChips() {
    const folderWrap = $("folderChips");
    folderWrap.innerHTML = "";
    FOLDERS.forEach((f) => {
      const btn = document.createElement("button");
      btn.className = "chip" + (activeFolder === f ? " active" : "");
      if (f === "all") {
        btn.textContent = `全部 (${allItems.length})`;
      } else {
        btn.textContent = f;
      }
      btn.onclick = () => {
        activeFolder = f;
        applyFilter();
      };
      folderWrap.appendChild(btn);
    });

    const storyCount = allItems.filter((i) => i.kind === "story").length;
    const kindWrap = $("kindChips");
    kindWrap.innerHTML = "";
    KINDS.forEach((k) => {
      const btn = document.createElement("button");
      btn.className = "chip" + (activeKind === k.id ? " active" : "");
      btn.textContent = k.id === "story" ? `${k.label} (${storyCount})` : k.label;
      btn.onclick = () => {
        activeKind = k.id;
        applyFilter();
      };
      kindWrap.appendChild(btn);
    });
  }

  function applyFilter() {
    const q = searchQuery.trim().toLowerCase();
    filteredItems = allItems.filter((item) => {
      if (activeFolder !== "all" && item.drive_folder !== activeFolder) return false;
      if (activeKind !== "all" && item.kind !== activeKind) return false;
      if (q) {
        const hay = `${item.caption_original || ""} ${item.caption_zh || ""} ${item.display_name || ""} ${item.username || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    visibleCount = PAGE_SIZE;
    renderChips();
    renderFeed();
  }

  function openLightbox(fileId) {
    lbZoomed = false;
    const img = $("lightboxImg");
    img.style.transform = "scale(1)";
    img.src = driveImgUrl(fileId);
    img.onerror = () => { img.src = driveThumbUrl(fileId); };
    $("lbDownload").href = driveDownloadUrl(fileId);
    $("lightbox").classList.add("open");
  }

  function closeLightbox() {
    $("lightbox").classList.remove("open");
  }

  function buildMediaSection(item) {
    const mediaList = (item.media || []).filter((m) => m.drive_file_id || m.oversized);
    if (!mediaList.length) return null;

    let idx = 0;
    const wrap = document.createElement("div");
    const stage = document.createElement("div");
    stage.className = "media-stage";
    const toolbar = document.createElement("div");
    toolbar.className = "media-toolbar";

    function renderSlide() {
      const m = mediaList[idx];
      stage.innerHTML = "";
      toolbar.innerHTML = "";

      let openVideoFullscreen = null;

      if (mediaList.length > 1) {
        const counter = document.createElement("span");
        counter.className = "carousel-counter";
        counter.textContent = `${idx + 1} / ${mediaList.length}`;
        stage.appendChild(counter);

        const prev = document.createElement("button");
        prev.className = "carousel-nav prev";
        prev.textContent = "‹";
        prev.onclick = () => {
          idx = (idx - 1 + mediaList.length) % mediaList.length;
          renderSlide();
        };
        const next = document.createElement("button");
        next.className = "carousel-nav next";
        next.textContent = "›";
        next.onclick = () => {
          idx = (idx + 1) % mediaList.length;
          renderSlide();
        };
        stage.append(prev, next);
      }

      if (m.oversized || !m.drive_file_id) {
        const note = document.createElement("div");
        note.className = "empty-state";
        note.textContent = m.oversized
          ? `📦 大檔案已存於電腦本機 media/oversized（${m.filename}）`
          : "⏳ 媒體同步中...";
        stage.appendChild(note);
      } else if (m.type === "video") {
        const vbox = document.createElement("div");
        vbox.className = "video-box";
        let playerCtrl = null;

        function renderPoster() {
          playerCtrl = null;
          vbox.innerHTML = "";
          const poster = document.createElement("img");
          poster.className = "video-poster";
          poster.loading = "lazy";
          poster.src = driveThumbUrl(m.drive_file_id);
          poster.alt = m.filename;

          const overlay = document.createElement("div");
          overlay.className = "play-overlay";
          overlay.innerHTML = `<div class="play-circle">▶</div>`;
          overlay.onclick = () => {
            playerCtrl = mountDesktopDrivePlayer(vbox, m, renderPoster, false);
          };
          vbox.append(poster, overlay);
        }

        openVideoFullscreen = () => {
          if (playerCtrl) {
            playerCtrl.enterFullscreen();
          } else {
            playerCtrl = mountDesktopDrivePlayer(vbox, m, renderPoster, true);
          }
        };

        renderPoster();
        stage.appendChild(vbox);
      } else {
        const img = document.createElement("img");
        img.className = "media-img";
        img.loading = "lazy";
        img.src = driveImgUrl(m.drive_file_id);
        img.alt = m.filename;
        img.onerror = () => { img.src = driveThumbUrl(m.drive_file_id); };
        img.onclick = () => openLightbox(m.drive_file_id);
        stage.appendChild(img);
      }

      const fnEl = document.createElement("span");
      fnEl.className = "media-fn";
      fnEl.textContent = m.filename || "";
      toolbar.appendChild(fnEl);

      if (m.drive_file_id) {
        const links = document.createElement("div");
        links.className = "dl-links";

        if (m.type === "video" && openVideoFullscreen) {
          const fsBtn = document.createElement("button");
          fsBtn.type = "button";
          fsBtn.className = "dl-btn secondary";
          fsBtn.textContent = "⛶ 全屏";
          fsBtn.onclick = openVideoFullscreen;
          links.appendChild(fsBtn);
        }

        const openA = document.createElement("a");
        openA.className = "dl-btn secondary";
        openA.href = driveViewUrl(m.drive_file_id);
        openA.target = "_blank";
        openA.rel = "noopener";
        openA.textContent = "Drive 睇";

        const dlA = document.createElement("a");
        dlA.className = "dl-btn";
        dlA.href = driveDownloadUrl(m.drive_file_id);
        dlA.target = "_blank";
        dlA.rel = "noopener";
        dlA.textContent = m.type === "video" ? "⬇ 原片" : "⬇ 原圖";

        links.append(openA, dlA);
        toolbar.appendChild(links);
      }
    }

    renderSlide();
    wrap.append(stage, toolbar);
    return wrap;
  }

  function renderFeed() {
    stopActiveVideo(false);
    const list = $("feedList");
    list.innerHTML = "";

    if (!filteredItems.length) {
      list.innerHTML = `<div class="empty-state">暫時未有符合條件嘅存檔。</div>`;
      $("btnLoadMore").style.display = "none";
      return;
    }

    const slice = filteredItems.slice(0, visibleCount);
    const frag = document.createDocumentFragment();

    slice.forEach((item) => {
      const card = document.createElement("article");
      card.className = "card";

      const head = document.createElement("div");
      head.className = "card-head";
      const kindBadgeClass =
        item.kind === "story" ? "badge story" : item.platform === "threads" ? "badge threads" : "badge";
      const kindLabel =
        item.platform === "threads" ? "Threads" : (item.kind || "post").toUpperCase();

      head.innerHTML = `
        <div class="author-info">
          <span class="author-name">${escapeHtml(item.display_name || item.username)}</span>
          <span class="post-time">@${escapeHtml(item.username)} · ${escapeHtml(formatHkt(item.posted_at))}</span>
        </div>
        <div class="badges">
          <span class="${kindBadgeClass}">${escapeHtml(kindLabel)}</span>
          ${item.url ? `<a class="orig-link" href="${escapeAttr(item.url)}" target="_blank" rel="noopener">原 Post ↗</a>` : ""}
        </div>
      `;
      card.appendChild(head);

      const mediaEl = buildMediaSection(item);
      if (mediaEl) card.appendChild(mediaEl);

      const body = document.createElement("div");
      body.className = "card-body";

      const orig = (item.caption_original || "").trim();
      const zh = item.caption_zh != null ? String(item.caption_zh).trim() : null;
      const showZh = zh && zh !== orig;

      if (orig) {
        const origBlock = document.createElement("div");
        origBlock.innerHTML = `<p class="cap-label">原文</p><p class="cap-text">${escapeHtml(orig)}</p>`;
        body.appendChild(origBlock);
      } else {
        const emptyCap = document.createElement("p");
        emptyCap.className = "dim-note";
        emptyCap.textContent = "（冇 caption，淨係相／片）";
        body.appendChild(emptyCap);
      }

      if (showZh) {
        const zhBox = document.createElement("div");
        zhBox.className = "zh-box";
        zhBox.innerHTML = `<p class="cap-label">香港中文翻譯</p><p class="cap-text">${escapeHtml(zh)}</p>`;
        body.appendChild(zhBox);
      } else if (zh === null && orig) {
        const pending = document.createElement("p");
        pending.className = "dim-note";
        pending.textContent = "翻譯準備中，下次更新會補返。";
        body.appendChild(pending);
      }

      card.appendChild(body);
      frag.appendChild(card);
    });

    list.appendChild(frag);
    $("btnLoadMore").style.display = filteredItems.length > visibleCount ? "inline-flex" : "none";
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function escapeAttr(s) {
    return escapeHtml(s).replace(/'/g, "&#39;");
  }

  async function fetchFeed() {
    const gasUrl = localStorage.getItem(LS_URL) || "";
    const token = localStorage.getItem(LS_TOKEN) || "";
    if (!gasUrl) {
      $("statsLine").textContent = "請先按右上角 ⚙️ 輸入你的 Apps Script 網址";
      openSettings();
      return;
    }

    $("btnRefresh").textContent = "⏳ 載入中...";
    try {
      const sep = gasUrl.includes("?") ? "&" : "?";
      const url = `${gasUrl}${sep}action=feed&token=${encodeURIComponent(token)}&_t=${Date.now()}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.ok === false) throw new Error(data.error || "驗證失敗");

      allItems = Array.isArray(data.items) ? data.items : [];
      const storyCount = allItems.filter((i) => i.kind === "story").length;
      $("statsLine").textContent = `共 ${allItems.length} 則存檔（Story ${storyCount} 則）`;
      $("updatedLine").textContent = data.updated_at_hkt ? `更新：${formatHkt(data.updated_at_hkt)}` : "";
      applyFilter();
    } catch (err) {
      $("statsLine").textContent = `⚠️ 讀取失敗：${err.message}`;
    } finally {
      $("btnRefresh").textContent = "↻ 更新";
    }
  }

  function openSettings() {
    $("inputGasUrl").value = localStorage.getItem(LS_URL) || "";
    $("inputToken").value = localStorage.getItem(LS_TOKEN) || "";
    $("settingsModal").classList.add("open");
  }

  function closeSettings() {
    $("settingsModal").classList.remove("open");
  }

  // 支援網址參數快速匯入設定（例如 ?url=...&token=...）
  function checkUrlParams() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("url")) {
      localStorage.setItem(LS_URL, params.get("url"));
      if (params.get("token")) localStorage.setItem(LS_TOKEN, params.get("token"));
      window.history.replaceState({}, "", window.location.pathname);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    checkUrlParams();
    initTheme();

    $("btnTheme").onclick = toggleTheme;
    $("btnRefresh").onclick = fetchFeed;
    $("btnSettings").onclick = openSettings;
    $("btnCancelSettings").onclick = closeSettings;
    $("btnSaveSettings").onclick = () => {
      localStorage.setItem(LS_URL, $("inputGasUrl").value.trim());
      localStorage.setItem(LS_TOKEN, $("inputToken").value.trim());
      closeSettings();
      fetchFeed();
    };

    $("searchInput").addEventListener("input", (e) => {
      searchQuery = e.target.value;
      applyFilter();
    });

    $("btnLoadMore").onclick = () => {
      visibleCount += PAGE_SIZE;
      renderFeed();
    };

    $("lbClose").onclick = closeLightbox;
    $("lightbox").onclick = (e) => {
      if (e.target === $("lightbox")) closeLightbox();
    };
    $("lbZoom").onclick = () => {
      lbZoomed = !lbZoomed;
      $("lightboxImg").style.transform = lbZoomed ? "scale(2)" : "scale(1)";
    };

    fetchFeed();
  });
})();
