(function () {
  var hostname = window.location.hostname;
  var isGamePage = hostname === "strada-passo-sera.lexn8.chatgpt.site";
  var isLocalPreview =
    ["localhost", "127.0.0.1", "::1"].includes(hostname) &&
    new URLSearchParams(window.location.search).get("preview") === "1";

  if (
    (!isGamePage && !isLocalPreview) ||
    window.__owdAdBridgeInitialized
  ) {
    return;
  }
  window.__owdAdBridgeInitialized = true;

  var INTERSTITIAL_AD_ID = "ca-app-pub-1800213601722574/7620321638";
  var REWARDED_AD_ID = "ca-app-pub-1800213601722574/5790391332";
  var adMob =
    window.Capacitor &&
    window.Capacitor.Plugins &&
    window.Capacitor.Plugins.AdMob;
  if (
    !adMob &&
    window.Capacitor &&
    typeof window.Capacitor.registerPlugin === "function"
  ) {
    adMob = window.Capacitor.registerPlugin("AdMob");
  }
  var adMobInitialized = false;
  var interstitialReady = false;
  var rewardedAdReady = false;
  var interstitialLoadPromise = null;
  var rewardedAdLoadPromise = null;
  var lastInterstitialAt = 0;
  var crashOverlayVisible = false;
  var crashStateCheckTimer = null;
  var interstitialTimer = null;
  var rewardedAdShowing = false;
  var rewardContinuationTriggered = false;
  var repairAdButton = document.createElement("button");
  repairAdButton.id = "owd-repair-ad";
  repairAdButton.type = "button";
  repairAdButton.textContent = "Watch Ad to Repair & Continue";
  repairAdButton.hidden = true;

  var adStyle = document.createElement("style");
  adStyle.textContent =
    "#owd-repair-ad{position:fixed;z-index:2147483647;left:50%;bottom:max(24px,env(safe-area-inset-bottom));transform:translateX(-50%);max-width:calc(100vw - 32px);min-height:50px;margin:0;padding:0 22px;border:1px solid rgba(255,255,255,.3);border-radius:14px;background:linear-gradient(135deg,#62d391,#2caf6f);color:#07150c;font:700 15px/1.2 system-ui,-apple-system,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.4);cursor:pointer;touch-action:manipulation}" +
    "#owd-repair-ad:disabled{opacity:.7;cursor:wait}" +
    "#owd-repair-ad[hidden]{display:none}";

  (document.head || document.documentElement).appendChild(adStyle);
  (document.body || document.documentElement).appendChild(repairAdButton);

  function preloadInterstitial() {
    if (!adMobInitialized || interstitialReady) {
      return Promise.resolve();
    }
    if (interstitialLoadPromise) {
      return interstitialLoadPromise;
    }

    interstitialLoadPromise = adMob
      .prepareInterstitial({ adId: INTERSTITIAL_AD_ID, immersiveMode: true })
      .then(function () {
        interstitialReady = true;
      })
      .catch(function (error) {
        interstitialReady = false;
        console.error("Unable to preload the interstitial ad.", error);
      })
      .finally(function () {
        interstitialLoadPromise = null;
      });
    return interstitialLoadPromise;
  }

  function preloadRewardedAd() {
    if (!adMobInitialized || rewardedAdReady) {
      return Promise.resolve();
    }
    if (rewardedAdLoadPromise) {
      return rewardedAdLoadPromise;
    }

    rewardedAdLoadPromise = adMob
      .prepareRewardVideoAd({ adId: REWARDED_AD_ID, immersiveMode: true })
      .then(function () {
        rewardedAdReady = true;
      })
      .catch(function (error) {
        rewardedAdReady = false;
        console.error("Unable to preload the rewarded ad.", error);
      })
      .finally(function () {
        rewardedAdLoadPromise = null;
      });
    return rewardedAdLoadPromise;
  }

  function isVisible(element) {
    var style = window.getComputedStyle(element);
    return (
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      element.getClientRects().length > 0
    );
  }

  function continueAfterReward() {
    if (!crashOverlayVisible || rewardContinuationTriggered) {
      return;
    }
    rewardContinuationTriggered = true;

    var retryButton = Array.from(
      document.querySelectorAll("button,a,[role='button']")
    ).find(function (element) {
      if (
        element === repairAdButton ||
        element.closest("#owd-touch-controls") ||
        !isVisible(element)
      ) {
        return false;
      }

      var label =
        element.getAttribute("aria-label") || element.innerText || element.textContent;
      return /\b(retry|continue|restart|try again|play again)\b/i.test(label);
    });

    if (retryButton) {
      retryButton.click();
      return;
    }

    ["keydown", "keyup"].forEach(function (type) {
      document.dispatchEvent(
        new KeyboardEvent(type, {
          key: "r",
          code: "KeyR",
          keyCode: 82,
          which: 82,
          bubbles: true,
          cancelable: true,
        })
      );
    });
  }

  function showInterstitialAfterCrash() {
    if (
      !crashOverlayVisible ||
      Date.now() - lastInterstitialAt < 30000
    ) {
      return;
    }
    if (!interstitialReady) {
      preloadInterstitial();
      return;
    }

    lastInterstitialAt = Date.now();
    interstitialReady = false;
    try {
      var showing = adMob.showInterstitial({ adId: INTERSTITIAL_AD_ID });
      preloadInterstitial();
      showing.catch(function (error) {
        console.error("Unable to show the interstitial ad.", error);
        preloadInterstitial();
      });
    } catch (error) {
      console.error("Unable to show the interstitial ad.", error);
      preloadInterstitial();
    }
  }

  function hasCrashOverlay() {
    var text = document.body ? document.body.innerText || "" : "";
    text = text.replace(
      repairAdButton.innerText || repairAdButton.textContent || "",
      ""
    );
    return /\b(game\s*over|gameover|crash(?:ed)?|collision|wreck(?:ed)?|try again|restart|continue)\b/i.test(
      text
    );
  }

  function updateCrashOverlayState() {
    var visible = hasCrashOverlay();
    if (visible === crashOverlayVisible) {
      return;
    }

    crashOverlayVisible = visible;
    repairAdButton.hidden = !visible;
    if (visible) {
      rewardContinuationTriggered = false;
      interstitialTimer = window.setTimeout(showInterstitialAfterCrash, 1000);
    } else {
      window.clearTimeout(interstitialTimer);
    }
  }

  function queueCrashOverlayCheck() {
    window.clearTimeout(crashStateCheckTimer);
    crashStateCheckTimer = window.setTimeout(updateCrashOverlayState, 100);
  }

  function initializeAdMob() {
    if (!adMob || typeof adMob.initialize !== "function") {
      return;
    }

    adMob
      .requestConsentInfo()
      .then(function (consentInfo) {
        if (
          consentInfo.isConsentFormAvailable &&
          consentInfo.status === "REQUIRED"
        ) {
          return adMob.showConsentForm();
        }
        return consentInfo;
      })
      .then(function (consentInfo) {
        if (!consentInfo.canRequestAds) {
          return null;
        }
        return adMob
          .initialize({ initializeForTesting: false })
          .then(function () {
            adMobInitialized = true;
            return Promise.all([
              adMob.addListener("onRewardedVideoAdReward", continueAfterReward),
              adMob.addListener("onRewardedVideoAdDismissed", function () {
                rewardedAdShowing = false;
                preloadRewardedAd();
              }),
              adMob.addListener("onRewardedVideoAdFailedToShow", function (error) {
                rewardedAdShowing = false;
                console.error("Unable to show the rewarded ad.", error);
                preloadRewardedAd();
              }),
              adMob.addListener("interstitialAdDismissed", preloadInterstitial),
              adMob.addListener("interstitialAdFailedToShow", function (error) {
                console.error("Unable to show the interstitial ad.", error);
                preloadInterstitial();
              }),
            ]);
          })
          .then(function () {
            return Promise.all([
              preloadInterstitial(),
              preloadRewardedAd(),
            ]);
          });
      })
      .catch(function (error) {
        console.error("Unable to initialize AdMob.", error);
      });
  }

  repairAdButton.addEventListener("click", function () {
    if (rewardedAdShowing || !adMobInitialized) {
      return;
    }

    rewardedAdShowing = true;
    rewardContinuationTriggered = false;
    repairAdButton.disabled = true;
    Promise.resolve(rewardedAdReady ? null : preloadRewardedAd())
      .then(function () {
        if (!rewardedAdReady) {
          throw new Error("The rewarded ad is not available yet.");
        }
        rewardedAdReady = false;
        return adMob.showRewardVideoAd({ adId: REWARDED_AD_ID });
      })
      .then(function () {
        rewardedAdShowing = false;
        repairAdButton.disabled = false;
      })
      .catch(function (error) {
        rewardedAdShowing = false;
        repairAdButton.disabled = false;
        console.error("Unable to show the rewarded ad.", error);
        preloadRewardedAd();
      });
  });

  var crashObserver = new MutationObserver(queueCrashOverlayCheck);
  crashObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["aria-hidden", "class", "hidden", "style"],
    characterData: true,
    childList: true,
    subtree: true,
  });
  window.setInterval(updateCrashOverlayState, 1000);
  initializeAdMob();

  if (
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
