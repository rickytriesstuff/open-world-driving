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

})();
