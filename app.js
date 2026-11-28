"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const loftButton = document.getElementById("loft");
const shotTargets = document.getElementById("shot-targets");
const timingMarker = document.getElementById("timing-marker");
const scoreElement = document.getElementById("score");
const oversElement = document.getElementById("overs");
const targetElement = document.getElementById("target");
const runsRequiredElement = document.getElementById("runs-required");
const lastBallElement = document.getElementById("last-ball");
const activeBatterElement = document.getElementById("active-batter");
const shotHintElement = document.getElementById("shot-hint");
const statusElement = document.getElementById("status");
const matchResultElement = document.getElementById("match-result");
const resultKickerElement = document.getElementById("result-kicker");
const resultTitleElement = document.getElementById("result-title");
const resultCopyElement = document.getElementById("result-copy");
const playAgainButton = document.getElementById("play-again");
const bonusRewardElement = document.getElementById("bonus-reward");
const bonusTitleElement = document.getElementById("bonus-title");
const bonusDismissalElement = document.getElementById("bonus-dismissal");
const bonusCopyElement = document.getElementById("bonus-copy");
const bonusStateElement = document.getElementById("bonus-state");
const watchAdButton = document.getElementById("watch-ad");
const skipSamratButton = document.getElementById("skip-samrat");
const inningsBreakElement = document.getElementById("innings-break");
const inningsBreakTitle = document.getElementById("innings-break-title");
const inningsBreakDismissal = document.getElementById("innings-break-dismissal");
const inningsBreakOver = document.getElementById("innings-break-over");
const inningsBreakScore = document.getElementById("innings-break-score");
const inningsBreakChase = document.getElementById("innings-break-chase");
const inningsBreakContinue = document.getElementById("innings-break-continue");
const pauseButton = document.getElementById("pause-match");
const gameMenuElement = document.getElementById("game-menu");
const menuHomeElement = document.getElementById("menu-home");
const gameMenuTitleElement = document.getElementById("game-menu-title");
const menuSummaryElement = document.getElementById("menu-summary");
const startResumeButton = document.getElementById("start-resume");
const openHowToPlayButton = document.getElementById("open-how-to-play");
const howToPlayScreenElement = document.getElementById("how-to-play-screen");
const closeHowToPlayButton = document.getElementById("close-how-to-play");
const soundToggleButton = document.getElementById("sound-toggle");
const tutorialElement = document.getElementById("tutorial");
const tutorialMessage = document.getElementById("tutorial-message");
const tutorialContinue = document.getElementById("tutorial-continue");
const tutorialSkip = document.getElementById("tutorial-skip");
const tutorialSkipPaused = document.getElementById("tutorial-skip-paused");
const tutorialSkipGuide = document.getElementById("tutorial-skip-guide");

// Effects and ambience are synthesized locally. The four short callouts below are
// original, locally generated assets—not copied broadcasts, game samples, or an
// imitation of any real commentator. They are deliberately limited to key events.
function createAudioManager() {
  let context = null;
  let masterGain = null;
  let ambienceSource = null;
  let ambienceGain = null;
  let activeVoiceSource = null;
  let voicePreloadStarted = false;
  let voiceCallLockedForBall = false;
  let voicePlaybackEndsAt = 0;
  const voiceBuffers = new Map();
  const voiceCalls = {
    // The voice clips intentionally live at the repository root. This matches the
    // files already on GitHub and prevents a missing-folder request on Pages.
    four: { source: "four.wav", fallbackSeconds: 1.0 },
    six: { source: "six.wav", fallbackSeconds: 1.1 },
    caught: { source: "caught.wav", fallbackSeconds: 1.0 },
    bowled: { source: "bowled.wav", fallbackSeconds: 0.95 }
  };
  let soundEnabled = true;
  let activeEffects = 0;
  const maximumEffects = 3;

  function updateToggle() {
    soundToggleButton.textContent = soundEnabled ? "Sound: On" : "Sound: Off";
    soundToggleButton.setAttribute("aria-pressed", String(soundEnabled));
    soundToggleButton.setAttribute("aria-label", soundEnabled ? "Turn sound off" : "Turn sound on");
  }

  function ensureContextFromGesture() {
    if (!soundEnabled) return false;
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) return false;
    if (!context) {
      context = new AudioContextConstructor();
      masterGain = context.createGain();
      masterGain.gain.value = 0.72;
      masterGain.connect(context.destination);
    }
    if (context.state === "suspended") context.resume().catch(() => {});
    return true;
  }

  function canPlay() {
    return soundEnabled && Boolean(context && masterGain);
  }

  function makeNoiseBuffer(seconds) {
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let previous = 0;
    for (let index = 0; index < length; index += 1) {
      // A gently correlated signal sounds softer and more indoor than raw hiss.
      previous = previous * 0.78 + (Math.random() * 2 - 1) * 0.22;
      data[index] = previous;
    }
    return buffer;
  }

  function duckAmbience(seconds = 0.5, duckLevel = 0.008) {
    if (!ambienceGain || !context) return;
    const now = context.currentTime;
    ambienceGain.gain.cancelScheduledValues(now);
    ambienceGain.gain.setValueAtTime(Math.max(0.012, ambienceGain.gain.value), now);
    ambienceGain.gain.linearRampToValueAtTime(duckLevel, now + 0.035);
    ambienceGain.gain.linearRampToValueAtTime(0.032, now + seconds);
  }

  function reserveEffect(onEnded) {
    if (!canPlay() || activeEffects >= maximumEffects) return false;
    activeEffects += 1;
    onEnded(() => { activeEffects = Math.max(0, activeEffects - 1); });
    return true;
  }

  function tone({ frequency, endFrequency = frequency, seconds = 0.12, gain = 0.08, type = "sine" }) {
    if (!reserveEffect((release) => {
      const oscillator = context.createOscillator();
      const volume = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, context.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(16, endFrequency), context.currentTime + seconds);
      volume.gain.setValueAtTime(0.0001, context.currentTime);
      volume.gain.exponentialRampToValueAtTime(gain, context.currentTime + 0.008);
      volume.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + seconds);
      oscillator.connect(volume).connect(masterGain);
      oscillator.onended = release;
      oscillator.start();
      oscillator.stop(context.currentTime + seconds + 0.02);
    })) return;
  }

  function noise({ seconds = 0.13, gain = 0.055, frequency = 850, q = 0.7, fade = seconds }) {
    if (!reserveEffect((release) => {
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const volume = context.createGain();
      source.buffer = makeNoiseBuffer(seconds);
      filter.type = "bandpass";
      filter.frequency.value = frequency;
      filter.Q.value = q;
      volume.gain.setValueAtTime(gain, context.currentTime);
      volume.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + fade);
      source.connect(filter).connect(volume).connect(masterGain);
      source.onended = release;
      source.start();
    })) return;
  }

  function startAmbience() {
    if (!canPlay() || ambienceSource) return;
    ambienceSource = context.createBufferSource();
    ambienceGain = context.createGain();
    const roofFilter = context.createBiquadFilter();
    ambienceSource.buffer = makeNoiseBuffer(3.8);
    ambienceSource.loop = true;
    roofFilter.type = "lowpass";
    roofFilter.frequency.value = 720;
    ambienceGain.gain.value = 0.032;
    ambienceSource.connect(roofFilter).connect(ambienceGain).connect(masterGain);
    ambienceSource.onended = () => {
      ambienceSource = null;
      ambienceGain = null;
    };
    ambienceSource.start();
  }

  function stopAmbience() {
    if (!ambienceSource) return;
    const source = ambienceSource;
    const gain = ambienceGain;
    ambienceSource = null;
    ambienceGain = null;
    if (gain && context) {
      const now = context.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
      source.stop(now + 0.12);
    } else {
      source.stop();
    }
  }

  function stopVoiceCall() {
    if (activeVoiceSource) {
      try {
        activeVoiceSource.stop();
      } catch (_) {
        // A completed buffer source cannot be stopped a second time.
      }
    }
    activeVoiceSource = null;
    voicePlaybackEndsAt = 0;
  }

  function preloadVoiceCalls() {
    if (voicePreloadStarted || !canPlay() || typeof fetch !== "function") return;
    voicePreloadStarted = true;
    Object.entries(voiceCalls).forEach(([name, call]) => {
      fetch(call.source)
        .then((response) => {
          if (!response.ok) throw new Error(`Voice callout unavailable: ${name}`);
          return response.arrayBuffer();
        })
        .then((audioData) => context.decodeAudioData(audioData))
        .then((buffer) => voiceBuffers.set(name, buffer))
        .catch(() => {
          // Voice clips are optional enhancement only. Text feedback always remains.
        });
    });
  }

  function playVoiceCall(name) {
    if (!canPlay() || voiceCallLockedForBall) return false;
    const buffer = voiceBuffers.get(name);
    if (!buffer) return false;
    const call = voiceCalls[name];
    if (!call) return false;

    stopVoiceCall();
    const source = context.createBufferSource();
    const presence = context.createBiquadFilter();
    const compressor = context.createDynamicsCompressor();
    const volume = context.createGain();
    source.buffer = buffer;
    // Voice is intentionally the clearest, loudest part of a key event: a small
    // presence lift and compressor cut through the indoor ambience on phone speakers.
    presence.type = "peaking";
    presence.frequency.value = 2100;
    presence.Q.value = 0.9;
    presence.gain.value = 5.5;
    compressor.threshold.value = -27;
    compressor.knee.value = 12;
    compressor.ratio.value = 9;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.16;
    volume.gain.value = 1.25;
    source.connect(presence).connect(compressor).connect(volume).connect(masterGain);
    source.onended = () => {
      if (activeVoiceSource === source) activeVoiceSource = null;
    };
    activeVoiceSource = source;
    voiceCallLockedForBall = true;
    voicePlaybackEndsAt = performance.now() + Math.max(call.fallbackSeconds, buffer.duration) * 1000;
    duckAmbience(Math.max(call.fallbackSeconds, buffer.duration) + 0.28, 0.003);
    source.start();
    return true;
  }

  function crowdReaction(intensity = 0.04) {
    duckAmbience(0.7);
    noise({ seconds: 0.48, gain: intensity, frequency: 540, q: 0.35, fade: 0.46 });
  }

  function playBat(timing) {
    if (timing.band === "perfect") {
      tone({ frequency: 530, endFrequency: 720, seconds: 0.11, gain: 0.11, type: "triangle" });
      noise({ seconds: 0.07, gain: 0.045, frequency: 1600, q: 1.2 });
      return;
    }
    if (timing.band === "good") {
      tone({ frequency: 390, endFrequency: 510, seconds: 0.1, gain: 0.085, type: "triangle" });
      return;
    }
    tone({ frequency: 205, endFrequency: 135, seconds: 0.12, gain: 0.065, type: "sine" });
  }

  return {
    prepareFromGesture: ensureContextFromGesture,
    startForGameplay() {
      if (ensureContextFromGesture()) {
        preloadVoiceCalls();
        startAmbience();
      }
    },
    pauseForOverlay() {
      stopAmbience();
      stopVoiceCall();
    },
    toggle() {
      soundEnabled = !soundEnabled;
      if (!soundEnabled) {
        if (masterGain && context) masterGain.gain.setValueAtTime(0, context.currentTime);
        stopAmbience();
        stopVoiceCall();
      } else if (ensureContextFromGesture()) {
        masterGain.gain.setValueAtTime(0.72, context.currentTime);
        if (isMatchActive()) {
          preloadVoiceCalls();
          startAmbience();
        }
      }
      updateToggle();
    },
    playUi() { tone({ frequency: 460, endFrequency: 580, seconds: 0.065, gain: 0.045, type: "sine" }); },
    playRelease() { noise({ seconds: 0.1, gain: 0.035, frequency: 430, q: 0.55 }); },
    playBounce() { tone({ frequency: 185, endFrequency: 105, seconds: 0.09, gain: 0.065, type: "sine" }); },
    playBat,
    playWall(runs) {
      const frontWall = runs >= 4;
      noise({ seconds: frontWall ? 0.15 : 0.1, gain: frontWall ? 0.095 : 0.06, frequency: frontWall ? 250 : 620, q: frontWall ? 0.45 : 0.85 });
      tone({ frequency: frontWall ? 205 : 295, endFrequency: frontWall ? 125 : 230, seconds: frontWall ? 0.13 : 0.09, gain: frontWall ? 0.065 : 0.045, type: "triangle" });
      if (runs >= 4) crowdReaction(runs === 6 ? 0.075 : 0.055);
    },
    playStop() { noise({ seconds: 0.12, gain: 0.06, frequency: 360, q: 0.6 }); },
    playCatch() {
      noise({ seconds: 0.075, gain: 0.065, frequency: 1150, q: 1.05 });
      tone({ frequency: 330, endFrequency: 245, seconds: 0.1, gain: 0.05, type: "triangle" });
      crowdReaction(0.05);
    },
    playWicket() {
      noise({ seconds: 0.18, gain: 0.095, frequency: 290, q: 0.45 });
      tone({ frequency: 280, endFrequency: 120, seconds: 0.18, gain: 0.075, type: "triangle" });
      crowdReaction(0.06);
    },
    playCallout: playVoiceCall,
    resetBallCallLock() { voiceCallLockedForBall = false; },
    playResult(isWin) {
      const playStinger = () => {
        duckAmbience(0.8);
        if (isWin) {
          tone({ frequency: 392, endFrequency: 784, seconds: 0.28, gain: 0.09, type: "triangle" });
          crowdReaction(0.085);
        } else {
          tone({ frequency: 235, endFrequency: 125, seconds: 0.3, gain: 0.07, type: "sine" });
        }
      };
      const waitForCallout = Math.max(0, voicePlaybackEndsAt - performance.now() + 45);
      if (waitForCallout > 0) window.setTimeout(playStinger, waitForCallout);
      else playStinger();
    },
    isEnabled() { return soundEnabled; }
  };
}

const audioManager = createAudioManager();
// Guard the first paint as well as later state changes: this overlay may only be
// revealed after Lohit's first completed dismissal.
bonusRewardElement.hidden = true;
bonusRewardElement.setAttribute("aria-hidden", "true");
// Freeze Lohit on one correct, compact ready stance before introducing any further
// movement. A bat swing will be re-added only after this pose is approved in-game.
function setSpriteSource(image, originalPath) {
  // Original PNGs keep older browsers and partially uploaded builds playable.
  image.onerror = () => {
    image.onerror = null;
    image.src = originalPath;
  };
  image.src = originalPath.replace(/\.png$/, ".webp");
}

