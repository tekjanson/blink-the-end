(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.createRigMotionClips = function createRigMotionClips() {
    var clipCache = {};
    var DEG2RAD = Math.PI / 180;
    var preloaded = false;

    var ALL_CLIP_IDS = [
      "human-idle",
      "human-walk",
      "human-sprint",
      "human-jump-glide",
      "human-slash-combo",
      "human-blink-dash",
      "mech-walk",
      "mech-heavy-stomp",
      "bug-tripod-scurry",
      "bug-cautious-creep",
      "bug-alert-rear",
      "quadruped-walk",
      "quadruped-trot",
      "quadruped-gallop",
      "raptor-wingbeat-glide",
      "hopper-crouch-leap",
    ];

    function clamp(v, lo, hi) {
      return v < lo ? lo : (v > hi ? hi : v);
    }

    function lerp(a, b, k) {
      return a + (b - a) * k;
    }

    function requestMotionClip(clipId) {
      if (!clipId) return null;
      if (clipCache[clipId]) return clipCache[clipId];
      var entry = { id: clipId, clip: null, loading: true, failed: false };
      clipCache[clipId] = entry;
      if (typeof fetch !== "function") {
        entry.failed = true;
        entry.loading = false;
        return entry;
      }
      fetch("./assets/motion-clips/" + clipId + ".motion.json")
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          if (!data || !data.bones) {
            entry.failed = true;
            entry.loading = false;
            return;
          }
          entry.clip = data;
          entry.loading = false;
        })
        .catch(function () {
          entry.failed = true;
          entry.loading = false;
        });
      return entry;
    }

    function preloadMotionClips() {
      if (preloaded || typeof fetch !== "function") return ALL_CLIP_IDS.length;
      preloaded = true;
      for (var i = 0; i < ALL_CLIP_IDS.length; i += 1) {
        requestMotionClip(ALL_CLIP_IDS[i]);
      }
      return ALL_CLIP_IDS.length;
    }

    function _interpTrack(arr, fIdx, loop) {
      if (!Array.isArray(arr) || !arr.length) return 0;
      if (arr.length === 1) return Number(arr[0]) || 0;
      var n = arr.length;
      var i0 = Math.floor(fIdx);
      var frac = fIdx - i0;
      if (loop) i0 = ((i0 % n) + n) % n;
      else i0 = Math.max(0, Math.min(n - 1, i0));
      var i1 = loop ? (i0 + 1) % n : Math.min(n - 1, i0 + 1);
      return (Number(arr[i0]) || 0) + ((Number(arr[i1]) || 0) - (Number(arr[i0]) || 0)) * frac;
    }

    function _sampleContact(arr, fIdx, loop) {
      if (!Array.isArray(arr) || !arr.length) return false;
      var n = arr.length;
      var idx = Math.round(fIdx);
      if (loop) idx = ((idx % n) + n) % n;
      else idx = Math.max(0, Math.min(n - 1, idx));
      return Boolean(arr[idx]);
    }

    function sampleClipPose(clip, tSec) {
      if (!clip || !clip.bones) return null;
      var dur = Math.max(0.05, Number(clip.durationSec) || 1);
      var loop = clip.loop !== false;
      var t = Number(tSec) || 0;
      t = loop ? ((t % dur) + dur) % dur : Math.max(0, Math.min(dur, t));
      var u = t / dur;
      var tr = clip.torso || {};
      var lenT = Math.max((tr.pitchDeg && tr.pitchDeg.length) || 0, (tr.bobNorm && tr.bobNorm.length) || 0, 2);
      var fT = u * (lenT - (loop ? 0 : 1));
      var bones = {};
      var contacts = {};
      var anyContact = false;
      var contactMap = clip.contacts && typeof clip.contacts === "object" ? clip.contacts : {};
      var boneKeys = Object.keys(clip.bones);
      for (var bi = 0; bi < boneKeys.length; bi += 1) {
        var id = boneKeys[bi];
        var b = clip.bones[id];
        if (!b || !Array.isArray(b.upperDeg)) continue;
        var fB = u * (b.upperDeg.length - (loop ? 0 : 1));
        bones[id] = {
          upperDeg: _interpTrack(b.upperDeg, fB, loop),
          lowerDeg: _interpTrack(b.lowerDeg, fB, loop),
        };
        var ca = contactMap[id];
        var inContact = _sampleContact(ca, u * ((Array.isArray(ca) ? ca.length : 1) - (loop ? 0 : 1)), loop);
        contacts[id] = inContact;
        if (inContact) anyContact = true;
      }
      var hasContactData = Object.keys(contactMap).length > 0;
      return {
        phase: u,
        pitchDeg: _interpTrack(tr.pitchDeg, fT, loop),
        bobNorm: _interpTrack(tr.bobNorm, fT, loop),
        spineArchDeg: _interpTrack(tr.spineArchDeg, fT, loop),
        headCounterPitchDeg: _interpTrack(tr.headCounterPitchDeg, fT, loop),
        squashX: Array.isArray(tr.squashX) && tr.squashX.length ? _interpTrack(tr.squashX, fT, loop) : 1,
        squashY: Array.isArray(tr.squashY) && tr.squashY.length ? _interpTrack(tr.squashY, fT, loop) : 1,
        bones: bones,
        contacts: contacts,
        airborne: Boolean(clip.airborne) || (hasContactData && !anyContact),
      };
    }

    function selectEnemyClipId(kind, opts) {
      var o = opts || {};
      var active = Boolean(o.windup || o.charging);
      var moving = (Number(o.speed) || 0) > 16;
      if (kind === 0) {
        return active ? "bug-alert-rear" : (moving ? "bug-tripod-scurry" : "bug-cautious-creep");
      }
      if (kind === 1 || kind === 9) {
        return (active || moving) ? "mech-heavy-stomp" : "mech-walk";
      }
      if (kind === 2) {
        return o.charging ? "quadruped-gallop" : (moving || o.windup ? "quadruped-trot" : "quadruped-walk");
      }
      if (kind === 3 || kind === 7) {
        return active ? "human-slash-combo" : (moving ? "human-walk" : "human-idle");
      }
      if (kind === 4 || kind === 5 || kind === 8 || o.isFlying) {
        return "raptor-wingbeat-glide";
      }
      return active ? "hopper-crouch-leap" : (moving ? "human-walk" : "hopper-crouch-leap");
    }

    function sampleEnemyMotionPose(kind, opts) {
      var o = opts || {};
      var t = Number(o.time) || 0;
      var uid = Number(o.uid) || 0;
      var th = Number(o.targetH) || 72;
      var speed = Number(o.speed) || 0;
      var clipId = selectEnemyClipId(kind, o);
      var clipEntry = requestMotionClip(clipId);
      var clipObj = clipEntry && clipEntry.clip ? clipEntry.clip : null;
      var phaseRate = speed > 16 ? clamp(speed / 120, 0.75, 1.85) : 1.0;
      var pose = clipObj ? sampleClipPose(clipObj, (t + uid * 0.37) * phaseRate) : null;

      var bobY = pose ? pose.bobNorm * (th * 0.35) : Math.sin(t * (o.isFlying ? 3.2 : 2.6) + uid) * (o.isFlying ? 4.2 : 1.6);
      var tiltRad = pose ? pose.pitchDeg * DEG2RAD * 0.6 : Math.sin(t * 2.4 + uid) * 0.03;
      var scaleX = pose ? pose.squashX : 1.0;
      var scaleY = pose ? pose.squashY : 1.0;

      // Layer state-driven enemy-patrol-strike beats on top of species clip kinematics
      if (o.windup) {
        tiltRad = -0.18 + Math.sin(t * 18 + uid) * 0.03;
        scaleX *= 1.07;
        scaleY *= 0.91;
        bobY += th * 0.03;
      } else if (o.charging || o.flyState === "dashing" || o.flyState === "diving") {
        tiltRad += 0.16;
        scaleX *= 1.11;
        scaleY *= 0.92;
      } else if (o.stun || o.hitFlash) {
        tiltRad = 0.20 + Math.sin(t * 22 + uid) * 0.05;
        scaleX *= 0.94;
        scaleY *= 1.05;
      }
      if (o.execReady) {
        var pulse = Math.sin(t * 16 + uid);
        tiltRad += pulse * 0.05;
        scaleX *= 1 + pulse * 0.025;
      }
      if (o.bossPhase === 3 && kind >= 7) {
        var oc = Math.sin(t * 10.5);
        bobY += oc * 2.8;
        scaleX *= 1 + oc * 0.03;
        scaleY *= 1 - oc * 0.025;
      }

      return {
        clipId: clipId,
        bobY: clamp(bobY, -14, 14),
        tiltRad: clamp(tiltRad, -0.55, 0.55),
        scaleX: clamp(scaleX, 0.82, 1.22),
        scaleY: clamp(scaleY, 0.80, 1.20),
      };
    }

    return {
      ALL_CLIP_IDS: ALL_CLIP_IDS,
      DEG2RAD: DEG2RAD,
      clamp: clamp,
      lerp: lerp,
      requestMotionClip: requestMotionClip,
      preloadMotionClips: preloadMotionClips,
      sampleClipPose: sampleClipPose,
      selectEnemyClipId: selectEnemyClipId,
      sampleEnemyMotionPose: sampleEnemyMotionPose,
    };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
