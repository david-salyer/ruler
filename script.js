    (function () {
      // Application State
      const state = {
        shape: "square", // "square" | "circle"
        unit: "in", // "in" | "cm"
        fill: "hollow", // "hollow" | "solid"
        dimension: "od", // "od" | "id"
        outlineThickness: 2, // px (1..40)
        mode: window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light"
      };

      // DOM References
      const controlBar = document.getElementById("control-bar");
      const stage = document.getElementById("stage");
      const realShape = document.getElementById("real-shape");
      const infoBadge = document.getElementById("info-badge");

      const resWidthInput = document.getElementById("res-width");
      const resHeightInput = document.getElementById("res-height");
      const aspectRatioBtn = document.getElementById("aspect-ratio-btn");
      const screenDiagonalInput = document.getElementById("screen-diagonal");

      const shapeToggle = document.getElementById("shape");
      const squareSizeGroup = document.getElementById("square-size");
      const circleSizeGroup = document.getElementById("circle-size");
      const squareWidthInput = document.getElementById("square-width");
      const squareHeightInput = document.getElementById("square-height");
      const circleDiameterInput = document.getElementById("circle-diameter");
      const unitLabels = document.querySelectorAll(".unit-label");

      const unitToggle = document.getElementById("unit");
      const fillToggle = document.getElementById("fill");
      const fillIconHollow = document.getElementById("fill-icon-hollow");
      const fillIconSolid = document.getElementById("fill-icon-solid");

      const dimensionGroup = document.getElementById("dimension-group");
      const dimensionToggle = document.getElementById("dimension");

      const outlineGroup = document.getElementById("outline");
      const outlineDecreaseBtn = document.getElementById("outline-decrease");
      const outlineIncreaseBtn = document.getElementById("outline-increase");

      const modeToggle = document.getElementById("mode");

      // Custom SVGs for #6 Fill toggle depending on #3 Shape
      const FILL_SVGS = {
        square: {
          hollow:
            '<svg width="16" height="16" viewBox="0 0 18 18" fill="none"><rect x="2.5" y="2.5" width="13" height="13" stroke="currentColor" stroke-width="2" /></svg>',
          solid:
            '<svg width="16" height="16" viewBox="0 0 18 18" fill="none"><rect x="2" y="2" width="14" height="14" fill="currentColor" /></svg>'
        },
        circle: {
          hollow:
            '<svg width="16" height="16" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="6.5" stroke="currentColor" stroke-width="2" /></svg>',
          solid:
            '<svg width="16" height="16" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="7" fill="currentColor" /></svg>'
        }
      };

      // Cookie helpers for persisting user preferences
      function setCookie(name, value, days = 365) {
        try {
          const expires = new Date(Date.now() + days * 864e5).toUTCString();
          document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
        } catch (err) {
          // Ignore cookie write errors in restricted environments
        }
      }

      function getCookie(name) {
        try {
          const prefix = `${encodeURIComponent(name)}=`;
          const parts = document.cookie.split(";");
          for (const part of parts) {
            const trimmed = part.trim();
            if (trimmed.startsWith(prefix)) {
              return decodeURIComponent(trimmed.slice(prefix.length));
            }
          }
        } catch (err) {
          // Ignore cookie read errors in restricted environments
        }
        return null;
      }

      // Update stage height CSS variable dynamically based on header height
      function syncHeaderHeight() {
        const h = controlBar.getBoundingClientRect().height;
        document.documentElement.style.setProperty("--header-height", `${h}px`);
      }

      // Compute greatest common divisor for aspect ratio
      function gcd(a, b) {
        a = Math.abs(Math.round(a));
        b = Math.abs(Math.round(b));
        while (b !== 0) {
          const temp = b;
          b = a % b;
          a = temp;
        }
        return a || 1;
      }

      // Format simplified aspect ratio, mapping common display ratios cleanly
      function getAspectRatioLabel(w, h) {
        if (!w || !h || w <= 0 || h <= 0) return "—";
        const ratio = w / h;
        const common = [
          { r: 16 / 9, label: "16:9" },
          { r: 16 / 10, label: "16:10" },
          { r: 21 / 9, label: "21:9" },
          { r: 32 / 9, label: "32:9" },
          { r: 4 / 3, label: "4:3" },
          { r: 3 / 2, label: "3:2" },
          { r: 5 / 4, label: "5:4" },
          { r: 1 / 1, label: "1:1" },
          { r: 9 / 16, label: "9:16" }
        ];
        for (const item of common) {
          if (Math.abs(ratio - item.r) < 0.025) {
            return item.label;
          }
        }
        const divisor = gcd(w, h);
        const rw = Math.round(w / divisor);
        const rh = Math.round(h / divisor);
        if (rw > 50 || rh > 50) {
          return `${ratio.toFixed(2)}:1`;
        }
        return `${rw}:${rh}`;
      }

      // Detect physical screen resolution and sensible diagonal estimate
      function detectScreenDefaults(forceOverwrite = false) {
        const dpr = window.devicePixelRatio || 1;
        const physicalW = Math.round(window.screen.width * dpr);
        const physicalH = Math.round(window.screen.height * dpr);

        const savedResW = getCookie("rsv_res_w");
        const savedResH = getCookie("rsv_res_h");
        const savedDiagonal = getCookie("rsv_screen_diagonal");

        // User-saved resolution strictly takes priority unless explicitly re-detected
        if (!forceOverwrite && savedResW && savedResH && parseFloat(savedResW) > 0 && parseFloat(savedResH) > 0) {
          resWidthInput.value = savedResW;
          resHeightInput.value = savedResH;
        } else {
          resWidthInput.value = physicalW;
          resHeightInput.value = physicalH;
        }

        // User-saved diagonal strictly takes priority unless explicitly re-detected
        if (!forceOverwrite && savedDiagonal && parseFloat(savedDiagonal) > 0) {
          screenDiagonalInput.value = savedDiagonal;
        } else if (forceOverwrite || !screenDiagonalInput.value) {
          const maxDim = Math.max(physicalW, physicalH);
          let guess = 15.6;
          if (window.screen.width <= 480) {
            guess = 6.1;
          } else if (window.screen.width <= 1024 && dpr >= 2) {
            guess = 10.9;
          } else if (maxDim >= 3840) {
            guess = 27;
          } else if (maxDim >= 2560) {
            guess = 24;
          } else {
            guess = 15.6;
          }
          screenDiagonalInput.value = guess;
        }
        updateAspectRatio();
      }

      // Restore persisted preferences: unit, fill, dimension reference, and outline thickness
      // (mode, shape, and shape size intentionally always start from defaults / auto-detect)
      function loadSavedPreferences() {
        const savedUnit = getCookie("rsv_unit");
        if (savedUnit === "in" || savedUnit === "cm") {
          state.unit = savedUnit;
        }
        const isCm = state.unit === "cm";
        unitToggle.setAttribute("data-state", isCm ? "right" : "left");
        unitToggle.setAttribute("aria-checked", String(isCm));
        unitLabels.forEach((el) => {
          el.textContent = state.unit;
        });

        const savedFill = getCookie("rsv_fill");
        if (savedFill === "hollow" || savedFill === "solid") {
          state.fill = savedFill;
        }

        const savedDimension = getCookie("rsv_dimension");
        if (savedDimension === "od" || savedDimension === "id") {
          state.dimension = savedDimension;
        }

        const savedOutline = parseInt(getCookie("rsv_outline"), 10);
        if (!isNaN(savedOutline) && savedOutline >= 1 && savedOutline <= 40) {
          state.outlineThickness = savedOutline;
        }
      }

      function updateAspectRatio() {
        const w = parseFloat(resWidthInput.value);
        const h = parseFloat(resHeightInput.value);
        aspectRatioBtn.textContent = getAspectRatioLabel(w, h);
      }

      function applyTheme() {
        document.documentElement.setAttribute("data-theme", state.mode);
        const isLight = state.mode === "light";
        modeToggle.setAttribute("data-state", isLight ? "right" : "left");
        modeToggle.setAttribute("aria-checked", String(isLight));
      }

      function updateShapeControls() {
        const isCircle = state.shape === "circle";
        shapeToggle.setAttribute("data-state", isCircle ? "right" : "left");
        shapeToggle.setAttribute("aria-checked", String(isCircle));

        if (isCircle) {
          squareSizeGroup.classList.add("hidden-control");
          circleSizeGroup.classList.remove("hidden-control");
        } else {
          squareSizeGroup.classList.remove("hidden-control");
          circleSizeGroup.classList.add("hidden-control");
        }

        // Update #6 Fill toggle SVGs to match shape
        fillIconHollow.innerHTML = FILL_SVGS[state.shape].hollow;
        fillIconSolid.innerHTML = FILL_SVGS[state.shape].solid;

        syncHeaderHeight();
      }

      function updateFillControls() {
        const isSolid = state.fill === "solid";
        fillToggle.setAttribute("data-state", isSolid ? "right" : "left");
        fillToggle.setAttribute("aria-checked", String(isSolid));

        const isId = state.dimension === "id";
        dimensionToggle.setAttribute("data-state", isId ? "right" : "left");
        dimensionToggle.setAttribute("aria-checked", String(isId));

        if (isSolid) {
          dimensionGroup.classList.add("hidden-control");
          outlineGroup.classList.add("hidden-control");
        } else {
          dimensionGroup.classList.remove("hidden-control");
          outlineGroup.classList.remove("hidden-control");
        }

        outlineDecreaseBtn.disabled = state.outlineThickness <= 1;
        outlineIncreaseBtn.disabled = state.outlineThickness >= 40;
        syncHeaderHeight();
      }

      function roundNice(val) {
        return Math.round(val * 100) / 100;
      }

      function convertUnitValues(newUnit) {
        if (newUnit === state.unit) return;
        const factor = newUnit === "cm" ? 2.54 : 1 / 2.54;

        const sqW = parseFloat(squareWidthInput.value);
        const sqH = parseFloat(squareHeightInput.value);
        const dia = parseFloat(circleDiameterInput.value);

        if (!isNaN(sqW) && sqW > 0) squareWidthInput.value = roundNice(sqW * factor);
        if (!isNaN(sqH) && sqH > 0) squareHeightInput.value = roundNice(sqH * factor);
        if (!isNaN(dia) && dia > 0) circleDiameterInput.value = roundNice(dia * factor);

        state.unit = newUnit;
        const isCm = state.unit === "cm";
        unitToggle.setAttribute("data-state", isCm ? "right" : "left");
        unitToggle.setAttribute("aria-checked", String(isCm));
        unitLabels.forEach((el) => {
          el.textContent = state.unit;
        });
      }

      // Main real-size rendering calculation
      function renderShape() {
        const resW = parseFloat(resWidthInput.value);
        const resH = parseFloat(resHeightInput.value);
        const screenInches = parseFloat(screenDiagonalInput.value);

        if (!resW || !resH || !screenInches || resW <= 0 || resH <= 0 || screenInches <= 0) {
          realShape.style.width = "0px";
          realShape.style.height = "0px";
          infoBadge.textContent = "Enter valid resolution & screen size";
          return;
        }

        const dpr = window.devicePixelRatio || 1;
        const diagPx = Math.sqrt(resW * resW + resH * resH);
        const physicalPPI = diagPx / screenInches;
        const cssPPI = physicalPPI / dpr;

        let targetW, targetH;
        if (state.shape === "circle") {
          const d = parseFloat(circleDiameterInput.value) || 0;
          targetW = d;
          targetH = d;
        } else {
          targetW = parseFloat(squareWidthInput.value) || 0;
          targetH = parseFloat(squareHeightInput.value) || 0;
        }

        // Convert to inches if unit is cm
        const widthIn = state.unit === "cm" ? targetW / 2.54 : targetW;
        const heightIn = state.unit === "cm" ? targetH / 2.54 : targetH;

        const cssW = Math.max(0, widthIn * cssPPI);
        const cssH = Math.max(0, heightIn * cssPPI);

        realShape.style.width = `${cssW}px`;
        realShape.style.height = `${cssH}px`;
        realShape.style.borderRadius = state.shape === "circle" ? "50%" : "0px";

        if (state.fill === "hollow") {
          realShape.style.boxSizing = state.dimension === "id" ? "content-box" : "border-box";
          realShape.style.backgroundColor = "transparent";
          realShape.style.borderWidth = `${state.outlineThickness}px`;
        } else {
          realShape.style.boxSizing = "border-box";
          realShape.style.backgroundColor = "var(--shape-color)";
          realShape.style.borderWidth = "0px";
        }

        // Subtle readout badge
        const sizeLabel =
          state.shape === "circle"
            ? `Ø ${roundNice(targetW)} ${state.unit}`
            : `${roundNice(targetW)} × ${roundNice(targetH)} ${state.unit}`;
        const dimPart = state.fill === "hollow" ? ` (${state.dimension.toUpperCase()})` : "";
        const outlinePart =
          state.fill === "hollow" ? ` · ${state.outlineThickness}px border` : "";
        infoBadge.textContent = `${sizeLabel}${dimPart} · ${Math.round(physicalPPI)} PPI${outlinePart}`;
      }

      // Event Listeners
      resWidthInput.addEventListener("input", () => {
        const val = parseFloat(resWidthInput.value);
        if (!isNaN(val) && val > 0) {
          setCookie("rsv_res_w", val);
          setCookie("rsv_res_h", resHeightInput.value);
        }
        updateAspectRatio();
        renderShape();
      });

      resHeightInput.addEventListener("input", () => {
        const val = parseFloat(resHeightInput.value);
        if (!isNaN(val) && val > 0) {
          setCookie("rsv_res_w", resWidthInput.value);
          setCookie("rsv_res_h", val);
        }
        updateAspectRatio();
        renderShape();
      });

      aspectRatioBtn.addEventListener("click", () => {
        detectScreenDefaults(true);
        setCookie("rsv_res_w", resWidthInput.value);
        setCookie("rsv_res_h", resHeightInput.value);
        setCookie("rsv_screen_diagonal", screenDiagonalInput.value);
        renderShape();
      });

      screenDiagonalInput.addEventListener("input", () => {
        const val = parseFloat(screenDiagonalInput.value);
        if (!isNaN(val) && val > 0) {
          setCookie("rsv_screen_diagonal", val);
        }
        renderShape();
      });

      squareWidthInput.addEventListener("input", renderShape);
      squareHeightInput.addEventListener("input", renderShape);
      circleDiameterInput.addEventListener("input", renderShape);

      shapeToggle.addEventListener("click", () => {
        state.shape = state.shape === "square" ? "circle" : "square";
        updateShapeControls();
        renderShape();
      });

      unitToggle.addEventListener("click", () => {
        const nextUnit = state.unit === "in" ? "cm" : "in";
        convertUnitValues(nextUnit);
        setCookie("rsv_unit", state.unit);
        renderShape();
      });

      fillToggle.addEventListener("click", () => {
        state.fill = state.fill === "hollow" ? "solid" : "hollow";
        setCookie("rsv_fill", state.fill);
        updateFillControls();
        renderShape();
      });

      dimensionToggle.addEventListener("click", () => {
        state.dimension = state.dimension === "od" ? "id" : "od";
        setCookie("rsv_dimension", state.dimension);
        updateFillControls();
        renderShape();
      });

      outlineDecreaseBtn.addEventListener("click", () => {
        if (state.outlineThickness > 1) {
          state.outlineThickness -= 1;
          setCookie("rsv_outline", state.outlineThickness);
          updateFillControls();
          renderShape();
        }
      });

      outlineIncreaseBtn.addEventListener("click", () => {
        if (state.outlineThickness < 40) {
          state.outlineThickness += 1;
          setCookie("rsv_outline", state.outlineThickness);
          updateFillControls();
          renderShape();
        }
      });

      modeToggle.addEventListener("click", () => {
        state.mode = state.mode === "dark" ? "light" : "dark";
        applyTheme();
      });

      window.addEventListener("resize", () => {
        syncHeaderHeight();
        renderShape();
      });

      // Initialize app
      loadSavedPreferences();
      detectScreenDefaults();
      applyTheme();
      updateShapeControls();
      updateFillControls();
      syncHeaderHeight();
      renderShape();
    })();