const lohitStanceSprite = new Image();
let lohitStanceReady = false;
lohitStanceSprite.onload = () => {
  lohitStanceReady = true;
  canvas.classList.remove("is-loading");
  requestAnimationFrame(refreshMenuActionState);
};
setSpriteSource(lohitStanceSprite, "lohit-batter-stance-v3.png");

// Frame 1 is always the approved standing pose above. The other three sprites form one
// deliberately slow, grounded straight drive: small backlift → contact → high finish.
const lohitDriveMotionSprites = [
  "lohit-drive-load-v3.png",
  "lohit-drive-contact-v3.png",
  "lohit-drive-followthrough-v3.png"
].map((src) => {
  const image = new Image();
  image.onload = () => requestAnimationFrame(refreshMenuActionState);
  setSpriteSource(image, src);
  return image;
});

// The batting order is deliberately data-driven: later we can change player order,
// artwork, or player-specific abilities here without touching the match rules.
function createBatter({ id, name, stance, motion, profile }) {
  return {
    id,
    name,
    profile,
    stance: new Image(),
    motion: motion.map(() => new Image()),
    spritePaths: { stance, motion },
    spritesRequested: false
  };
}

function loadBatterSprites(batter) {
  if (!batter.spritePaths || batter.spritesRequested) return;
  batter.spritesRequested = true;
  setSpriteSource(batter.stance, batter.spritePaths.stance);
  batter.motion.forEach((sprite, index) => setSpriteSource(sprite, batter.spritePaths.motion[index]));
}

const batters = [
  {
    id: "lohit",
    name: "Lohit",
    profile: "approved base player",
    stance: lohitStanceSprite,
    motion: lohitDriveMotionSprites
  },
  createBatter({
    id: "samrat",
    name: "Samrat",
    profile: "102% height, lean build",
    stance: "samrat-batter-stance-v1.png",
    motion: ["samrat-batter-load-v1.png", "samrat-batter-contact-v1.png", "samrat-batter-followthrough-v1.png"]
  }),
  createBatter({
    id: "saadiq",
    name: "Saadiq",
    profile: "105% height, sturdier build",
    stance: "saadiq-batter-stance-v1.png",
    motion: ["saadiq-batter-load-v1.png", "saadiq-batter-contact-v1.png", "saadiq-batter-followthrough-v1.png"]
  }),
  createBatter({
    id: "yashpreet",
    name: "Yashpreet",
    profile: "107% height, tall lean build",
    stance: "yashpreet-batter-stance-v1.png",
    motion: ["yashpreet-batter-load-v1.png", "yashpreet-batter-contact-v1.png", "yashpreet-batter-followthrough-v1.png"]
  })
];

// Samrat is intentionally not part of the normal batting order. The reward decision
// selects one of these two lineups once, immediately after Lohit's dismissal.
const ordinaryLineup = [batters[0], batters[2], batters[3]];
const bonusLineup = [batters[0], batters[1], batters[2], batters[3]];

const bowlerSprite = new Image();
let bowlerSpriteReady = false;
let bowlerSpriteClean = null;
bowlerSprite.onload = () => {
  bowlerSpriteClean = removeChromaMagenta(bowlerSprite);
  bowlerSpriteReady = true;
  requestAnimationFrame(refreshMenuActionState);
};
setSpriteSource(bowlerSprite, "underarm-bowler-yellow-v2.png");

// A dedicated open-palm release pose lets the bowler visibly complete an underarm action,
// rather than simply sliding the same still image forward.
const bowlerReleaseSprite = new Image();
let bowlerReleaseSpriteReady = false;
let bowlerReleaseSpriteClean = null;
bowlerReleaseSprite.onload = () => {
  bowlerReleaseSpriteClean = removeChromaMagenta(bowlerReleaseSprite);
  bowlerReleaseSpriteReady = true;
};
setSpriteSource(bowlerReleaseSprite, "underarm-bowler-yellow-release-v1.png");

// The wind-up frame holds the ball behind the bowler's hip, making the delivery read as
// a real underarm swing: set position → back-swing → open-palm release.
const bowlerWindupSprite = new Image();
let bowlerWindupSpriteReady = false;
let bowlerWindupSpriteClean = null;
bowlerWindupSprite.onload = () => {
  bowlerWindupSpriteClean = removeChromaMagenta(bowlerWindupSprite);
  bowlerWindupSpriteReady = true;
};
setSpriteSource(bowlerWindupSprite, "underarm-bowler-yellow-windup-v1.png");

const fielderSprite = new Image();
let fielderSpriteReady = false;
let fielderSpriteClean = null;
fielderSprite.onload = () => {
  // The fielder asset uses a solid magenta key so it can sit naturally inside the arena.
  fielderSpriteClean = removeChromaMagenta(fielderSprite);
  fielderSpriteReady = true;
  requestAnimationFrame(refreshMenuActionState);
};
setSpriteSource(fielderSprite, "fielder-yellow-ready-v1.png");

const inwardFielderSprite = new Image();
let inwardFielderSpriteReady = false;
let inwardFielderSpriteClean = null;
inwardFielderSprite.onload = () => {
  inwardFielderSpriteClean = removeChromaMagenta(inwardFielderSprite);
  inwardFielderSpriteReady = true;
  requestAnimationFrame(refreshMenuActionState);
};
setSpriteSource(inwardFielderSprite, "fielder-yellow-facing-batter-v1.png");

// Transparent V2 action poses replace the old effect of merely translating a fixed
// fielder cutout. Each pose is optional at load time and falls back to the ready sprite.
function loadTransparentSprite(src) {
  const image = new Image();
  setSpriteSource(image, src);
  return image;
}

const fielderShuffleSprite = loadTransparentSprite("fielder-yellow-shuffle-v2.png");
const fielderStopSprite = loadTransparentSprite("fielder-yellow-stop-v2.png");
const fielderCatchSprite = loadTransparentSprite("fielder-yellow-catch-v2.png");
const bowlerStopSprite = loadTransparentSprite("bowler-yellow-stop-v2.png");
const bowlerCatchSprite = loadTransparentSprite("bowler-yellow-catch-v2.png");

// This is the approved wide-box footprint: a further 25% wider than the first arena
// expansion, with the front wall set deeper into the court. The pitch and player
// coordinates remain unchanged, so the extra area belongs to the box and fielders.
const court = { halfWidth: 19.7, nearZ: -12, farZ: 22, ceiling: 12 };
// The taller front wall remains evenly split: 4 in the lower half and 6 in the upper half.
const frontWallScoreDivider = court.ceiling / 2;
// Compact underarm box-cricket pitch: the bowling end is deliberately much closer than the first prototype.
const battingStumpsZ = -7.5;
const playableStartZ = battingStumpsZ + 4.2;
const playableEndZ = battingStumpsZ + 0.18;
const playablePerfectZ = battingStumpsZ + 1.45;
const bowlingStumpsZ = 3.0;
const bowlingPoppingCreaseZ = bowlingStumpsZ - 1.25;
// A fielder may leave his marked position by at most 5% of the court's full width.
// In this arena that is roughly two world units: visible movement, but never a dive
// or an unrealistic run across half the court.
const fielderMoveLimit = court.halfWidth * 2 * 0.05;
const fielderMoveSpeed = 5.7;
const fielderAcceleration = 18;
const fielderDeceleration = 24;
// These same world coordinates drive both the drawn fielders and their deterministic
// interception zones, so the ball can only be caught or stopped where a player is visible.
const fielders = [
  { id: "left-front", label: "Left front-wall fielder", x: -5.4, z: 17.8, homeX: -5.4, homeZ: 17.8, height: 118, mirror: false, pose: "deep", radius: 1.32, catchRadius: 1.12, catchMinHeight: 1.7, catchMaxHeight: 4.85, action: "ready", speed: 0 },
  { id: "right-front", label: "Right front-wall fielder", x: 11.2, z: 17.8, homeX: 11.2, homeZ: 17.8, height: 118, mirror: true, pose: "deep", radius: 1.32, catchRadius: 1.12, catchMinHeight: 1.7, catchMaxHeight: 4.85, action: "ready", speed: 0 },
  { id: "leg-side", label: "Leg-side wall fielder", x: -9.8, z: 3.2, homeX: -9.8, homeZ: 3.2, height: 78, mirror: false, pose: "side", radius: 1.18, catchRadius: 0.92, catchMinHeight: 1.4, catchMaxHeight: 2.85, action: "ready", speed: 0 },
  { id: "off-side", label: "Off-side wall fielder", x: 9.8, z: 3.2, homeX: 9.8, homeZ: 3.2, height: 78, mirror: true, pose: "side", radius: 1.18, catchRadius: 0.92, catchMinHeight: 1.4, catchMaxHeight: 2.85, action: "ready", speed: 0 }
];
// Each row follows the fielders array: deep left, deep right, leg side, off side.
const fieldPlacements = {
  straight: [[-5.4, 17.8], [11.2, 17.8], [-9.8, 3.2], [9.8, 3.2]],
  "leg-spin": [[-4.1, 17.8], [11.2, 19.2], [-9.8, 4.5], [9.8, 3.2]],
  "off-spin": [[-5.4, 19.2], [8.5, 17.8], [-9.8, 3.2], [9.8, 4.5]]
};
// Once he has released the underarm delivery, the bowler becomes the fifth active fielder.
const bowlerFielder = {
  id: "bowler",
  label: "Bowler",
  x: 2.05,
  z: bowlingPoppingCreaseZ,
  homeX: 2.05,
  homeZ: bowlingPoppingCreaseZ,
  height: 76,
  mirror: false,
  pose: "bowler",
  radius: 1.08,
  catchRadius: 0.84,
  catchMinHeight: 1.35,
  catchMaxHeight: 2.7,
  action: "ready",
  speed: 0
};
const fieldingActors = [...fielders, bowlerFielder];
// Ball is reduced again for the compact underarm court, both visually and physically.
const ball = { x: 0, y: 1.25, z: battingStumpsZ, vx: 0, vy: 0, vz: 0, radius: 0.0672 };
const delivery = {
  phase: "held",
  nextAt: 0,
  windupAt: 0,
  releasedAt: 0,
  bounced: false,
  plan: null,
  spin: null
};
const deliveryDelayMs = 2200;
const deliveryWindupMs = 750;
const matchConfig = { target: 40, totalBalls: 24, maxWickets: ordinaryLineup.length };
let deliveryDeck = [];
const tutorial = { active: false, stage: "", ball: 1, shotPlayed: false };
const tutorialDelivery = { type: "straight", outcome: "miss", missSide: "off", bounceX: 0.72, finalTargetX: 0.72 };
// Open with the shot guide 30° toward leg side (screen-left), clear of the bowler and front-wall labels.
const defaultShotAngle = -30 * Math.PI / 180;
let shotAngle = defaultShotAngle;
let loftSelected = false;
let timingPosition = 0;
let timingRunning = false;
let shotAttempted = false;
let score = 0;
let wickets = 0;
let ballsBowled = 0;
let activeLineup = ordinaryLineup;
let activeBatterIndex = 0;
let batterChange = null;
let bonusDecision = "pending";
let pendingBonusWicket = null;
let pendingInningsBreak = null;
let rewardResolveAt = 0;
let matchState = "paused";
let menuMode = "start";
let pauseSnapshot = null;
let pendingBallResult = null;
let inPlay = false;
let scoredThisBall = false;
let shotWasLofted = false;
// Every played ball gets one deterministic physical profile. The fielding system uses
// this profile rather than a random catch roll, so the player can learn the risk.
let shotProfile = null;
let shotHasBounced = false;
let shotHasTouchedRoof = false;
let shotHasTouchedRearWall = false;
let fieldingPlay = null;
let resetTime = 0;
let lastFrame = performance.now();
// The backlift begins with the player's finger movement; impact begins on release.
// Keeping those two moments separate prevents the visual swing from trailing the ball.
const driveAnimation = { phase: "idle", startedAt: 0 };

function randomRange(minimum, maximum) {
  return minimum + Math.random() * (maximum - minimum);
}

function randomMissSide(preferredSide = null) {
  if (!preferredSide) return Math.random() < 0.5 ? "leg" : "off";
  // Spin misses usually continue in their natural turning direction, but an occasional
  // under-turn keeps the line believable rather than mechanically identical.
  return Math.random() < 0.76 ? preferredSide : (preferredSide === "off" ? "leg" : "off");
}

function missTargetFor(side) {
  return side === "off" ? randomRange(0.64, 0.92) : randomRange(-0.92, -0.64);
}

function createPlannedDelivery(type, outcome) {
  const isStumpTarget = outcome === "stumps";
  if (type === "straight") {
    const missSide = isStumpTarget ? null : randomMissSide();
    const finalTargetX = isStumpTarget ? randomRange(-0.24, 0.24) : missTargetFor(missSide);
    return { type, outcome, missSide, bounceX: finalTargetX, finalTargetX };
  }

  if (type === "leg-spin") {
    const missSide = isStumpTarget ? null : randomMissSide("off");
    return {
      type,
      outcome,
      missSide,
      // Screen-left before the bounce, then a gradual turn toward screen-right.
      bounceX: randomRange(-0.62, -0.36),
      finalTargetX: isStumpTarget ? randomRange(0.03, 0.27) : missTargetFor(missSide)
    };
  }

  const missSide = isStumpTarget ? null : randomMissSide("leg");
  return {
    type: "off-spin",
    outcome,
    missSide,
    // Screen-right before the bounce, then a gradual turn toward screen-left.
    bounceX: randomRange(0.36, 0.62),
    finalTargetX: isStumpTarget ? randomRange(-0.27, -0.03) : missTargetFor(missSide)
  };
}

function shuffle(values) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function hasThreeInARow(deck, property) {
  for (let index = 2; index < deck.length; index += 1) {
    if (deck[index][property] === deck[index - 1][property]
      && deck[index][property] === deck[index - 2][property]) return true;
  }
  return false;
}

