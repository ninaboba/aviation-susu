/**
 * js/labs-manifest.js
 * Central manifest & localStorage mastery reader for ATPL Interactive Study Labs.
 * Loaded by index.html (Exam World) and labs.html (Study World).
 * Zero external dependencies — works offline & over file://.
 */

(function (global) {
  'use strict';

  const ATPL_LABS_MANIFEST = [
    {
      code: '081',
      subjectKey: 'pof',
      sectionId: 'cae_oxford',
      title: 'Principles of Flight (Aeroplanes)',
      shortTitle: 'Principles of Flight',
      subtitle: 'Ch. 1–16 • Fundamentals to Advanced ATPL (High-Speed, V-n, Propellers)',
      file: './labs/pof.html',
      mindmapFile: './labs/pof-mindmap.html',
      status: 'ready',
      tier: 'sim',
      phase: 1,
      moduleCount: 12,
      missionCount: 24,
      quizCount: 33,
      storageKey: 'pof_fundamentals__state',
      icon: 'plane',
      accent: 'cyan',
      topics: [
        'ISA & Airspeed',
        'Lift & Drag',
        'Stall & Stability',
        'Controls & Mechanics',
        'V-n & High-Speed',
        'Windshear & Props'
      ]
    },
    {
      code: '061',
      subjectKey: 'general_navigation',
      sectionId: 'cae_oxford',
      title: 'General Navigation',
      shortTitle: 'General Navigation',
      subtitle: 'Ch. 1–30 • Earth Geometry, Mercator/Lambert/Polar, Wind Triangle, 1-in-60 & Solar Time',
      file: './labs/gen.html',
      status: 'ready',
      tier: 'sim',
      phase: 2,
      moduleCount: 8,
      missionCount: 16,
      quizCount: 24,
      storageKey: 'lab_gen__state',
      icon: 'compass',
      accent: 'indigo',
      topics: [
        'Departure & GC/RL',
        'Magnetism & ANDS/UNOS',
        'Mercator & Lambert',
        'CRP-5 Wind Triangle',
        '1-in-60 Rule',
        'Solar Time & Twilight'
      ]
    },
    {
      code: '062',
      subjectKey: 'radio_navigation',
      sectionId: 'cae_oxford',
      title: 'Radio Navigation',
      shortTitle: 'Radio Navigation',
      subtitle: 'Ch. 1–18 • VOR/CDI/HSI, ADF/RMI, ILS False Glideslope, DME, Weather Radar & GNSS',
      file: './labs/rnav.html',
      status: 'ready',
      tier: 'sim',
      phase: 3,
      moduleCount: 8,
      missionCount: 16,
      quizCount: 24,
      storageKey: 'lab_rnav__state',
      icon: 'radio',
      accent: 'indigo',
      topics: [
        'Wave Propagation',
        'ADF/NDB & RMI',
        'VOR OBS & CDI',
        'ILS & False Capture',
        'DME Slant Range',
        'AWR Tilt & GNSS'
      ]
    },
    {
      code: '032',
      subjectKey: 'performance',
      sectionId: 'cae_oxford',
      title: 'Performance (Aeroplanes)',
      shortTitle: 'Performance',
      subtitle: 'Ch. 2–18 • Balanced Field Length, V₁/VR/V₂, Climb Segments, Flex vs Derate & Landing',
      file: './labs/perf.html',
      status: 'ready',
      tier: 'sim',
      phase: 4,
      moduleCount: 8,
      missionCount: 16,
      quizCount: 24,
      storageKey: 'lab_perf__state',
      icon: 'trending-up',
      accent: 'indigo',
      topics: [
        'TORA/TODA/ASDA/LDA',
        'Balanced V₁',
        '4 Climb Segments',
        'Flex vs Derate',
        'Drift-Down & CI',
        'Wet/Hydroplaning'
      ]
    },
    {
      code: '070',
      subjectKey: 'operational_procedures',
      sectionId: 'cae_oxford',
      title: 'Operational Procedures',
      shortTitle: 'Operational Procedures',
      subtitle: 'Visual Mindmap + ตารางสรุป 1 หน้า: OM A–D, MEL, Approach Cat A–E, CAT I–III, Oxygen, Wake & Fire',
      file: './labs/ops.html',
      status: 'ready',
      tier: 'tier3',
      format: 'mindmap',
      phase: 5,
      moduleCount: 6,
      missionCount: 0,
      quizCount: 0,
      storageKey: 'lab_ops__state',
      icon: 'clipboard-check',
      accent: 'emerald',
      topics: [
        'OM A–D & MEL',
        'Approach Cat A–E',
        'Cat I–III & App Ban',
        'Oxygen 10k/13k/FL250',
        'Wake 4–6 NM & HOT',
        'Fire, 90s Evac & DG'
      ]
    },
    {
      code: '090',
      subjectKey: 'communications',
      sectionId: 'cae_oxford',
      title: 'Communications',
      shortTitle: 'Communications',
      subtitle: 'Visual Mindmap + ตารางสรุป 1 หน้า: Callsigns, 25/8.33 kHz, Phraseology, MAYDAY & 7600 Flow',
      file: './labs/comms.html',
      status: 'ready',
      tier: 'tier3',
      format: 'mindmap',
      phase: 6,
      moduleCount: 6,
      missionCount: 0,
      quizCount: 0,
      storageKey: 'lab_comms__state',
      icon: 'headphones',
      accent: 'emerald',
      topics: [
        'Callsign Abbrev.',
        '25/8.33 kHz & Readback',
        'ROGER/WILCO/MONITOR',
        'MAYDAY & PAN-PAN',
        'Comms Fail 7600',
        'VHF LOS, ATIS/VOLMET'
      ]
    }
  ];

  const ATPL_EXTRA_GUIDES = [];

  const ATPLLabs = {
    getAll() {
      return ATPL_LABS_MANIFEST;
    },

    getGuides() {
      return ATPL_EXTRA_GUIDES;
    },

    getBySubjectKey(subjectKey) {
      if (!subjectKey) return null;
      return ATPL_LABS_MANIFEST.find((item) => item.subjectKey === subjectKey) || null;
    },

    getProgress(lab) {
      const totalM = (lab && lab.missionCount) || 0;
      const totalQ = (lab && lab.quizCount) || 0;
      const totalAll = totalM + totalQ;
      let doneM = 0;
      let doneQ = 0;

      if (lab && lab.storageKey) {
        try {
          const raw = global.localStorage.getItem(lab.storageKey);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
              if (parsed.missions && typeof parsed.missions === 'object') {
                doneM = Math.min(
                  totalM,
                  Object.values(parsed.missions).filter(Boolean).length
                );
              }
              if (parsed.quizzes && typeof parsed.quizzes === 'object') {
                doneQ = Math.min(
                  totalQ,
                  Object.values(parsed.quizzes).filter((v) => typeof v === 'number').length
                );
              }
            }
          }
        } catch (_) {}
      }

      const doneAll = doneM + doneQ;
      const pct = totalAll > 0 ? Math.round((doneAll / totalAll) * 100) : 0;
      return { doneM, totalM, doneQ, totalQ, doneAll, totalAll, pct };
    }
  };

  global.ATPL_LABS_MANIFEST = ATPL_LABS_MANIFEST;
  global.ATPL_EXTRA_GUIDES = ATPL_EXTRA_GUIDES;
  global.ATPLLabs = ATPLLabs;
})(window);
