(function () {
  var hostname = window.location.hostname;
  var isGamePage = hostname === "strada-passo-sera.lexn8.chatgpt.site";
  var isLocalPreview =
    ["localhost", "127.0.0.1", "::1"].includes(hostname) &&
    new URLSearchParams(window.location.search).get("preview") === "1";

  if (
    (!isGamePage && !isLocalPreview) ||
    document.getElementById("owd-touch-controls") ||
    document.querySelector(
      "[data-touch-controls],[data-mobile-controls],#touch-controls,#mobile-controls,.touch-controls,.mobile-controls"
    )
  ) {
    return;
  }

  var root = document.createElement("div");
  root.id = "owd-touch-controls";
  root.innerHTML =
    '<div class="owd-cluster owd-steer"><button type="button" data-key="a" aria-label="Left">◀<small>LEFT</small></button><button type="button" data-key="d" aria-label="Right">▶<small>RIGHT</small></button></div>' +
    '<div class="owd-cluster owd-drive"><button type="button" data-key="s" aria-label="Brake">BRAKE<small>S</small></button><button type="button" data-key="w" aria-label="Gas / Drive">GAS<small>W</small></button></div>' +
    '<div class="owd-cluster owd-utility"><button type="button" data-key="c" aria-label="Camera">CAM<small>C</small></button><button type="button" data-key="escape" aria-label="Menu">MENU<small>ESC</small></button></div>';

  var style = document.createElement("style");
  style.textContent =
    "#owd-touch-controls{position:fixed;inset:0;z-index:2147483647;pointer-events:none;touch-action:none;font-family:system-ui,-apple-system,sans-serif;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}" +
    "#owd-touch-controls .owd-cluster{position:absolute;display:flex;align-items:flex-end;gap:clamp(8px,2vw,16px);pointer-events:none}" +
    "#owd-touch-controls .owd-cluster button{width:clamp(64px,12vw,92px);height:clamp(64px,12vw,92px);padding:6px;border:1px solid rgba(255,255,255,.35);border-radius:50%;background:rgba(12,18,26,.58);color:#fff;font-size:clamp(12px,2.4vw,16px);font-weight:800;line-height:1.15;text-shadow:0 1px 3px #000;box-shadow:0 3px 12px rgba(0,0,0,.28);pointer-events:auto;touch-action:none;display:flex;flex-direction:column;justify-content:center;align-items:center}" +
    "#owd-touch-controls .owd-cluster button small{margin-top:3px;font-size:10px;letter-spacing:.08em}" +
    "#owd-touch-controls .owd-cluster button:active,#owd-touch-controls .owd-cluster button.owd-pressed{background:rgba(74,163,255,.76);transform:scale(.96)}" +
    "#owd-touch-controls .owd-steer{left:max(14px,env(safe-area-inset-left));bottom:max(18px,env(safe-area-inset-bottom))}" +
    "#owd-touch-controls .owd-drive{right:max(14px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom))}" +
    "#owd-touch-controls .owd-utility{right:max(14px,env(safe-area-inset-right));top:max(14px,env(safe-area-inset-top));align-items:flex-start}" +
    "#owd-touch-controls .owd-utility button{width:clamp(54px,9vw,70px);height:clamp(54px,9vw,70px);font-size:12px}" +
    "@media(max-height:360px){#owd-touch-controls .owd-cluster button{width:58px;height:58px}#owd-touch-controls .owd-utility button{width:48px;height:48px}}";

  (document.head || document.documentElement).appendChild(style);
  (document.body || document.documentElement).appendChild(root);

  function values(name) {
    return name === "escape"
      ? ["Escape", "Escape", 27]
      : [name, "Key" + name.toUpperCase(), name.toUpperCase().charCodeAt(0)];
  }

  function emit(type, name) {
    var value = values(name);
    var event = new KeyboardEvent(type, {
      key: value[0],
      code: value[1],
      keyCode: value[2],
      which: value[2],
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(event);
  }

  var active = [];

  function release(button) {
    if (!button || !button._owdDown) {
      return;
    }

    button._owdDown = false;
    button.classList.remove("owd-pressed");
    emit("keyup", button.dataset.key);
    active = active.filter(function (item) {
      return item !== button;
    });
  }

  root.querySelectorAll("button[data-key]").forEach(function (button) {
    var name = button.dataset.key;

    button.addEventListener("contextmenu", function (event) {
      event.preventDefault();
    });
    button.addEventListener("pointerdown", function (event) {
      event.preventDefault();
      if (button._owdDown) {
        return;
      }

      button._owdDown = true;
      button.classList.add("owd-pressed");
      active.push(button);
      emit("keydown", name);
      button.setPointerCapture(event.pointerId);
    });

    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (type) {
      button.addEventListener(type, function (event) {
        event.preventDefault();
        release(button);
      });
    });
    button.addEventListener("click", function (event) {
      event.preventDefault();
    });
  });

  window.addEventListener("blur", function () {
    active.slice().forEach(release);
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      active.slice().forEach(release);
    }
  });
})();