function createConstrainedOutcomeOrder() {
  const remaining = { stumps: 8, miss: 16 };
  const result = [];
  let searchSteps = 0;

  function canPlace(outcome) {
    const firstPrevious = result[result.length - 1];
    const secondPrevious = result[result.length - 2];
    return !(firstPrevious && secondPrevious
      && outcome === firstPrevious && outcome === secondPrevious);
  }

  function placeNext() {
    if (result.length === matchConfig.totalBalls) return true;
    if (searchSteps >= 40000) return false;
    const candidates = shuffle(["stumps", "miss"])
      .filter((outcome) => remaining[outcome] > 0 && canPlace(outcome));
    for (const outcome of candidates) {
      searchSteps += 1;
      remaining[outcome] -= 1;
      result.push(outcome);
      if (placeNext()) return true;
      result.pop();
      remaining[outcome] += 1;
    }
    return false;
  }

  return placeNext() ? result : ["miss", "miss", "stumps", "miss", "miss", "stumps", "miss", "miss", "stumps", "miss", "miss", "stumps", "miss", "miss", "stumps", "miss", "miss", "stumps", "miss", "miss", "stumps", "miss", "miss", "stumps"];
}

function assignTypesToOutcomeOrder(outcomes, targetCounts) {
  const types = ["straight", "leg-spin", "off-spin"];
  const remaining = Object.fromEntries(types.map((type) => [type, {
    stumps: targetCounts[type],
    miss: 8 - targetCounts[type]
  }]));
  const result = [];
  let searchSteps = 0;

  function canPlace(type) {
    const firstPrevious = result[result.length - 1];
    const secondPrevious = result[result.length - 2];
    return !(firstPrevious && secondPrevious && type === firstPrevious && type === secondPrevious);
  }

  function placeNext(index) {
    if (index === outcomes.length) return true;
    if (searchSteps >= 80000) return false;
    const outcome = outcomes[index];
    const candidates = shuffle(types)
      .filter((type) => remaining[type][outcome] > 0 && canPlace(type));
    for (const type of candidates) {
      searchSteps += 1;
      remaining[type][outcome] -= 1;
      result.push(type);
      if (placeNext(index + 1)) return true;
      result.pop();
      remaining[type][outcome] += 1;
    }
    return false;
  }

  return placeNext(0) ? result : null;
}

function createDeliveryDeck() {
  const types = ["straight", "leg-spin", "off-spin"];
  // One style receives two targeting balls this match; the other two receive three.
  // Across matches, the reduced style is chosen randomly so no bowling type is favoured.
  const twoTargetType = types[Math.floor(Math.random() * types.length)];
  const targetCounts = Object.fromEntries(types.map((type) => [type, type === twoTargetType ? 2 : 3]));
  const outcomes = createConstrainedOutcomeOrder();
  const assignedTypes = assignTypesToOutcomeOrder(outcomes, targetCounts);
  // The fallback remains balanced even if a future rule makes the optional type-run
  // constraint impossible. With the current 8/8/8 mix, the normal assignment succeeds.
  const fallbackTypes = types.flatMap((type) => Array(8).fill(type));
  return outcomes.map((outcome, index) => createPlannedDelivery(assignedTypes?.[index] || fallbackTypes[index], outcome));
}

function deliveryCueLabel(plan = delivery.plan) {
  if (!plan) return "";
  if (plan.type === "leg-spin") return "LEG-SPIN";
  if (plan.type === "off-spin") return "OFF-SPIN";
  return "STRAIGHT";
}

function isMatchActive() {
  return matchState === "playing";
}

// Canvas drawing continues behind the menu so the arena remains visible. Use the exact
// timestamp at which a match was paused, rather than wall-clock time, for any visual
// animation that is currently on screen.
function visualGameTime() {
  return matchState === "paused" && pauseSnapshot
    ? pauseSnapshot.startedAt
    : performance.now();
}

// The start menu waits for the artwork that defines the first frame the player sees.
// Later batting assets may still stream in safely while Lohit is at the crease.
function isCoreArenaReady() {
  return lohitStanceReady && lohitDriveMotionSprites.every(isLoaded)
    && bowlerSpriteReady && fielderSpriteReady && inwardFielderSpriteReady;
}

function refreshMenuActionState() {
  if (menuMode === "resume") {
    startResumeButton.disabled = false;
    return;
  }
  const ready = isCoreArenaReady();
  startResumeButton.disabled = !ready;
  gameMenuTitleElement.textContent = ready ? "Ready for the chase?" : "Preparing the arena";
  menuSummaryElement.textContent = ready
    ? "Four overs. Target 40. Take guard when you're ready."
    : "Preparing Lohit, the bowler, and the arena…";
}

function showMenuHome() {
  menuHomeElement.hidden = false;
  howToPlayScreenElement.hidden = true;
}

function showGameMenu(mode) {
  menuMode = mode;
  showMenuHome();
  gameMenuElement.hidden = false;
  gameMenuElement.setAttribute("aria-hidden", "false");
  startResumeButton.textContent = mode === "resume" ? "Resume Match" : "Start Match";
  tutorialSkipPaused.hidden = !(tutorial.active && mode === "resume");
  tutorialSkipGuide.hidden = !(tutorial.active && mode === "resume");
  if (mode === "resume") {
    gameMenuTitleElement.textContent = "Match paused";
    menuSummaryElement.textContent = "Your match is waiting exactly where you left it.";
  }
  refreshMenuActionState();
}

function hideGameMenu() {
  gameMenuElement.hidden = true;
  gameMenuElement.setAttribute("aria-hidden", "true");
}

function showHowToPlay() {
  audioManager.pauseForOverlay();
  menuHomeElement.hidden = true;
  howToPlayScreenElement.hidden = false;
}

function shiftPauseTimestamp(object, property, elapsed) {
  if (typeof object[property] === "number" && object[property] > 0) {
    object[property] += elapsed;
  }
}

function resumeFrozenMatch() {
  if (menuMode === "start" && !isCoreArenaReady()) return;
  const now = performance.now();
  const pausedFor = pauseSnapshot ? now - pauseSnapshot.startedAt : 0;

  // The gameplay uses absolute performance timestamps for every delivery phase. Move
  // all of them forward by the paused duration, so a ball never teleports, expires,
  // or changes result while the menu is open.
  ["nextAt", "windupAt", "releasedAt", "resultAt"].forEach((property) => {
    shiftPauseTimestamp(delivery, property, pausedFor);
  });
  if (resetTime > 0) resetTime += pausedFor;
  if (batterChange) shiftPauseTimestamp(batterChange, "startedAt", pausedFor);
  if (fieldingPlay) shiftPauseTimestamp(fieldingPlay, "expiresAt", pausedFor);
  shiftPauseTimestamp(driveAnimation, "startedAt", pausedFor);
  if (rewardResolveAt > 0) rewardResolveAt += pausedFor;
  if (pauseSnapshot?.timingWasRunning) {
    timingRunning = true;
  }

  const startingFresh = menuMode === "start";
  matchState = "playing";
  loftButton.disabled = pauseSnapshot?.loftWasDisabled ?? false;
  pauseSnapshot = null;
  pauseButton.disabled = false;
  hideGameMenu();
  shotTargets.disabled = !isBallPlayable();
  audioManager.startForGameplay();
  lastFrame = now;
  if (startingFresh) {
    startTutorial();
  }
}

function pauseMatch() {
  if (!isMatchActive() || ["bonusOffer", "rewardMock", "inningsBreak"].includes(delivery.phase)) return;
  audioManager.playUi();
  audioManager.pauseForOverlay();
  pauseSnapshot = {
    startedAt: performance.now(),
    timingWasRunning: timingRunning,
    loftWasDisabled: loftButton.disabled
  };
  timingRunning = false;
  shotTargets.disabled = true;
  loftButton.disabled = true;
  matchState = "paused";
  pauseButton.disabled = true;
  showGameMenu("resume");
}

function showFreshStartMenu() {
  audioManager.pauseForOverlay();
  startNewMatch();
  pauseSnapshot = {
    startedAt: performance.now(),
    timingWasRunning: false,
    loftWasDisabled: false
  };
  timingRunning = false;
  matchState = "paused";
  pauseButton.disabled = true;
  statusElement.textContent = "Tap Start Match when you're ready.";
  shotTargets.disabled = true;
  loftButton.disabled = true;
  showGameMenu("start");
}

function showTutorialMessage(message, showContinue = true) {
  tutorialMessage.textContent = message;
  tutorialContinue.hidden = !showContinue;
  tutorialContinue.disabled = false;
}

function startTutorial() {
  tutorial.active = true;
  tutorial.stage = "intro";
  tutorial.ball = 1;
  tutorial.shotPlayed = false;
  tutorialElement.hidden = false;
  delivery.phase = "tutorialWait";
  timingRunning = false;
  shotTargets.disabled = true;
  loftButton.disabled = true;
  showTutorialMessage("Tap D to play straight. A–C aim left and E–G aim right.");
}

function startTutorialBall() {
  tutorial.stage = "playing";
  tutorial.shotPlayed = false;
  pendingBallResult = null;
  loftButton.classList.remove("tutorial-highlight");
  showTutorialMessage("Tap a letter as the ball reaches Lohit. Watch the timing marker.", false);
  resetBall("Practice ball — tap a letter as the ball reaches Lohit.");
}

function tutorialResultText(result) {
  if (result.wicket) {
    return result.dismissal === "caught"
      ? `Caught${result.fielderLabel ? ` by ${result.fielderLabel}` : ""}.`
      : "Bowled.";
  }
  if (result.runs > 0) return `${result.runs} run${result.runs === 1 ? "" : "s"}! The ball reached a scoring wall.`;
  if (result.label?.toLowerCase().includes("stopped by")) return `${result.label}.`;
  return result.status || "Dot ball — no score.";
}

function finishTutorialBall(result) {
  delivery.phase = "tutorialWait";
  timingRunning = false;
  shotTargets.disabled = true;
  loftButton.disabled = true;
  inPlay = false;
  if (!tutorial.shotPlayed) {
    tutorial.stage = "retry";
    showTutorialMessage(`${tutorialResultText(result)} Tap Continue to try again.`);
  } else {
    tutorial.stage = tutorial.ball === 1 ? "firstResult" : "secondResult";
    showTutorialMessage(`${tutorialResultText(result)} Tap Continue.`);
  }
}

function continueTutorial() {
  if (!tutorial.active || !isMatchActive() || delivery.phase !== "tutorialWait") return;
  if (tutorial.stage === "intro" || tutorial.stage === "retry") {
    startTutorialBall();
  } else if (tutorial.stage === "firstResult") {
    tutorial.stage = "loftSetup";
    loftButton.disabled = false;
    loftButton.classList.add("tutorial-highlight");
    showTutorialMessage("Turn Loft on for a higher, riskier shot, then tap Continue.");
    tutorialContinue.disabled = !loftSelected;
  } else if (tutorial.stage === "loftSetup" && loftSelected) {
    tutorial.ball = 2;
    startTutorialBall();
  } else if (tutorial.stage === "secondResult") {
    tutorial.stage = "finish";
    showTutorialMessage("Reach 40 runs in 4 overs. Fielders can stop shots or catch balls hit in the air.");
  } else if (tutorial.stage === "finish") {
    finishTutorial();
  }
}

function finishTutorial() {
  if (!tutorial.active) return;
  const wasPaused = matchState === "paused";
  tutorial.active = false;
  tutorial.stage = "";
  tutorialElement.hidden = true;
  tutorialSkipPaused.hidden = true;
  tutorialSkipGuide.hidden = true;
  loftButton.classList.remove("tutorial-highlight");
  loftSelected = false;
  loftButton.classList.remove("is-selected");
  loftButton.setAttribute("aria-pressed", "false");
  loftButton.textContent = "Loft: Off";
  shotAngle = defaultShotAngle;
  pendingBallResult = null;
  if (wasPaused) {
    matchState = "playing";
    pauseSnapshot = null;
    hideGameMenu();
    pauseButton.disabled = false;
  }
  audioManager.pauseForOverlay();
  audioManager.startForGameplay();
  lastFrame = performance.now();
  resetBall(`Ball ${ballsBowled + 1} of ${matchConfig.totalBalls} — choose Loft if you want a lofted shot.`);
}

function formatOvers(ballCount) {
  return `${Math.floor(ballCount / 6)}.${ballCount % 6}`;
}

function activeBatter() {
  return activeLineup[activeBatterIndex];
}

function isLoaded(image) {
  return Boolean(image?.complete && image.naturalWidth);
}

function isBatterReady(batter = activeBatter()) {
  return Boolean(batter && isLoaded(batter.stance) && batter.motion.every(isLoaded));
}

function updateHud() {
  scoreElement.textContent = `${score} / ${wickets}`;
  oversElement.textContent = `${formatOvers(ballsBowled)} / 4`;
  targetElement.textContent = String(matchConfig.target);
  activeBatterElement.textContent = activeBatter().name;
  shotHintElement.textContent = `Tap a letter as the ball reaches ${activeBatter().name}. D is straight. Turn Loft on for a higher shot.`;
  const runsRequired = Math.max(0, matchConfig.target - score);
  runsRequiredElement.textContent = runsRequired === 0
    ? "Target reached"
    : `${runsRequired} run${runsRequired === 1 ? "" : "s"} to win`;
}

function setLastBall(text) {
  lastBallElement.textContent = `Previous ball: ${text}`;
}

function queueBallResult({ runs = 0, wicket = false, label, status, dismissal = null, fielderLabel = null }) {
  // Only the first scoring event may decide the result of a ball. The score itself is
  // deliberately held back until play has ended and the ball is officially dead.
  if (pendingBallResult) return;
  pendingBallResult = { runs, wicket, label, status, dismissal, fielderLabel };
  scoredThisBall = runs > 0;
  if (status) statusElement.textContent = status;
}

function finishCurrentBall(delayMs = 500) {
  if (!isMatchActive() || delivery.phase === "dead" || delivery.phase === "complete") return;
  if (!pendingBallResult) {
    queueBallResult({ label: "Dot ball", status: "Dot ball — no score." });
  }
  delivery.phase = "dead";
  inPlay = false;
  timingRunning = false;
  resetTime = performance.now() + delayMs;
}

function completeBall() {
  if (!isMatchActive()) return;
  const result = pendingBallResult || { runs: 0, wicket: false, label: "Dot ball" };
  if (tutorial.active) {
    pendingBallResult = null;
    finishTutorialBall(result);
    return;
  }
  score += result.runs;
  wickets += result.wicket ? 1 : 0;
  ballsBowled += 1;
  pendingBallResult = null;
  updateHud();
  setLastBall(result.label);

  if (score >= matchConfig.target) {
    endMatch("win");
    return;
  }
  if (wickets >= matchConfig.maxWickets) {
    endMatch("wicket", result);
    return;
  }
  if (ballsBowled >= matchConfig.totalBalls) {
    endMatch("overs", result);
    return;
  }
  if (shouldOfferSamrat(result)) {
    showSamratRewardOffer(result);
    return;
  }
  if (result.wicket) {
    showInningsBreak(result, ballsBowled % 6 === 0);
    return;
  }
  if (ballsBowled % 6 === 0) {
    showInningsBreak(null, true);
    return;
  }

  resetBall(`Ball ${ballsBowled + 1} of ${matchConfig.totalBalls} — choose Loft if you want a lofted shot.`);
}

function shouldOfferSamrat(result) {
  return result.wicket
    && bonusDecision === "pending"
    && activeBatter()?.id === "lohit"
    && wickets === 1;
}

function showSamratRewardOffer(result) {
  pendingBonusWicket = result;
  bonusDecision = "offered";
  delivery.phase = "bonusOffer";
  inPlay = false;
  timingRunning = false;
  shotTargets.disabled = true;
  driveAnimation.phase = "idle";
  loftButton.disabled = true;
  pauseButton.disabled = true;
  bonusTitleElement.textContent = "Unlock Samrat?";
  const caughtBy = result.dismissal === "caught" && result.fielderLabel ? ` by ${result.fielderLabel}` : "";
  bonusDismissalElement.textContent = `${activeBatter().name} is ${result.dismissal === "caught" ? "caught" : "bowled"}${caughtBy}.`;
  bonusDismissalElement.hidden = false;
  bonusCopyElement.textContent = "Watch an ad to bring in powerful batter Samrat.";
  bonusStateElement.hidden = true;
  bonusStateElement.textContent = "";
  watchAdButton.disabled = false;
  skipSamratButton.disabled = false;
  bonusRewardElement.hidden = false;
  bonusRewardElement.setAttribute("aria-hidden", "false");
  statusElement.textContent = "Lohit is out — choose whether to unlock Samrat.";
}

function hideSamratRewardOffer() {
  bonusRewardElement.hidden = true;
  bonusRewardElement.setAttribute("aria-hidden", "true");
}

function applyBonusLineupChoice(choice) {
  if (bonusDecision !== "offered" || !pendingBonusWicket) return;
  const unlockSamrat = choice === "unlocked";
  bonusDecision = unlockSamrat ? "unlocked" : "skipped";
  activeLineup = unlockSamrat ? bonusLineup : ordinaryLineup;
  matchConfig.maxWickets = activeLineup.length;

  if (!unlockSamrat) {
    hideSamratRewardOffer();
    const wicket = pendingBonusWicket;
    pendingBonusWicket = null;
    finishSamratChoice(wicket);
    return;
  }

  // This is deliberately only a one-second visual stand-in for a future rewarded-ad SDK.
  watchAdButton.disabled = true;
  skipSamratButton.disabled = true;
  bonusTitleElement.textContent = "Reward unlocked!";
  bonusDismissalElement.hidden = true;
  bonusCopyElement.textContent = "Samrat is coming in.";
  bonusStateElement.hidden = false;
  bonusStateElement.textContent = "Preparing Samrat…";
  delivery.phase = "rewardMock";
  rewardResolveAt = performance.now() + 1000;
  statusElement.textContent = "Reward unlocked! Samrat is coming in.";
}

function updateBonusRewardFlow() {
  if (delivery.phase !== "rewardMock" || performance.now() < rewardResolveAt) return;
  hideSamratRewardOffer();
  const wicket = pendingBonusWicket;
  pendingBonusWicket = null;
  finishSamratChoice(wicket);
}

function finishSamratChoice(result) {
  if (ballsBowled % 6 === 0) {
    showInningsBreak(result, true);
  } else {
    pauseButton.disabled = false;
    beginNextBatterTransition(result);
  }
}

function showInningsBreak(result, overComplete) {
  const nextBatter = result ? activeLineup[activeBatterIndex + 1] : null;
  if (result && !nextBatter) {
    endMatch("wicket", result);
    return;
  }
  if (nextBatter) loadBatterSprites(nextBatter);

  pendingInningsBreak = { result };
  delivery.phase = "inningsBreak";
  timingRunning = false;
  shotTargets.disabled = true;
  loftButton.disabled = true;
  pauseButton.disabled = true;
  inningsBreakTitle.textContent = overComplete ? `End of over ${ballsBowled / 6}` : "Wicket!";
  inningsBreakDismissal.hidden = !result;
  if (result) {
    const dismissal = result.dismissal === "caught" ? "caught" : "bowled";
    const byFielder = result.dismissal === "caught" && result.fielderLabel ? ` by ${result.fielderLabel}` : "";
    const nextMessage = activeBatterIndex + 1 === activeLineup.length - 1
      ? `${nextBatter.name} is the last batter.`
      : `${nextBatter.name} is next.`;
    inningsBreakDismissal.textContent = `${activeBatter().name} is ${dismissal}${byFielder}. ${nextMessage}`;
  }
  inningsBreakOver.hidden = !overComplete;
  if (overComplete) {
    const runsNeeded = Math.max(0, matchConfig.target - score);
    const ballsRemaining = Math.max(0, matchConfig.totalBalls - ballsBowled);
    inningsBreakScore.textContent = `${score} / ${wickets}`;
    inningsBreakChase.textContent = `${runsNeeded} run${runsNeeded === 1 ? "" : "s"} needed from ${ballsRemaining} ball${ballsRemaining === 1 ? "" : "s"}.`;
  }
  inningsBreakElement.hidden = false;
  inningsBreakElement.setAttribute("aria-hidden", "false");
  inningsBreakContinue.focus();
}

function continueInnings() {
  if (delivery.phase !== "inningsBreak" || !pendingInningsBreak) return;
  const { result } = pendingInningsBreak;
  pendingInningsBreak = null;
  inningsBreakElement.hidden = true;
  inningsBreakElement.setAttribute("aria-hidden", "true");
  pauseButton.disabled = false;
  if (result) {
    beginNextBatterTransition(result);
  } else {
    resetBall(`Ball ${ballsBowled + 1} of ${matchConfig.totalBalls} — choose Loft if you want a lofted shot.`);
  }
}

function beginNextBatterTransition(result) {
  const dismissed = activeBatter();
  const nextBatterIndex = activeBatterIndex + 1;
  const nextBatter = activeLineup[nextBatterIndex];
  if (!nextBatter) {
    endMatch("wicket", result);
    return;
  }
  loadBatterSprites(nextBatter);

  const dismissal = result.dismissal === "caught"
    ? `${dismissed.name} caught by ${result.fielderLabel}`
    : `${dismissed.name} bowled`;
  batterChange = {
    startedAt: performance.now(),
    nextBatterIndex,
    nextBatterName: nextBatter.name,
    switched: false
  };
  delivery.phase = "batterChange";
  inPlay = false;
  timingRunning = false;
  shotTargets.disabled = true;
  driveAnimation.phase = "idle";
  loftButton.disabled = true;
  statusElement.textContent = `${dismissal} — ${nextBatter.name} is coming in.`;
}

function updateBatterChange() {
  if (!batterChange) return;
  const elapsed = performance.now() - batterChange.startedAt;
  if (!batterChange.switched && elapsed >= 360) {
    activeBatterIndex = batterChange.nextBatterIndex;
    batterChange.switched = true;
    updateHud();
  }
  if (batterChange.switched && elapsed >= 920) {
    if (!isBatterReady()) {
      statusElement.textContent = `${batterChange.nextBatterName} is taking guard…`;
      return;
    }
    const incomingName = activeBatter().name;
    batterChange = null;
    resetBall(`${incomingName} is now batting — Ball ${ballsBowled + 1} of ${matchConfig.totalBalls}.`);
  }
}

function endMatch(reason, result = null) {
  audioManager.pauseForOverlay();
  audioManager.playResult(reason === "win");
  matchState = "complete";
  delivery.phase = "complete";
  inPlay = false;
  timingRunning = false;
  shotTargets.disabled = true;
  loftButton.disabled = true;
  pauseButton.disabled = true;

  const runsShort = Math.max(0, matchConfig.target - score);
  if (reason === "win") {
    resultKickerElement.textContent = "Target chased";
    resultTitleElement.textContent = "You win!";
    resultCopyElement.textContent = `${score} / ${wickets} in ${formatOvers(ballsBowled)} overs — Your team reaches ${matchConfig.target}.`;
    statusElement.textContent = "Target reached — match won!";
  } else if (reason === "wicket") {
    resultKickerElement.textContent = "Wicket down";
    const caught = result?.dismissal === "caught";
    resultTitleElement.textContent = "All out";
    const dismissal = caught ? `caught${result.fielderLabel ? ` by ${result.fielderLabel}` : ""}` : "bowled";
    resultCopyElement.textContent = `${activeBatter().name} is ${dismissal}. ${score} / ${wickets} in ${formatOvers(ballsBowled)} overs. You needed ${runsShort} more run${runsShort === 1 ? "" : "s"}.`;
    statusElement.textContent = caught
      ? `Caught by ${result.fielderLabel} — the match is over.`
      : "Bowled — the match is over.";
  } else {
    resultKickerElement.textContent = "Four overs complete";
    resultTitleElement.textContent = "Target missed";
    const dismissal = result?.wicket
      ? `${activeBatter().name} is ${result.dismissal === "caught" ? `caught${result.fielderLabel ? ` by ${result.fielderLabel}` : ""}` : "bowled"}. `
      : "";
    resultCopyElement.textContent = `${dismissal}${score} / ${wickets} after 4 overs. You needed ${runsShort} more run${runsShort === 1 ? "" : "s"}.`;
    statusElement.textContent = "Innings complete.";
  }

  matchResultElement.hidden = false;
  matchResultElement.setAttribute("aria-hidden", "false");
}

function startNewMatch() {
  tutorial.active = false;
  tutorial.stage = "";
  tutorialElement.hidden = true;
  tutorialSkipPaused.hidden = true;
  tutorialSkipGuide.hidden = true;
  loftButton.classList.remove("tutorial-highlight");
  score = 0;
  wickets = 0;
  ballsBowled = 0;
  deliveryDeck = createDeliveryDeck();
  delivery.plan = null;
  delivery.spin = null;
  shotProfile = null;
  activeLineup = ordinaryLineup;
  activeBatterIndex = 0;
  batterChange = null;
  bonusDecision = "pending";
  pendingBonusWicket = null;
  pendingInningsBreak = null;
  rewardResolveAt = 0;
  matchConfig.maxWickets = ordinaryLineup.length;
  matchState = "playing";
  pendingBallResult = null;
  resetTime = 0;
  scoredThisBall = false;
  shotAngle = defaultShotAngle;
  loftSelected = false;
  loftButton.classList.remove("is-selected");
  loftButton.setAttribute("aria-pressed", "false");
  loftButton.textContent = "Loft: Off";
  matchResultElement.hidden = true;
  matchResultElement.setAttribute("aria-hidden", "true");
  hideSamratRewardOffer();
  inningsBreakElement.hidden = true;
  inningsBreakElement.setAttribute("aria-hidden", "true");
  setFieldPlacement("straight");
  resetFielderPositions();
  updateHud();
  setLastBall("—");
  resetBall("Ball 1 of 24 — choose Loft if you want a lofted shot.");
}

function resizeCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const bounds = canvas.getBoundingClientRect();
  canvas.width = Math.round(bounds.width * ratio);
  canvas.height = Math.round(bounds.height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function size() {
  const rect = canvas.getBoundingClientRect();
  return { width: rect.width, height: rect.height };
}

// Eye-level wicketkeeper-view projection. The virtual camera is behind the batting stumps,
// around a batter's head height, and tilted slightly towards the far end of the court.
function project(x, y, z) {
  const { width, height } = size();
  const cameraHeight = 5.3;
  // Close to the batting wicket: this is the wicketkeeper's viewing position, not the back wall.
  const cameraZ = -11.5;
  const pitch = -0.205;
  const dy = y - cameraHeight;
  const dz = z - cameraZ;
  // Rotate the court into the camera's slightly downward viewing direction.
  const viewY = dy * Math.cos(pitch) - dz * Math.sin(pitch);
  const viewZ = Math.max(0.5, dy * Math.sin(pitch) + dz * Math.cos(pitch));
  const focal = height * 0.38;
  const scale = Math.min(1.65, 14 / viewZ);
  return {
    x: width / 2 + x / viewZ * focal,
    y: height * 0.47 - viewY / viewZ * focal,
    scale
  };
}

function polygon(points, fill, stroke = null, width = 1) {
  ctx.beginPath();
  points.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}

function drawCourt() {
  const { width, height } = size();
  ctx.clearRect(0, 0, width, height);
  const backdrop = ctx.createLinearGradient(0, 0, 0, height);
  backdrop.addColorStop(0, "#010202");
  backdrop.addColorStop(0.5, "#050908");
  backdrop.addColorStop(1, "#07150a");
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, width, height);

  const nearLeft = project(-court.halfWidth, 0, court.nearZ);
  const nearRight = project(court.halfWidth, 0, court.nearZ);
  const farLeft = project(-court.halfWidth, 0, court.farZ);
  const farRight = project(court.halfWidth, 0, court.farZ);
  const frontTopLeft = project(-court.halfWidth, court.ceiling, court.farZ);
  const frontTopRight = project(court.halfWidth, court.ceiling, court.farZ);
  const frontMiddleLeft = project(-court.halfWidth, frontWallScoreDivider, court.farZ);
  const frontMiddleRight = project(court.halfWidth, frontWallScoreDivider, court.farZ);
  const leftTopNear = project(-court.halfWidth, court.ceiling, court.nearZ);
  const rightTopNear = project(court.halfWidth, court.ceiling, court.nearZ);

  // The roof fills the upper arena, not merely a thin strip above the front wall.
  drawArenaRoof();
  polygon([leftTopNear, rightTopNear, frontTopRight, frontTopLeft], "#030405");
  drawCeilingLights();

  const turf = ctx.createLinearGradient(0, height * 0.34, 0, height);
  turf.addColorStop(0, "#315f22");
  turf.addColorStop(0.55, "#173c19");
  turf.addColorStop(1, "#0b230e");
  fillClippedPolygon([nearLeft, nearRight, farRight, farLeft], turf);
  polygon([nearLeft, nearRight, farRight, farLeft], null, "#6f9b4d", 1.2);
  drawTurfStripes();

  // Camera is behind a right-handed batter: screen left is leg side; screen right is off side.
  const leftMiddleNear = project(-court.halfWidth, frontWallScoreDivider, court.nearZ);
  const leftMiddleFar = project(-court.halfWidth, frontWallScoreDivider, court.farZ);
  const rightMiddleNear = project(court.halfWidth, frontWallScoreDivider, court.nearZ);
  const rightMiddleFar = project(court.halfWidth, frontWallScoreDivider, court.farZ);
  polygon([nearLeft, farLeft, leftMiddleFar, leftMiddleNear], "#17120e", "#ff7b24", 1.2);
  polygon([leftMiddleNear, leftMiddleFar, frontTopLeft, leftTopNear], "#110e0c", "#b94b14", 1.2);
  polygon([nearRight, rightMiddleNear, rightMiddleFar, farRight], "#101419", "#1383ff", 1.2);
  polygon([rightMiddleNear, rightTopNear, frontTopRight, rightMiddleFar], "#0d1014", "#0d62cb", 1.2);
  polygon([farLeft, farRight, frontTopRight, frontTopLeft], "#121518", "#d7b72d", 1.6);

  // Neon framework and gold scoring dividers distinguish all scoring zones.
  drawNeonLine(nearLeft, farLeft, "#ff7924", 3);
  drawNeonLine(leftTopNear, frontTopLeft, "#ff7924", 3);
  drawNeonLine(nearRight, farRight, "#147eff", 3);
  drawNeonLine(rightTopNear, frontTopRight, "#147eff", 3);
  drawNeonLine(leftMiddleNear, leftMiddleFar, "#d5b62a", 2);
  drawNeonLine(rightMiddleNear, rightMiddleFar, "#d5b62a", 2);
  drawNeonLine(farLeft, farRight, "#d5b62a", 2);
  // Front-wall scoring divider: 4 below this line, 6 above it.
  drawNeonLine(frontMiddleLeft, frontMiddleRight, "#d5b62a", 2);

  // Pitch and creases.
  const pitchNearLeft = project(-1.6, 0.02, battingStumpsZ + 0.3);
  const pitchNearRight = project(1.6, 0.02, battingStumpsZ + 0.3);
  const pitchFarRight = project(1.6, 0.02, bowlingStumpsZ);
  const pitchFarLeft = project(-1.6, 0.02, bowlingStumpsZ);
  polygon([pitchNearLeft, pitchNearRight, pitchFarRight, pitchFarLeft], "rgba(146, 161, 92, 0.25)");
  // Batting crease: bowling crease under the stumps, popping crease in front, and return creases either side.
  drawLine(project(-2.2, 0.03, battingStumpsZ), project(2.2, 0.03, battingStumpsZ), "#f6f6e8", 2.4);
  drawLine(project(-2.2, 0.03, battingStumpsZ + 1.25), project(2.2, 0.03, battingStumpsZ + 1.25), "#f6f6e8", 1.8);
  drawLine(project(-2.2, 0.03, battingStumpsZ - 1.5), project(-2.2, 0.03, battingStumpsZ + 1.25), "#f6f6e8", 1.8);
  drawLine(project(2.2, 0.03, battingStumpsZ - 1.5), project(2.2, 0.03, battingStumpsZ + 1.25), "#f6f6e8", 1.8);
  // Bowling end: short stump-line, wider popping crease towards Lohit, and two return creases.
  // This mirrors the natural far-end geometry in the approved underarm-bowling reference.
  drawLine(project(-1.35, 0.03, bowlingStumpsZ), project(1.35, 0.03, bowlingStumpsZ), "#f6f6e8", 2.4);
  drawLine(project(-2.2, 0.03, bowlingPoppingCreaseZ), project(2.2, 0.03, bowlingPoppingCreaseZ), "#f6f6e8", 1.8);
  drawLine(project(-2.2, 0.03, bowlingPoppingCreaseZ), project(-2.2, 0.03, bowlingStumpsZ + 0.65), "#f6f6e8", 1.8);
  drawLine(project(2.2, 0.03, bowlingPoppingCreaseZ), project(2.2, 0.03, bowlingStumpsZ + 0.65), "#f6f6e8", 1.8);

  // The stationary underarm bowler is placed at the far bowling crease. There is deliberately no run-up.
  drawDeliveryCue();
  drawBowler();
  drawWicket(bowlingStumpsZ, 1.45);
  drawFielders();
  // Keep the arena clean while a player frame loads—never substitute Lohit's or an old
  // 2D image for the incoming batter.
  if (!batterChange && isBatterReady()) drawShotGuide();
  drawBatter();
  // The batting wicket is closest to the camera, so it is drawn after the batter.
  drawWicket(battingStumpsZ, 2.0, true);

  drawWallLabel("6", 0, court.ceiling * 0.75, court.farZ, "#f2c947", 32);
  drawWallLabel("4", 0, court.ceiling * 0.25, court.farZ, "#f2c947", 32);
  // Keep the side-wall scores inside the widened arena, between the near-wall and deep fielders.
  const sideWallLabelX = court.halfWidth - 2.5;
  const sideWallLabelZ = 10.2;
  drawWallLabel("2", -sideWallLabelX, 7.8, sideWallLabelZ, "#ffad65", 25);
  drawWallLabel("1", -sideWallLabelX, 3.0, sideWallLabelZ, "#ffad65", 25);
  drawWallLabel("2", sideWallLabelX, 7.8, sideWallLabelZ, "#62a6ff", 25);
  drawWallLabel("1", sideWallLabelX, 3.0, sideWallLabelZ, "#62a6ff", 25);

}

function batterLayout() {
  // Stand close to the batting stumps: the right/back foot remains within the popping crease.
  const feet = project(-0.44, 0, battingStumpsZ + 0.15);
  const scale = Math.max(0.85, Math.min(1.28, feet.scale));
  // Keep Lohit compact relative to the enlarged foreground wicket, as in the approved arena view.
  const spriteHeight = 132 * scale;
  const spriteWidth = spriteHeight * (2 / 3);
  const spriteX = feet.x - spriteWidth * 0.48;
  const spriteY = feet.y - spriteHeight;
  return {
    feet,
    scale,
    spriteX,
    spriteY,
    spriteWidth,
    spriteHeight,
    // The guide begins at the shared hand/contact area in all three pose frames.
    batContact: { x: spriteX + spriteWidth * 0.63, y: spriteY + spriteHeight * 0.47 }
  };
}

function drawShotGuide() {
  const layout = batterLayout();
  const guideLength = size().height * 0.25;
  const endX = layout.batContact.x + Math.sin(shotAngle) * guideLength;
  const endY = layout.batContact.y - Math.cos(shotAngle) * guideLength;
  ctx.save();
  // Black round dots make the aim guide distinct from the yellow bowler and fielders.
  ctx.strokeStyle = "rgba(0, 0, 0, 0.92)";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.setLineDash([1, 8]);
  ctx.beginPath(); ctx.moveTo(layout.batContact.x, layout.batContact.y); ctx.lineTo(endX, endY); ctx.stroke();
  ctx.restore();
}

function drawDeliveryCue() {
  if (!delivery.plan || !["held", "windup"].includes(delivery.phase)) return;
  const progress = delivery.phase === "windup"
    ? Math.min(1, Math.max(0, (visualGameTime() - delivery.windupAt) / deliveryWindupMs))
    : 0;
  // Show the call during the field change and fade it as the ball is released.
  const alpha = delivery.phase === "held" ? 1 : Math.min(1, (1 - progress) / 0.24);
  if (alpha <= 0) return;

  // Keep the call high in the far-end roof space, clear of the bowler, ball path,
  // front-wall scoring numbers, and the batting controls.
  const anchor = project(0, court.ceiling - 1.4, bowlingStumpsZ + 0.45);
  const label = deliveryCueLabel();
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = "800 12px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const width = ctx.measureText(label).width + 24;
  const height = 25;
  ctx.fillStyle = "rgba(7, 24, 38, 0.9)";
  ctx.fillRect(anchor.x - width / 2, anchor.y - height / 2, width, height);
  ctx.strokeStyle = "rgba(243, 211, 124, 0.86)";
  ctx.lineWidth = 1;
  ctx.strokeRect(anchor.x - width / 2, anchor.y - height / 2, width, height);
  ctx.fillStyle = "#f5d782";
  ctx.fillText(label, anchor.x, anchor.y + 0.5);
  ctx.restore();
}

function drawBatter() {
  if (!isBatterReady()) return;
  const { spriteX, spriteY, spriteWidth, spriteHeight } = batterLayout();
  const sprite = getDriveSprite();
  if (!sprite) return;
  const changeElapsed = batterChange ? visualGameTime() - batterChange.startedAt : null;
  let opacity = 1;
  if (batterChange && !batterChange.switched) opacity = Math.max(0, 1 - changeElapsed / 280);
  if (batterChange?.switched) opacity = Math.min(1, Math.max(0, (changeElapsed - 360) / 260));
  if (opacity <= 0) return;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.drawImage(sprite, spriteX, spriteY, spriteWidth, spriteHeight);
  ctx.restore();
}

function getDriveSprite(now = visualGameTime()) {
  const batter = activeBatter();
  if (!isBatterReady(batter)) return null;
  if (driveAnimation.phase === "idle") return batter.stance;
  if (driveAnimation.phase === "backlift") return getMotionSprite(batter, 0);

  const elapsed = now - driveAnimation.startedAt;
  if (elapsed < 145) return getMotionSprite(batter, 1); // impact happens as the ball launches
  if (elapsed < 455) return getMotionSprite(batter, 2); // controlled follow-through after impact

  driveAnimation.phase = "idle";
  return batter.stance;
}

function getMotionSprite(batter, index) {
  const motionSprite = batter.motion[index];
  // Never replace a player with Lohit or an old pose on a slow phone connection.
  if (!isLoaded(motionSprite)) return null;
  return motionSprite;
}

function drawBowler() {
  if (!bowlerSpriteReady) return;
  // After delivery, the bowler is the fifth fielding actor. Draw his action pose from
  // the same world coordinate used by the interception logic rather than leaving him frozen.
  if (["shot", "fielderCaught", "fielderStopped", "dead", "inningsBreak"].includes(delivery.phase)) {
    drawFielder(bowlerFielder, getBowlerFieldSprite());
    return;
  }
  // In this wicketkeeper-view layout, over the wicket is the screen-right side of the far stumps.
  // He remains beyond the bowling crease, facing Lohit, with no run-up.
  // The lower screen-right shoe is his forward left foot: place it directly on the popping crease.
  // The naturally higher screen-left shoe then reads as the trailing right foot beside the far stumps.
  // A three-frame underarm action: set with ball, swing back with ball, then open palm.
  const releaseProgress = getBowlerReleaseProgress();
  const feet = project(2.05, 0, bowlingPoppingCreaseZ - releaseProgress * 0.34);
  const scale = Math.max(0.72, Math.min(1.05, feet.scale));
  const spriteHeight = 76 * scale;
  const spriteWidth = spriteHeight * (2 / 3);
  const spriteX = feet.x - spriteWidth / 2;
  // The generated image has a small bottom margin; this anchors its actual shoes on the turf.
  const spriteY = feet.y - spriteHeight * 0.92;
  const sprite = delivery.phase === "windup" && bowlerWindupSpriteReady
    ? (bowlerWindupSpriteClean || bowlerWindupSprite)
    : (delivery.phase === "incoming" || delivery.phase === "wicketHit") && bowlerReleaseSpriteReady
      ? (bowlerReleaseSpriteClean || bowlerReleaseSprite)
      : (bowlerSpriteClean || bowlerSprite);
  ctx.drawImage(sprite, spriteX, spriteY, spriteWidth, spriteHeight);
}

function drawFielders() {
  fielders.forEach((fielder) => drawFielder(fielder, getFielderSprite(fielder)));
}

function spriteIsReady(sprite) {
  return sprite && sprite.complete && sprite.naturalWidth > 0;
}

function getFielderSprite(fielder) {
  if (fielder.action === "shuffle" && spriteIsReady(fielderShuffleSprite)) return fielderShuffleSprite;
  if (fielder.action === "stop" && spriteIsReady(fielderStopSprite)) return fielderStopSprite;
  if (fielder.action === "catch" && spriteIsReady(fielderCatchSprite)) return fielderCatchSprite;
  if (fielder.pose === "side" && inwardFielderSpriteReady) return inwardFielderSpriteClean || inwardFielderSprite;
  return fielderSpriteClean || fielderSprite;
}

function getBowlerFieldSprite() {
  if (bowlerFielder.action === "stop" && spriteIsReady(bowlerStopSprite)) return bowlerStopSprite;
  if (bowlerFielder.action === "catch" && spriteIsReady(bowlerCatchSprite)) return bowlerCatchSprite;
  if (bowlerFielder.action === "shuffle" && spriteIsReady(fielderShuffleSprite)) return fielderShuffleSprite;
  return bowlerReleaseSpriteClean || bowlerReleaseSprite || bowlerSpriteClean || bowlerSprite;
}

function drawFielder(fielder, image) {
    const feet = project(fielder.x, 0, fielder.z);
    const scale = Math.max(0.42, Math.min(1.18, feet.scale));
    const spriteHeight = fielder.height * scale;
    const spriteWidth = spriteHeight * (2 / 3);
    const spriteX = feet.x - spriteWidth / 2;
    const spriteY = feet.y - spriteHeight * 0.91;

    ctx.save();
    if (fielder.mirror) {
      ctx.translate(spriteX + spriteWidth, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(image, 0, spriteY, spriteWidth, spriteHeight);
    } else {
      ctx.drawImage(image, spriteX, spriteY, spriteWidth, spriteHeight);
    }
    ctx.restore();
}

function removeChromaMagenta(image) {
  const source = document.createElement("canvas");
  source.width = image.naturalWidth;
  source.height = image.naturalHeight;
  const sourceContext = source.getContext("2d", { willReadFrequently: true });
  sourceContext.drawImage(image, 0, 0);
  const pixels = sourceContext.getImageData(0, 0, source.width, source.height);
  const { data } = pixels;

  for (let offset = 0; offset < data.length; offset += 4) {
    const red = data[offset];
    const green = data[offset + 1];
    const blue = data[offset + 2];
    // Only the deliberately magenta keyed backdrop has both strong red/blue and very little green.
    if (red > 170 && blue > 120 && green < 115 && red - green > 95 && blue - green > 55) {
      data[offset + 3] = 0;
    }
  }

  sourceContext.putImageData(pixels, 0, 0);
  return source;
}

function fillClippedPolygon(points, fill) {
  ctx.save();
  ctx.beginPath();
  points.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, size().width, size().height);
  ctx.restore();
}

function drawArenaRoof() {
  const { width, height } = size();
  const roof = ctx.createLinearGradient(0, 0, 0, height * 0.48);
  roof.addColorStop(0, "#020303");
  roof.addColorStop(0.64, "#050708");
  roof.addColorStop(1, "#0a0d0e");
  ctx.fillStyle = roof;
  ctx.fillRect(0, 0, width, height * 0.5);
  drawRoofChannels();
}

function drawCeilingLights() {
  const { width, height } = size();
  // Recessed roof lights begin larger over the wicketkeeper and converge towards the front wall.
  for (let row = 0; row < 11; row += 1) {
    const depth = row / 10;
    const y = height * (0.06 + depth * 0.28);
  // Broaden the near rows to follow the expanded side-wall and roof footprint.
  const spread = width * (0.46 * Math.pow(1 - depth, 1.32) + 0.016);
    [-1, -0.48, 0, 0.48, 1].forEach((column) => {
      drawCeilingLight(width / 2 + column * spread, y, depth);
    });
  }
}

function drawCeilingLight(x, y, depth) {
  const radius = Math.max(0.85, 3.25 * Math.pow(1 - depth, 1.4) + 0.8);
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 3.1);
  glow.addColorStop(0, "rgba(255, 252, 222, .62)");
  glow.addColorStop(0.28, "rgba(255, 240, 174, .24)");
  glow.addColorStop(1, "rgba(255, 238, 153, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, radius * 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#1a1b1b";
  ctx.beginPath(); ctx.ellipse(x, y, radius * 1.75, radius * 0.88, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff6d3";
  ctx.beginPath(); ctx.ellipse(x, y, radius, radius * 0.48, 0, 0, Math.PI * 2); ctx.fill();
}

function drawRoofChannels() {
  const { width, height } = size();
  const vanishingPoint = { x: width / 2, y: height * 0.35 };
  [-0.94, -0.47, 0, 0.47, 0.94].forEach((position) => {
    ctx.beginPath();
    ctx.moveTo(width / 2 + position * width * 0.5, 0);
    ctx.lineTo(vanishingPoint.x + position * 7, vanishingPoint.y);
    ctx.strokeStyle = "rgba(70, 75, 76, .32)";
    ctx.lineWidth = position === 0 ? 1.3 : 0.8;
    ctx.stroke();
  });
}

function drawTurfStripes() {
  for (let z = -9.5; z < court.farZ; z += 3.2) {
    const left = project(-court.halfWidth, 0.01, z);
    const right = project(court.halfWidth, 0.01, z);
    drawLine(left, right, "rgba(169, 207, 91, .13)", 1);
  }
}

function drawNeonLine(a, b, color, lineWidth) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 9;
  drawLine(a, b, color, lineWidth);
  ctx.restore();
}

function drawLine(a, b, color, lineWidth) {
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.strokeStyle = color; ctx.lineWidth = lineWidth; ctx.stroke();
}

function interpolatePoint(from, to, amount) {
  return {
    x: from.x + (to.x - from.x) * amount,
    y: from.y + (to.y - from.y) * amount
  };
}

function drawWicket(z, heightWorld, canBreak = false) {
  const baseCentre = project(0, 0.015, z);
  const shadowWidth = Math.max(5, 17 * baseCentre.scale);
  const isBroken = canBreak && delivery.phase === "wicketHit";
  // The wicket falls quickly at impact, then remains dismantled long enough to read clearly.
  const breakProgress = isBroken
    ? Math.min(1, Math.max(0, (visualGameTime() - delivery.resultAt) / 260))
    : 0;
  ctx.save();
  ctx.fillStyle = "rgba(0, 0, 0, .42)";
  ctx.beginPath();
  ctx.ellipse(baseCentre.x + shadowWidth * 0.16, baseCentre.y + 3, shadowWidth, Math.max(1.5, shadowWidth * 0.16), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tops = [];
  const fallenTopTargets = [
    project(-0.92, 0.14, z - 0.28),
    project(0.14, 0.1, z - 0.86),
    project(0.86, 0.14, z - 0.32)
  ];
  [-0.28, 0, 0.28].forEach((offset, index) => {
    const base = project(offset, 0, z);
    const uprightTop = project(offset, heightWorld, z);
    const top = isBroken
      ? interpolatePoint(uprightTop, fallenTopTargets[index], breakProgress)
      : uprightTop;
    tops.push(top);
    const width = Math.max(2, 3.7 * base.scale);
    ctx.save();
    ctx.lineCap = "round";
    ctx.shadowColor = "rgba(0, 0, 0, .48)";
    ctx.shadowBlur = Math.max(1, 2 * base.scale);
    drawLine(base, top, "#542708", width);
    ctx.shadowBlur = 0;
    drawLine({ x: base.x - width * 0.17, y: base.y }, { x: top.x - width * 0.17, y: top.y }, "#ba7229", Math.max(1, width * 0.38));
    drawLine({ x: base.x + width * 0.2, y: base.y }, { x: top.x + width * 0.2, y: top.y }, "#7a3c10", Math.max(1, width * 0.22));
    ctx.restore();
  });
  if (!isBroken) {
    drawBail(tops[0], tops[1]);
    drawBail(tops[1], tops[2]);
    return;
  }

  // The bails leave the wicket separately, rather than staying attached to the falling stumps.
  const firstBailStart = interpolatePoint(project(-0.24, heightWorld, z), project(-1.15, 0.46, z - 0.46), breakProgress);
  const firstBailEnd = interpolatePoint(project(-0.04, heightWorld, z), project(-0.58, 0.72, z - 0.92), breakProgress);
  const secondBailStart = interpolatePoint(project(0.04, heightWorld, z), project(0.54, 0.76, z - 0.78), breakProgress);
  const secondBailEnd = interpolatePoint(project(0.24, heightWorld, z), project(1.18, 0.42, z - 0.36), breakProgress);
  drawBail(firstBailStart, firstBailEnd);
  drawBail(secondBailStart, secondBailEnd);
}

function drawBail(left, right) {
  const lift = Math.max(1.2, Math.abs(right.x - left.x) * 0.13);
  const start = { x: left.x + lift * 0.12, y: left.y - lift };
  const end = { x: right.x - lift * 0.12, y: right.y - lift };
  ctx.save();
  ctx.lineCap = "round";
  drawLine(start, end, "#67300a", Math.max(1.4, lift * 0.48));
  drawLine({ x: start.x, y: start.y - 0.35 }, { x: end.x, y: end.y - 0.35 }, "#d08a36", Math.max(0.8, lift * 0.16));
  ctx.restore();
}

function drawWallLabel(text, x, y, z, color, fontSize) {
  const point = project(x, y, z);
  ctx.fillStyle = color;
  ctx.font = `800 ${Math.max(13, fontSize * point.scale)}px system-ui`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, point.x, point.y);
}

function drawBall() {
  // The held and wind-up sprite frames already contain the ball in the bowler's hand.
  // Draw the canvas ball only after his palm opens, so it visibly leaves that hand.
  if (["held", "windup", "dead", "bonusOffer", "rewardMock", "inningsBreak", "tutorialWait", "batterChange", "complete"].includes(delivery.phase)) return;
  const p = project(ball.x, ball.y, ball.z);
  const radius = Math.max(1.4, 5.46 * p.scale);
  const glow = ctx.createRadialGradient(p.x - radius * 0.25, p.y - radius * 0.3, 1, p.x, p.y, radius * 1.25);
  glow.addColorStop(0, "#ff8a8a");
  glow.addColorStop(0.35, "#e13030");
  glow.addColorStop(1, "#720909");
  ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, Math.PI * 2); ctx.fillStyle = glow; ctx.fill();
  ctx.strokeStyle = "#ffe4ca"; ctx.lineWidth = Math.max(1, radius * 0.12);
  ctx.beginPath(); ctx.arc(p.x, p.y, radius * 0.72, -0.8, 0.75); ctx.stroke();
}

function updateFielders(dt) {
  // On a settled catch or stop, keep the successful player at the ball so the outcome
  // remains visually readable. In all other phases, players recover to their marks.
  if (delivery.phase === "fielderCaught" || delivery.phase === "fielderStopped") return;
  if (scoredThisBall || pendingBallResult) {
    fieldingPlay = null;
    fieldingActors.forEach((actor) => {
      actor.action = "ready";
      actor.speed = 0;
    });
  }

  fieldingActors.forEach((actor) => {
    const selected = fieldingPlay?.actor === actor;
    // The restored V1 response begins on the same frame that the shot is played.
    // This retains smooth acceleration without making a close fielder look asleep.
    const target = selected ? fieldingPlay.target : { x: actor.homeX, z: actor.homeZ };
    moveFieldingActor(actor, target, dt);

    if (!selected) return;
    const interactionRadius = fieldingPlay.kind === "catch" ? actor.catchRadius : actor.radius;
    const closeToBall = Math.hypot(ball.x - actor.x, ball.z - actor.z) <= interactionRadius + 0.28;
    actor.action = closeToBall
      ? fieldingPlay.kind === "catch" ? "catch" : "stop"
      : "shuffle";
  });
}

function moveFieldingActor(actor, target, dt) {
  const dx = target.x - actor.x;
  const dz = target.z - actor.z;
  const distance = Math.hypot(dx, dz);
  const brakingDistance = actor.speed * actor.speed / (2 * fielderDeceleration);
  const targetSpeed = distance <= brakingDistance + 0.04 ? 0 : fielderMoveSpeed;
  const rate = targetSpeed > actor.speed ? fielderAcceleration : fielderDeceleration;
  actor.speed = Math.max(0, Math.min(fielderMoveSpeed, actor.speed + Math.sign(targetSpeed - actor.speed) * rate * dt));
  const step = Math.min(distance, actor.speed * dt);
  if (distance > 0.001 && step > 0) {
    actor.x += dx / distance * step;
    actor.z += dz / distance * step;
  }
  if (distance <= 0.04) actor.speed = 0;
  if (actor.action !== "catch" && actor.action !== "stop") actor.action = distance > 0.08 ? "shuffle" : "ready";
}

// Integrate the low ground drive with the same physics for the visible ball and
// the fielder's prediction. A bounce happens once at impact; a rolling ball
// instead loses speed gradually over time.
function advanceGroundDrive(state, dt) {
  const gravity = 9.8;
  const rollingResistance = 3;
  let remaining = dt;

  while (remaining > 0.000001) {
    if (state.rolling) {
      const speed = Math.hypot(state.vx, state.vz);
      const rollingTime = Math.min(remaining, speed / rollingResistance);
      const distance = Math.max(0, speed * rollingTime - 0.5 * rollingResistance * rollingTime ** 2);
      if (speed > 0) {
        state.x += state.vx / speed * distance;
        state.z += state.vz / speed * distance;
        const nextSpeed = Math.max(0, speed - rollingResistance * rollingTime);
        state.vx *= nextSpeed / speed;
        state.vz *= nextSpeed / speed;
      }
      if (Math.hypot(state.vx, state.vz) < 0.08) state.vx = state.vz = 0;
      state.y = ball.radius;
      state.vy = 0;
      break;
    }

    const height = Math.max(0, state.y - ball.radius);
    const impactTime = (state.vy + Math.sqrt(state.vy ** 2 + 2 * gravity * height)) / gravity;
    const flightTime = Math.min(remaining, impactTime);
    state.x += state.vx * flightTime;
    state.z += state.vz * flightTime;
    state.y += state.vy * flightTime - 0.5 * gravity * flightTime ** 2;
    state.vy -= gravity * flightTime;
    remaining -= flightTime;
    if (impactTime > flightTime) break;

    state.y = ball.radius;
    state.bounced = true;
    state.vx *= 0.94;
    state.vz *= 0.94;
    state.vy = Math.abs(state.vy) * 0.61;
    if (state.vy < 0.7) {
      state.vy = 0;
      state.rolling = true;
    }
  }
}

function predictFieldingPlay() {
  const simulation = {
    x: ball.x,
    y: ball.y,
    z: ball.z,
    vx: ball.vx,
    vy: ball.vy,
    vz: ball.vz,
    bounced: false,
    rolling: false,
    touchedRoof: false
  };
  const groundDrive = shotProfile?.kind === "ground-drive";
  const sampleStep = groundDrive ? 1 / 120 : 0.04;
  const predictionDuration = groundDrive ? 6.2 : 2.4;
  for (let elapsed = sampleStep; elapsed <= predictionDuration; elapsed += sampleStep) {
    if (groundDrive) {
      advanceGroundDrive(simulation, sampleStep);
    } else {
      simulation.vy -= 9.8 * sampleStep;
      simulation.x += simulation.vx * sampleStep;
      simulation.y += simulation.vy * sampleStep;
      simulation.z += simulation.vz * sampleStep;
      if (simulation.y <= ball.radius) {
        simulation.y = ball.radius;
        simulation.vy = Math.abs(simulation.vy) * 0.61;
        simulation.vx *= 0.9;
        simulation.vz *= 0.9;
        simulation.bounced = true;
      }
    }
    if (simulation.y >= court.ceiling - ball.radius) {
      simulation.y = court.ceiling - ball.radius;
      simulation.vy = -Math.abs(simulation.vy) * 0.72;
      simulation.touchedRoof = true;
    }
    // A scoring wall ends the prediction: fielders may not claim a ball after score first.
    if (Math.abs(simulation.x) >= court.halfWidth - ball.radius || simulation.z >= court.farZ - ball.radius || simulation.z <= court.nearZ + ball.radius) {
      break;
    }

    const candidate = fieldingActors
      .map((actor) => {
        const distanceFromHome = Math.hypot(simulation.x - actor.homeX, simulation.z - actor.homeZ);
        const canCatch = Boolean(shotProfile?.catchEligible)
          && !simulation.bounced
          && !simulation.touchedRoof
          && simulation.y >= actor.catchMinHeight
          && simulation.y <= actor.catchMaxHeight;
        // A ground ball must first visibly bounce. A low full toss cannot be magically
        // collected as a stop before the promised ground-drive bounce takes place.
        const canStop = simulation.bounced;
        const kind = canCatch ? "catch" : canStop ? "stop" : null;
        if (!kind) return null;
        const interactionRadius = kind === "catch" ? actor.catchRadius : actor.radius;
        const moveNeeded = Math.max(0, distanceFromHome - interactionRadius);
        const canReach = moveNeeded <= fielderMoveLimit
          && estimateFielderMoveTime(moveNeeded) <= elapsed;
        return canReach ? {
          actor,
          kind,
          time: elapsed,
          x: simulation.x,
          z: simulation.z,
          y: simulation.y,
          distanceFromHome
        } : null;
      })
      .filter(Boolean)
      .sort((a, b) => a.distanceFromHome - b.distanceFromHome)[0];

    if (candidate) {
      const target = getReachableFieldingTarget(candidate.actor, candidate.x, candidate.z);
      console.debug(`[Fielding V2] ${candidate.actor.label} selected for ${candidate.kind} at ${candidate.time.toFixed(2)}s.`);
      return {
        ...candidate,
        target,
        // The prediction is only a planned interception. If it has not materialised
        // shortly after this instant, updateShot releases it and the ball carries on.
        expiresAt: performance.now() + (candidate.time + 0.32) * 1000
      };
    }
    if (groundDrive && simulation.rolling && !simulation.vx && !simulation.vz) break;
  }
  console.debug("[Fielding V2] No reachable player selected; ball continues to the wall.");
  return null;
}

function estimateFielderMoveTime(distance) {
  const accelerationDistance = fielderMoveSpeed * fielderMoveSpeed / (2 * fielderAcceleration);
  if (distance <= accelerationDistance) return Math.sqrt(2 * distance / fielderAcceleration);
  return fielderMoveSpeed / fielderAcceleration + (distance - accelerationDistance) / fielderMoveSpeed;
}

function getReachableFieldingTarget(actor, ballX, ballZ) {
  const dx = ballX - actor.homeX;
  const dz = ballZ - actor.homeZ;
  const distance = Math.hypot(dx, dz) || 1;
  const travel = Math.min(fielderMoveLimit, distance);
  return {
    x: actor.homeX + dx / distance * travel,
    z: actor.homeZ + dz / distance * travel
  };
}

function resetFielderPositions() {
  fieldingActors.forEach((actor) => {
    actor.x = actor.homeX;
    actor.z = actor.homeZ;
    actor.speed = 0;
    actor.action = "ready";
  });
  fieldingPlay = null;
}

function setFieldPlacement(type) {
  const positions = fieldPlacements[type] || fieldPlacements.straight;
  fielders.forEach((fielder, index) => {
    [fielder.homeX, fielder.homeZ] = positions[index];
  });
}

function update(dt) {
  if (!isMatchActive()) return;
  if (delivery.phase === "bonusOffer" || delivery.phase === "inningsBreak" || delivery.phase === "tutorialWait") return;
  if (delivery.phase === "rewardMock") {
    updateBonusRewardFlow();
    return;
  }
  updateFielders(dt);
  if (delivery.phase === "batterChange") {
    updateBatterChange();
    return;
  }
  if (delivery.phase === "fielderCaught" || delivery.phase === "fielderStopped") {
    updateFielderResolution();
    return;
  }
  if (delivery.phase === "groundStopped") {
    if (performance.now() >= delivery.resultAt + 700) finishCurrentBall(420);
    return;
  }
  if (delivery.phase === "held" || delivery.phase === "windup" || delivery.phase === "incoming" || delivery.phase === "wicketHit" || delivery.phase === "dead") {
    updateDelivery(dt);
    return;
  }
  updateShot(dt);
}

function getBowlerReleaseProgress(now = visualGameTime()) {
  if (delivery.phase === "windup") {
    return Math.min(1, Math.max(0, (now - delivery.windupAt) / deliveryWindupMs));
  }
  if (delivery.phase === "incoming") {
    // Ease him back to his set position after the ball leaves his hand.
    return Math.max(0, 1 - (now - delivery.releasedAt) / 260);
  }
  return 0;
}

function bowlerHandPosition(progress = 0) {
  return {
    // Tuned to the visible hand in the new release sprite, rather than to the bowler's feet.
    x: 1.84 - progress * 0.06,
    y: 1.46 + progress * 0.08,
    z: bowlingPoppingCreaseZ + 0.06 - progress * 0.5
  };
}

function placeBallInBowlerHand(progress = 0) {
  const hand = bowlerHandPosition(progress);
  ball.x = hand.x;
  ball.y = hand.y;
  ball.z = hand.z;
  ball.vx = ball.vy = ball.vz = 0;
}

function estimateBounceTime() {
  let simulatedY = ball.y;
  let simulatedVy = ball.vy;
  const step = 0.005;
  for (let elapsed = step; elapsed <= 2; elapsed += step) {
    simulatedVy -= 9.8 * step;
    simulatedY += simulatedVy * step;
    if (simulatedY - ball.radius <= 0) return elapsed;
  }
  return 0.65;
}

function configurePlannedDeliveryPath() {
  const plan = delivery.plan;
  if (!plan) return;
  const bounceTime = estimateBounceTime();
  const bounceZ = ball.z + ball.vz * bounceTime;
  const postBounceVz = ball.vz * 0.96;
  const timeAfterBounce = Math.max(
    0.1,
    (bounceZ - (battingStumpsZ + ball.radius)) / Math.abs(postBounceVz)
  );

  if (plan.type === "straight") {
    // A straight ball follows one line through the bounce. The 0.96 term mirrors
    // the existing skid slowdown so the planned target still reaches the wicket.
    ball.vx = (plan.finalTargetX - ball.x) / (bounceTime + timeAfterBounce * 0.96);
    delivery.spin = null;
    return;
  }

  // Spin balls first head for their planned bounce point. The lateral turn is only
  // activated after that bounce, so the ball never snaps sideways in mid-air.
  ball.vx = (plan.bounceX - ball.x) / bounceTime;
  delivery.spin = {
    active: false,
    targetX: plan.finalTargetX,
    acceleration: 0
  };
}

function activatePostBounceSpin() {
  if (!delivery.spin || delivery.spin.active) return;
  const timeToStumps = Math.max(
    0.1,
    (ball.z - (battingStumpsZ + ball.radius)) / Math.abs(ball.vz)
  );
  // Constant lateral acceleration gives a gradual, readable turn after the bounce.
  // The target is planned before release, so this is physics execution—not a late outcome change.
  delivery.spin.acceleration = 2 * (
    delivery.spin.targetX - ball.x - ball.vx * timeToStumps
  ) / (timeToStumps * timeToStumps);
  delivery.spin.active = true;
}

function missBallStatus() {
  const side = delivery.plan?.missSide || (ball.x >= 0 ? "off" : "leg");
  return side === "off"
    ? "Ball passed outside off stump — dot ball."
    : "Ball passed down leg side — dot ball.";
}

function beginDelivery(now) {
  if (!isMatchActive()) return;
  delivery.plan = tutorial.active ? tutorialDelivery : deliveryDeck[ballsBowled] || createPlannedDelivery("straight", "miss");
  delivery.phase = "windup";
  delivery.windupAt = now;
  timingRunning = false;
  statusElement.textContent = `${deliveryCueLabel()} delivery coming…`;
}

function releaseDelivery(now) {
  placeBallInBowlerHand(1);
  // A deliberately gentle first-version underarm ball: one clear bounce and enough time
  // for a phone player to see it, judge it, and tap a target.
  ball.vy = 0.9;
  ball.vz = -5.76;
  configurePlannedDeliveryPath();
  delivery.bounced = false;
  delivery.phase = "incoming";
  delivery.releasedAt = now;
  timingRunning = true;
  updateTimingGauge();
  audioManager.playRelease();
  statusElement.textContent = `Ball released — tap a letter as it reaches ${activeBatter().name}.`;
}

function isBallPlayable() {
  return isMatchActive()
    && delivery.phase === "incoming"
    && !shotAttempted
    && ball.z <= playableStartZ
    // Once it reaches the wicket line, a late batter has missed the ball.
    && ball.z >= playableEndZ;
}

function updateDelivery(dt) {
  const now = performance.now();
  if (delivery.phase === "held") {
    placeBallInBowlerHand();
    const fieldSettled = fielders.every((fielder) =>
      Math.hypot(fielder.x - fielder.homeX, fielder.z - fielder.homeZ) <= 0.08
    );
    if (!fieldSettled) {
      // Preserve a readable settled field before the bowler begins his wind-up.
      delivery.nextAt = Math.max(delivery.nextAt, now + 700);
      return;
    }
    if (now >= delivery.nextAt) beginDelivery(now);
    return;
  }

  if (delivery.phase === "windup") {
    const progress = Math.min(1, (now - delivery.windupAt) / deliveryWindupMs);
    placeBallInBowlerHand(progress);
    if (progress >= 1) releaseDelivery(now);
    return;
  }

  if (delivery.phase === "dead") {
    if (now >= resetTime) completeBall();
    return;
  }

  if (delivery.phase === "wicketHit") {
    // Keep the ball visibly resting against the wicket for a moment before the reset.
    if (now >= delivery.resultAt + 760) {
      finishCurrentBall(520);
    }
    return;
  }

  // Before its one bounce the ball drops naturally. After that bounce it skids low
  // toward Lohit, preventing the unrealistic second and third bounces.
  if (!delivery.bounced) ball.vy -= 9.8 * dt;
  if (delivery.bounced && delivery.spin?.active) ball.vx += delivery.spin.acceleration * dt;
  ball.x += ball.vx * dt;
  if (!delivery.bounced) ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  // A tap goes straight to contact, so the batter takes his backlift as the ball
  // enters reach. An unplayed delivery naturally carries him back to his stance.
  if (!shotAttempted) driveAnimation.phase = isBallPlayable() ? "backlift" : "idle";

  if (!delivery.bounced && ball.y - ball.radius <= 0) {
    ball.y = ball.radius;
    ball.vy = 0;
    ball.vx *= 0.96;
    ball.vz *= 0.96;
    delivery.bounced = true;
    audioManager.playBounce();
    activatePostBounceSpin();
  }

  // Only a line planned to target the wicket may produce a bowled dismissal. A planned
  // miss stays a legal dot ball even when Lohit does not attempt a shot.
  if (delivery.plan?.outcome === "stumps"
    && ball.z <= battingStumpsZ + ball.radius
    && ball.y <= 2.05
    && Math.abs(ball.x) <= 0.43) {
    ball.z = battingStumpsZ + ball.radius;
    ball.y = Math.max(ball.radius * 1.2, ball.y);
    ball.vx = ball.vy = ball.vz = 0;
    delivery.phase = "wicketHit";
    delivery.resultAt = now;
    timingRunning = false;
    audioManager.playWicket();
    audioManager.playCallout("bowled");
    queueBallResult({
      wicket: true,
      dismissal: "bowled",
      label: "Wicket — bowled",
      status: `Bowled! ${activeBatter().name}'s stumps are dismantled.`
    });
    return;
  }

  if (ball.z < battingStumpsZ - 1.35) {
    queueBallResult({ label: "Dot ball", status: missBallStatus() });
    finishCurrentBall(500);
  }
}

function updateShot(dt) {
  const groundDrive = shotProfile?.kind === "ground-drive";
  if (groundDrive) {
    const hadBounced = shotHasBounced;
    advanceGroundDrive(ball, dt);
    shotHasBounced = ball.bounced;
    if (!hadBounced && shotHasBounced) audioManager.playBounce();
  } else {
    ball.vy -= 9.8 * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;

    if (ball.y - ball.radius <= 0) {
      const firstShotBounce = !shotHasBounced;
      ball.y = ball.radius;
      ball.vy = Math.abs(ball.vy) * 0.61;
      ball.vx *= 0.9;
      ball.vz *= 0.9;
      shotHasBounced = true;
      if (firstShotBounce) audioManager.playBounce();
    }
  }
  if (ball.y + ball.radius >= court.ceiling) {
    ball.y = court.ceiling - ball.radius;
    ball.vy = -Math.abs(ball.vy) * 0.72;
    // Roof-rebound catches are intentionally excluded from this version. A roof touch can still
    // lead to a later ground stop after the ball comes down.
    shotHasTouchedRoof = true;
  }

  // Fielders are tested before the scoring walls. This makes their visual positions
  // authoritative: a ball can only be stopped or caught by a player it visibly reaches.
  if (resolveFielderInteraction()) {
    return;
  }
  releaseMissedFieldingPlay();
  if (ball.x - ball.radius <= -court.halfWidth || ball.x + ball.radius >= court.halfWidth) {
    const hitLeft = ball.x < 0;
    ball.x = hitLeft ? -court.halfWidth + ball.radius : court.halfWidth - ball.radius;
    if (!scoredThisBall) scoreRuns(ball.y >= frontWallScoreDivider ? 2 : 1);
    ball.vx *= -0.68;
  }
  if (ball.z + ball.radius >= court.farZ) {
    ball.z = court.farZ - ball.radius;
    if (!scoredThisBall) scoreRuns(ball.y >= frontWallScoreDivider ? 6 : 4);
    ball.vz *= -0.68;
  }
  if (ball.z - ball.radius <= court.nearZ) {
    ball.z = court.nearZ + ball.radius;
    ball.vz *= -0.68;
    // Rear-wall rebound catches are deliberately deferred beyond this version.
    shotHasTouchedRearWall = true;
  }
  const shotTimedOut = performance.now() >= resetTime || ball.z < court.nearZ + 0.2;
  const groundBallStopped = groundDrive && ball.rolling && !ball.vx && !ball.vz;
  if (groundDrive && !pendingBallResult && (groundBallStopped || shotTimedOut)) {
    ball.vx = ball.vy = ball.vz = 0;
    ball.y = ball.radius;
    delivery.phase = "groundStopped";
    delivery.resultAt = performance.now();
    queueBallResult({ label: "Dot ball", status: "Ball stopped — dot ball." });
    return;
  }
  if (shotTimedOut) finishCurrentBall(450);
}

function releaseMissedFieldingPlay() {
  // A prediction is not allowed to own the ball indefinitely. If the selected player
  // has missed the planned meeting moment, release the attempt and let physics continue.
  if (!fieldingPlay || delivery.phase !== "shot" || !Number.isFinite(fieldingPlay.expiresAt)) return;
  if (performance.now() < fieldingPlay.expiresAt) return;
  fieldingPlay.actor.action = "ready";
  fieldingPlay.actor.speed = 0;
  fieldingPlay = null;
}

function resolveFielderInteraction() {
  // A scoring wall always wins if it was reached first, and only the player selected
  // from the predicted path is allowed to resolve this ball.
  if (scoredThisBall || pendingBallResult) return false;
  const fielder = fieldingPlay?.actor;
  if (!fielder) return false;
  const distance = Math.hypot(ball.x - fielder.x, ball.z - fielder.z);

  const canCatch = Boolean(shotProfile?.catchEligible)
    && distance <= fielder.catchRadius
    && !shotHasBounced
    && !shotHasTouchedRoof
    && !shotHasTouchedRearWall
    && ball.y >= fielder.catchMinHeight
    && ball.y <= fielder.catchMaxHeight;

  if (canCatch) {
    // Preserve the actual meeting point instead of snapping the ball to a distant sprite.
    // The selected catcher is already in a hands-up action pose at this close distance.
    fielder.action = "catch";
    ball.vx = ball.vy = ball.vz = 0;
    delivery.phase = "fielderCaught";
    delivery.resultAt = performance.now();
    audioManager.playCatch();
    audioManager.playCallout("caught");
    queueBallResult({
      wicket: true,
      dismissal: "caught",
      fielderLabel: fielder.label,
      label: `Wicket — caught by ${fielder.label}`,
      status: `${activeBatter().name} caught by ${fielder.label}!`
    });
    return true;
  }

  const canStop = shotHasBounced && distance <= fielder.radius;
  if (!canStop) return false;

  // A stopped ball is placed at the selected player's feet only after the player has
  // reached the same small interaction zone as the actual moving ball.
  fielder.action = "stop";
  ball.x = fielder.x;
  ball.y = ball.radius;
  ball.z = fielder.z;
  ball.vx = ball.vy = ball.vz = 0;
  delivery.phase = "fielderStopped";
  delivery.resultAt = performance.now();
  audioManager.playStop();
  queueBallResult({
    label: `Dot ball — stopped by ${fielder.label}`,
    status: `Stopped by ${fielder.label} — dot ball.`
  });
  return true;
}

function updateFielderResolution() {
  // Leave the ball visibly at the fielder for a short beat. The official ball result
  // is still applied only after this display period, via completeBall().
  if (performance.now() >= delivery.resultAt + 700) finishCurrentBall(420);
}

function scoreRuns(runs) {
  audioManager.playWall(runs);
  if (runs === 4) audioManager.playCallout("four");
  if (runs === 6) audioManager.playCallout("six");
  queueBallResult({
    runs,
    label: `${runs} run${runs === 1 ? "" : "s"}`,
    status: `${runs} run${runs === 1 ? "" : "s"}! First scoring-wall contact is locked.`
  });
  resetTime = performance.now() + 1450;
}

function createShotProfile(timing, lofted, timingAtTap = 0.5, deliveryLine = 0, angle = 0) {
  const directionBias = timing.side === "early" ? -0.16 : timing.side === "late" ? 0.16 : 0;

  if (!lofted) {
    // Normal Loft Off batting is deliberately kept below catching height and lands
    // before the inner ring. The value is a low driven bounce, not a disguised loft.
    const isGoodOrPerfect = timing.band === "good" || timing.band === "perfect";
    return {
      kind: "ground-drive",
      catchEligible: false,
      contactHeight: 0.27,
      verticalVelocity: isGoodOrPerfect ? 0.72 : 0.9,
      speedMultiplier: timing.band === "perfect" ? 1.05 : timing.band === "good" ? 0.95 : 0.8,
      directionBias: timing.band === "mistimed" ? directionBias * 0.55 : 0
    };
  }

  // A delivery nearer the intended side of the bat is easier to hit cleanly.
  // Both timing and the real incoming line influence every direction equally.
  const timingError = Math.min(1, Math.abs(timingAtTap - 0.5) / 0.5);
  const preferredLine = Math.sin(angle) * 0.4;
  const lineError = Math.min(1, Math.max(0, (Math.abs(deliveryLine - preferredLine) - 0.12) / 1.0));
  const contactQuality = Math.max(0, 1 - 0.8 * timingError - 0.38 * lineError);
  return {
    kind: "loft",
    catchEligible: true,
    contactHeight: 0.82,
    verticalVelocity: 6 + 5.45 * contactQuality + 2 * timingError ** 2,
    speedMultiplier: 0.7 + 0.35 * contactQuality,
    directionBias: (timingAtTap - 0.5) * 0.24
      + Math.max(-1.5, Math.min(1.5, deliveryLine - preferredLine)) * 0.13 * lineError,
    contactQuality
  };
}

function launchBall(angle) {
  if (shotTargets.disabled || !isBallPlayable()) return;
  // Sample the displayed ball position at the instant the target is pressed.
  updateTimingGauge();
  const timing = getTimingResult(timingPosition);
  shotAttempted = true;
  shotTargets.disabled = true;
  shotAngle = angle;
  timingRunning = false;
  driveAnimation.phase = "contact";
  driveAnimation.startedAt = performance.now();
  if (timing.isExtreme) {
    inPlay = true;
    loftButton.disabled = true;
    statusElement.textContent = `${timing.label} — missed the ball!`;
    return;
  }
  if (tutorial.active) tutorial.shotPlayed = true;
  audioManager.playBat(timing);
  // Pull the delivery into Lohit's contact area before sending it away from the bat.
  // The whole shot profile is fixed here, before fielders predict its path.
  shotProfile = createShotProfile(timing, loftSelected, timingPosition, ball.x, angle);
  const resolvedAngle = clampShotAngle(angle + shotProfile.directionBias);
  ball.x = Math.max(-0.42, Math.min(0.42, ball.x));
  ball.y = Math.max(shotProfile.contactHeight, ball.radius * 1.1);
  ball.z = battingStumpsZ + 0.48;
  const shotSpeed = 20.5 * shotProfile.speedMultiplier;
  const horizontalAccuracy = loftSelected ? 1 : timing.accuracy;
  ball.vx = Math.sin(resolvedAngle) * shotSpeed * horizontalAccuracy;
  ball.vy = shotProfile.verticalVelocity;
  ball.vz = Math.cos(resolvedAngle) * shotSpeed;
  ball.bounced = false;
  ball.rolling = false;
  // Pick one reachable defender from the projected path before the ball starts moving.
  // This avoids every fielder reacting late to the same live ball.
  fieldingPlay = predictFieldingPlay();
  delivery.phase = "shot";
  inPlay = true;
  scoredThisBall = false;
  shotWasLofted = loftSelected;
  shotHasBounced = false;
  shotHasTouchedRoof = false;
  shotHasTouchedRearWall = false;
  resetTime = performance.now() + 6200;
  loftButton.disabled = true;
  const shotDescription = loftSelected
    ? shotProfile.contactQuality >= 0.93 ? "clean loft" : "lofted shot with less clean contact"
    : "grounded ball";
  statusElement.textContent = `${timing.label} timing — ${shotDescription} in play…`;
}

function getTimingResult(position) {
  // The outer bands are missed swings; the other bands make contact.
  if (position < 0.1) return { label: "Early", band: "extreme", side: "early", isExtreme: true, accuracy: 0.64 };
  if (position < 0.2) return { label: "Mistimed early", band: "mistimed", side: "early", isExtreme: false, accuracy: 0.78 };
  if (position < 0.35) return { label: "Good", band: "good", side: "early", isExtreme: false, accuracy: 0.94 };
  if (position <= 0.65) return { label: "Perfect", band: "perfect", side: null, isExtreme: false, accuracy: 1 };
  if (position <= 0.8) return { label: "Good", band: "good", side: "late", isExtreme: false, accuracy: 0.94 };
  if (position <= 0.9) return { label: "Mistimed late", band: "mistimed", side: "late", isExtreme: false, accuracy: 0.78 };
  return { label: "Late", band: "extreme", side: "late", isExtreme: true, accuracy: 0.64 };
}

function updateTimingGauge() {
  if (!timingRunning || delivery.phase !== "incoming") return;
  // The centre of Perfect sits nearer the bat, while both extreme bands remain
  // inside the existing playable portion of the delivery.
  const progress = ball.z >= playablePerfectZ
    ? 0.5 * (playableStartZ - ball.z) / (playableStartZ - playablePerfectZ)
    : 0.5 + 0.5 * (playablePerfectZ - ball.z) / (playablePerfectZ - playableEndZ);
  timingPosition = Math.max(0, Math.min(1, progress));
  timingMarker.style.left = `${timingPosition * 100}%`;
}

function resetBall(message) {
  if (!isMatchActive()) return;
  delivery.phase = "held";
  delivery.nextAt = performance.now() + deliveryDelayMs;
  delivery.bounced = false;
  delivery.plan = tutorial.active ? tutorialDelivery : deliveryDeck[ballsBowled] || null;
  setFieldPlacement(delivery.plan?.type);
  delivery.spin = null;
  placeBallInBowlerHand();
  inPlay = false;
  shotAttempted = false;
  scoredThisBall = false;
  shotWasLofted = false;
  shotProfile = null;
  shotHasBounced = false;
  shotHasTouchedRoof = false;
  shotHasTouchedRearWall = false;
  fieldingPlay = null;
  fieldingActors.forEach((actor) => {
    actor.action = "ready";
    actor.speed = 0;
  });
  driveAnimation.phase = "idle";
  timingRunning = false;
  audioManager.resetBallCallLock();
  timingPosition = 0;
  timingMarker.style.left = "0%";
  loftButton.disabled = false;
  statusElement.textContent = message;
}

function clampShotAngle(angle) {
  const limit = 70 * Math.PI / 180;
  return Math.max(-limit, Math.min(limit, angle));
}

function toggleLoft() {
  if (!isMatchActive() || inPlay || ["bonusOffer", "rewardMock", "inningsBreak"].includes(delivery.phase)) return;
  audioManager.playUi();
  loftSelected = !loftSelected;
  loftButton.classList.toggle("is-selected", loftSelected);
  loftButton.setAttribute("aria-pressed", String(loftSelected));
  loftButton.textContent = loftSelected ? "Loft: On" : "Loft: Off";
  if (tutorial.active && tutorial.stage === "loftSetup") tutorialContinue.disabled = !loftSelected;
  showShotSelection();
}

function showShotSelection() {
  const shotType = loftSelected ? "Lofted" : "Grounded";
  statusElement.textContent = isBallPlayable()
    ? `${shotType} shot selected — tap a letter to play.`
    : `${shotType} shot prepared — wait for the underarm delivery.`;
}

function frame(now) {
  const dt = Math.min(0.033, (now - lastFrame) / 1000);
  lastFrame = now;
  update(dt);
  updateTimingGauge();
  const disableTargets = !isBallPlayable();
  if (shotTargets.disabled !== disableTargets) shotTargets.disabled = disableTargets;
  drawCourt();
  drawBall();
  requestAnimationFrame(frame);
}

Array.from(shotTargets.elements).forEach((button, index, buttons) => {
  const angle = (index / (buttons.length - 1) * 2 - 1) * 70 * Math.PI / 180;
  button.style.setProperty("--position", `${index / (buttons.length - 1) * 100}%`);
  button.addEventListener("pointerdown", (event) => {
    if (event.isPrimary && event.button === 0) launchBall(angle);
  });
  // Keyboard and assistive activations have no pointer press. Ignore the
  // follow-up click produced when a touch or mouse button is released.
  button.addEventListener("click", (event) => {
    if (event.detail === 0 && !event.pointerType) launchBall(angle);
  });
});
loftButton.addEventListener("click", toggleLoft);
tutorialContinue.addEventListener("click", () => {
  audioManager.playUi();
  continueTutorial();
});
[tutorialSkip, tutorialSkipPaused, tutorialSkipGuide].forEach((button) => {
  button.addEventListener("click", () => {
    audioManager.playUi();
    finishTutorial();
  });
});
inningsBreakContinue.addEventListener("click", () => {
  audioManager.playUi();
  continueInnings();
});
pauseButton.addEventListener("click", pauseMatch);
startResumeButton.addEventListener("click", () => {
  audioManager.prepareFromGesture();
  audioManager.playUi();
  resumeFrozenMatch();
});
openHowToPlayButton.addEventListener("click", () => {
  audioManager.playUi();
  showHowToPlay();
});
closeHowToPlayButton.addEventListener("click", () => {
  audioManager.playUi();
  showMenuHome();
});
playAgainButton.addEventListener("click", () => {
  audioManager.playUi();
  showFreshStartMenu();
});
watchAdButton.addEventListener("click", () => {
  audioManager.playUi();
  applyBonusLineupChoice("unlocked");
});
skipSamratButton.addEventListener("click", () => {
  audioManager.playUi();
  applyBonusLineupChoice("skipped");
});
soundToggleButton.addEventListener("click", () => {
  audioManager.toggle();
  if (audioManager.isEnabled()) audioManager.playUi();
});
window.addEventListener("resize", resizeCanvas);
window.addEventListener("load", refreshMenuActionState, { once: true });
resizeCanvas();
showFreshStartMenu();
requestAnimationFrame(frame);
