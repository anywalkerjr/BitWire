import type { OperatorType } from './core/operators';
import type { Radix, VariableConstraint, VariableValidationResult } from './core/radix';
import { bitMask } from './core/operators';
import { formatValue, signedMax, signedMin } from './core/radix';
import type { ChapterGroup, LevelDefinition } from './data/levels';

export type Language = 'en' | 'ru';

export const LANGUAGE_STORAGE_KEY = 'bitwire-lang';

export function getInitialLanguage(): Language {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === 'en' || saved === 'ru') return saved;
  } catch {
    // Ignore storage access errors in sandboxed iframes
  }
  return 'en';
}

export function saveLanguage(lang: Language): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage access errors
  }
}

export interface UIStrings {
  // TopBar
  chapterShort: string;
  levelShort: string;
  selectLevelAria: string;
  availableLevelsAria: string;
  radixSwitcherAria: string;
  langSwitcherAria: string;
  variablesFull: string;
  variablesCompact: string;
  resetLabel: string;
  resetTitle: string;
  resetAria: string;
  crtTitle: string;
  crtAria: string;
  muteTitle: string;
  unmuteTitle: string;
  muteAria: string;
  unmuteAria: string;
  opsBtnFull: string;
  opsBtnCompact: string;
  opsTitle: string;
  opsAria: string;
  tag8Bit: string;
  tagDualOut: string;
  tagFault: string;
  tagAllGates: string;
  tagSigned: string;
  tagMystery: string;

  // Variables Drawer
  drawerAria: string;
  drawerTitle: string;
  unsignedLabel: string;
  signedLabel: string;
  signBitLabel: string;
  activeRadixLabel: string;
  previewingLabel: string;
  colVar: string;
  colAccess: string;
  colValue: string;
  colBits: string;
  colConstraint: string;
  accessFixed: string;
  accessTestInput: string;
  accessEditable: string;
  accessConstMask: string;
  lockedBySpec: string;
  drivenByPrefix: string;
  testSuiteFallback: string;
  unconstrained: string;
  statusValid: string;
  statusInvalid: string;
  onesUnit: string;
  warnPrefix: string;
  bitLabelSuffix: string;

  // Canvas HUD & Banners
  badge8Bit: string;
  badgeSignedMode: string;
  badgeMaxDelay: (max: number, current: number | null) => string;
  badgeUseAllGates: string;
  badgeFaultyOutHint: string;
  badgeFaultyOutNode: string;
  reopenBanner: string;
  testsSummaryPrefix: string;
  testCasePrefix: string;
  testPassBadge: string;
  testFailBadge: string;
  mandatoryUnplaced: (remaining: number) => string;
  mandatoryUnconnected: string;
  timingViolationBanner: (current: number, max: number) => string;
  victoryAllTests: (total: number) => string;
  victoryTargetMatched: string;
  victoryNextSuffix: string;
  victoryAllClearedSuffix: string;
  nextLevelBtn: string;
  replayBtn: string;
  dismissBannerAria: string;
  dismissBannerTitle: string;
  feedbackLoopError: string;

  // Hint System & Chapter Rewards
  hintBtnLocked: (count: number) => string;
  hintBtnUnlockedOn: string;
  hintBtnUnlockedOff: string;
  hintStripPrefix: string;
  hintEmptyTooltip: string;
  hintUnlockTitle: string;
  hintToggleTitle: string;
  chapterClearedRewardToast: (chapter: number, amount: number) => string;

  // Node labels
  nodeFix: string;
  nodeEdit: string;
  nodeErr: string;
  nodeMatch: string;
  nodeGates: string;
  nodeSlow: string;
  nodeFault: string;
  nodeGoal: string;
  tickShort: string;
  rowTarget: string;
  rowRaw: string;
  rowInFaulty: string;
  rowIn: string;
  removeGateTitle: string;
  mysteryHiddenOp: string;
  mysteryLockedTitle: string;

  // Inventory Dock
  dockAria: string;
  gateStockLabel: string;
  spawnGateAria: (gate: string, remaining: number) => string;
  inspectGateTitle: (gate: string) => string;
  inspectGateAria: (gate: string) => string;
  tipPlace: string;
  tipConnect: string;
  tipCut: string;
  tipPanZoom: string;
  tipDelete: string;

  // Canvas Zoom & Pan Toolbar
  zoomToolbarAria: string;
  zoomOutTitle: string;
  zoomInTitle: string;
  zoomResetTitle: string;
  zoomFitLabel: string;
  zoomFitTitle: string;

  // Operator Reference Panel
  opsPanelAria: string;
  opsPanelTitle: string;
  opsPanelSubtitle: string;
  opsCloseAria: string;
  opsInStockBadge: string;
  opsOrderMattersBadge: (opSymbol: string) => string;
  opsTruthTableLabel: string;
  opsShiftExamplesLabel: string;
  opsArithExamplesLabel: string;
  opsMysteryTitle: string;
  opsMysteryBody: string;
  opsHintFooter: string;
}

export const UI_STRINGS: Record<Language, UIStrings> = {
  en: {
    chapterShort: 'CH',
    levelShort: 'LVL',
    selectLevelAria: 'Select level',
    availableLevelsAria: 'Available levels',
    radixSwitcherAria: 'Number system radix switcher',
    langSwitcherAria: 'Interface language switcher',
    variablesFull: 'VARIABLES',
    variablesCompact: 'VARS',
    resetLabel: 'RESET',
    resetTitle: 'Reset current circuit',
    resetAria: 'Reset current level',
    crtTitle: 'Toggle CRT scanline overlay',
    crtAria: 'Toggle CRT scanlines',
    muteTitle: 'Mute terminal audio',
    unmuteTitle: 'Unmute terminal audio',
    muteAria: 'Mute audio',
    unmuteAria: 'Unmute audio',
    opsBtnFull: 'OPS',
    opsBtnCompact: 'OPS',
    opsTitle: 'Open operator reference & truth tables',
    opsAria: 'Toggle operator reference panel',
    tag8Bit: '8B',
    tagDualOut: '2OUT',
    tagFault: 'FLT',
    tagAllGates: 'ALL',
    tagSigned: '±',
    tagMystery: '???',

    drawerAria: 'Level variables table',
    drawerTitle: 'INPUT REGISTER TABLE',
    unsignedLabel: 'UNSIGNED',
    signedLabel: "SIGNED (2'S COMP)",
    signBitLabel: 'SIGN',
    activeRadixLabel: 'ACTIVE RADIX',
    previewingLabel: 'PREVIEWING',
    colVar: 'VAR',
    colAccess: 'ACCESS',
    colValue: 'VALUE',
    colBits: 'BITS',
    colConstraint: 'CONSTRAINT / STATUS',
    accessFixed: 'FIXED',
    accessTestInput: 'TEST INPUT',
    accessEditable: 'EDITABLE',
    accessConstMask: 'CONST MASK',
    lockedBySpec: 'LOCKED BY LEVEL SPEC',
    drivenByPrefix: 'DRIVEN BY',
    testSuiteFallback: 'TEST SUITE',
    unconstrained: 'UNCONSTRAINED',
    statusValid: 'VALID',
    statusInvalid: 'INVALID',
    onesUnit: 'ONES',
    warnPrefix: 'WARN',
    bitLabelSuffix: '-BIT',

    badge8Bit: '[8-BIT]',
    badgeSignedMode: "[MODE: SIGNED (2'S COMP)]",
    badgeMaxDelay: (max, current) =>
      `[MAX DELAY: ${max} ${max === 1 ? 'TICK' : 'TICKS'} | CURRENT: ${current === null ? '--' : current}]`,
    badgeUseAllGates: '[RULE: USE ALL GATES]',
    badgeFaultyOutHint: '[! FAULT: INVERTED OUT]',
    badgeFaultyOutNode: '[! FAULT: INVERTED]',
    reopenBanner: '[OK] VERIFIED — SHOW BANNER',
    testsSummaryPrefix: 'TESTS',
    testCasePrefix: 'TEST',
    testPassBadge: '[PASS]',
    testFailBadge: '[FAIL]',
    mandatoryUnplaced: (remaining) =>
      `[!] TARGET MATCHED — USE REMAINING GATES TO VERIFY (${remaining} LEFT IN STOCK)`,
    mandatoryUnconnected:
      '[!] TARGET MATCHED — CONNECT ALL PLACED GATES INTO CIRCUIT TO VERIFY',
    timingViolationBanner: (current, max) =>
      `[!] TIMING VIOLATION: DELAY ${current} > MAX ${max} ${max === 1 ? 'TICK' : 'TICKS'} — OPTIMIZE CIRCUIT`,
    victoryAllTests: (total) => `[OK] CIRCUIT VERIFIED // ALL ${total} TESTS PASSED`,
    victoryTargetMatched: '[OK] CIRCUIT VERIFIED // TARGET MATCHED',
    victoryNextSuffix: 'NEXT LEVEL',
    victoryAllClearedSuffix: 'ALL CHAPTERS CLEARED',
    nextLevelBtn: 'NEXT LEVEL',
    replayBtn: 'REPLAY LVL 01',
    dismissBannerAria: 'Dismiss victory banner',
    dismissBannerTitle: 'Hide banner to inspect circuit',
    feedbackLoopError: '[ERR] FEEDBACK LOOP BLOCKED // CIRCUIT MUST BE ACYCLIC',

    hintBtnLocked: (count) => `[ ? HINT (${count}) ]`,
    hintBtnUnlockedOn: '[ ? HINT: ON ]',
    hintBtnUnlockedOff: '[ ? HINT: OFF ]',
    hintStripPrefix: 'HINT',
    hintEmptyTooltip: 'Clear a chapter to earn +2 hints',
    hintUnlockTitle: "Spend 1 hint to permanently unlock this level's hint",
    hintToggleTitle: 'Toggle hint visibility',
    chapterClearedRewardToast: (chapter, amount) =>
      `[+] CHAPTER ${chapter} CLEARED: +${amount} HINTS AWARDED`,

    nodeFix: 'FIX',
    nodeEdit: 'EDIT',
    nodeErr: 'ERR',
    nodeMatch: 'MATCH',
    nodeGates: 'GATES!',
    nodeSlow: 'SLOW!',
    nodeFault: 'FAULT',
    nodeGoal: 'GOAL',
    tickShort: 'T',
    rowTarget: 'TGT',
    rowRaw: 'RAW',
    rowInFaulty: 'IN (~RAW)',
    rowIn: 'IN',
    removeGateTitle: 'Remove gate (refunds to inventory)',
    mysteryHiddenOp: 'HIDDEN OP',
    mysteryLockedTitle: 'Locked black-box gate (cannot be removed)',

    dockAria: 'Logic gate inventory dock',
    gateStockLabel: 'GATE STOCK:',
    spawnGateAria: (gate, remaining) => `Spawn ${gate} gate (${remaining} remaining)`,
    inspectGateTitle: (gate) => `Inspect ${gate} truth table`,
    inspectGateAria: (gate) => `Open truth table for ${gate}`,
    tipPlace: 'CLICK/DRAG GATE',
    tipConnect: 'CONNECT PINS',
    tipCut: 'CLICK WIRE TO CUT',
    tipPanZoom: 'DRAG GRID PAN · WHEEL ZOOM',
    tipDelete: 'DEL REMOVES GATE',

    zoomToolbarAria: 'Canvas zoom and pan controls',
    zoomOutTitle: 'Zoom out (min 50%)',
    zoomInTitle: 'Zoom in (max 100%)',
    zoomResetTitle: 'Reset zoom to 100%',
    zoomFitLabel: 'FIT',
    zoomFitTitle: 'Fit circuit and reset pan',

    opsPanelAria: 'Logic operator reference and truth tables',
    opsPanelTitle: 'OPERATOR REFERENCE // ALU & GATES',
    opsPanelSubtitle: 'BITWISE GATES, SHIFTS & ARITHMETIC ALU BLOCKS',
    opsCloseAria: 'Close operator reference',
    opsInStockBadge: 'IN STOCK',
    opsOrderMattersBadge: (opSymbol) => `NON-COMMUTATIVE: A (TOP) ${opSymbol} B (BOTTOM)`,
    opsTruthTableLabel: 'TRUTH TABLE',
    opsShiftExamplesLabel: '4-BIT EXAMPLES (BIN / DEC)',
    opsArithExamplesLabel: '4-BIT UNSIGNED EXAMPLES (MOD 16)',
    opsMysteryTitle: 'MYSTERY GATES (???) // BLACK BOX PROBE',
    opsMysteryBody:
      'Locked pre-placed ??? chips hide an unknown operator inside. They cannot be deleted, can be repositioned, and output live signals — wire inputs into them and inspect the output to deduce their truth table.',
    opsHintFooter: 'TIP: CLICK ? ON ANY GATE IN STOCK TO JUMP HERE · ESC TO CLOSE',
  },
  ru: {
    chapterShort: 'ГЛ',
    levelShort: 'УР',
    selectLevelAria: 'Выбор уровня',
    availableLevelsAria: 'Список уровней',
    radixSwitcherAria: 'Переключатель системы счисления',
    langSwitcherAria: 'Переключатель языка интерфейса',
    variablesFull: 'ПЕРЕМ.',
    variablesCompact: 'ПЕР.',
    resetLabel: 'СБРОС',
    resetTitle: 'Сбросить текущую схему',
    resetAria: 'Сбросить текущий уровень',
    crtTitle: 'Вкл/выкл эффект CRT-строк',
    crtAria: 'Переключить CRT-эффект',
    muteTitle: 'Выключить звук',
    unmuteTitle: 'Включить звук',
    muteAria: 'Выключить звук',
    unmuteAria: 'Включить звук',
    opsBtnFull: 'СПРАВКА',
    opsBtnCompact: 'ОП.',
    opsTitle: 'Открыть справочник операторов и таблицы истинности',
    opsAria: 'Переключить справочник операторов',
    tag8Bit: '8Б',
    tagDualOut: '2ВЫХ',
    tagFault: 'СБОЙ',
    tagAllGates: 'ВСЕ',
    tagSigned: '±',
    tagMystery: '???',

    drawerAria: 'Таблица переменных уровня',
    drawerTitle: 'ТАБЛИЦА ВХОДНЫХ РЕГИСТРОВ',
    unsignedLabel: 'БЕЗ ЗНАКА',
    signedLabel: 'ЗНАКОВЫЙ (ДОП. КОД)',
    signBitLabel: 'ЗНАК',
    activeRadixLabel: 'СИСТЕМА',
    previewingLabel: 'ПРОСМОТР',
    colVar: 'ПЕРЕМ.',
    colAccess: 'ДОСТУП',
    colValue: 'ЗНАЧЕНИЕ',
    colBits: 'БИТЫ',
    colConstraint: 'ОГРАНИЧЕНИЕ / СТАТУС',
    accessFixed: 'ФИКС.',
    accessTestInput: 'ВХОД ТЕСТА',
    accessEditable: 'РЕДАКТ.',
    accessConstMask: 'МАСКА',
    lockedBySpec: 'ЗАДАНО УСЛОВИЕМ УРОВНЯ',
    drivenByPrefix: 'ЗАДАЁТСЯ',
    testSuiteFallback: 'НАБОРОМ ТЕСТОВ',
    unconstrained: 'БЕЗ ОГРАНИЧЕНИЙ',
    statusValid: 'ОК',
    statusInvalid: 'ОШИБКА',
    onesUnit: 'ЕД.',
    warnPrefix: 'ВНИМ.',
    bitLabelSuffix: '-БИТ',

    badge8Bit: '[8-БИТ]',
    badgeSignedMode: '[РЕЖИМ: ЗНАКОВЫЙ (ДОП. КОД)]',
    badgeMaxDelay: (max, current) => {
      const unit = max === 1 ? 'ТАКТ' : max >= 2 && max <= 4 ? 'ТАКТА' : 'ТАКТОВ';
      return `[ЛИМИТ: ${max} ${unit} | СЕЙЧАС: ${current === null ? '--' : current}]`;
    },
    badgeUseAllGates: '[ПРАВИЛО: ВСЕ ВЕНТИЛИ]',
    badgeFaultyOutHint: '[! СБОЙ: ИНВЕРСИЯ OUT]',
    badgeFaultyOutNode: '[! СБОЙ: ИНВЕРСИЯ]',
    reopenBanner: '[OK] ПРОВЕРЕНО — ПОКАЗАТЬ',
    testsSummaryPrefix: 'ТЕСТЫ',
    testCasePrefix: 'ТЕСТ',
    testPassBadge: '[ОК]',
    testFailBadge: '[ОШИБКА]',
    mandatoryUnplaced: (remaining) =>
      `[!] ЦЕЛЬ ДОСТИГНУТА — ИСПОЛЬЗУЙТЕ ВСЕ ВЕНТИЛИ (ОСТАЛОСЬ: ${remaining})`,
    mandatoryUnconnected:
      '[!] ЦЕЛЬ ДОСТИГНУТА — ПОДКЛЮЧИТЕ ВСЕ ВЕНТИЛИ В СХЕМУ',
    timingViolationBanner: (current, max) =>
      `[!] ПРЕВЫШЕН ЛИМИТ ТАКТОВ: ${current} > ${max} — ОПТИМИЗИРУЙТЕ СХЕМУ`,
    victoryAllTests: (total) => {
      const noun =
        total % 10 === 1 && total % 100 !== 11
          ? 'ТЕСТ ПРОЙДЕН'
          : total % 10 >= 2 && total % 10 <= 4 && (total % 100 < 10 || total % 100 >= 20)
            ? 'ТЕСТА ПРОЙДЕНЫ'
            : 'ТЕСТОВ ПРОЙДЕНЫ';
      return `[OK] СХЕМА ПРОВЕРЕНА // ВСЕ ${total} ${noun}`;
    },
    victoryTargetMatched: '[OK] СХЕМА ПРОВЕРЕНА // ЦЕЛЬ ДОСТИГНУТА',
    victoryNextSuffix: 'ДАЛЕЕ',
    victoryAllClearedSuffix: 'ВСЕ ГЛАВЫ ПРОЙДЕНЫ',
    nextLevelBtn: 'ДАЛЕЕ',
    replayBtn: 'ЗАНОВО УР 01',
    dismissBannerAria: 'Скрыть баннер победы',
    dismissBannerTitle: 'Скрыть баннер, чтобы осмотреть схему',
    feedbackLoopError: '[ОШ.] ЗАМКНУТЫЙ КОНТУР ЗАБЛОКИРОВАН // СХЕМА ДОЛЖНА БЫТЬ АЦИКЛИЧНОЙ',

    hintBtnLocked: (count) => `[ ? ПОДСКАЗКА (${count}) ]`,
    hintBtnUnlockedOn: '[ ? ПОДСКАЗКА ]',
    hintBtnUnlockedOff: '[ ? ПОДСКАЗКА ]',
    hintStripPrefix: 'ПОДСКАЗКА',
    hintEmptyTooltip: 'Пройдите главу, чтобы получить +2 подсказки',
    hintUnlockTitle: 'Потратить 1 подсказку и навсегда открыть подсказку этого уровня',
    hintToggleTitle: 'Показать или скрыть подсказку',
    chapterClearedRewardToast: (chapter, amount) =>
      `[+] ГЛАВА ${chapter} ПРОЙДЕНА: +${amount} ПОДСКАЗКИ`,

    nodeFix: 'ФИКС',
    nodeEdit: 'РЕД.',
    nodeErr: 'ОШ.',
    nodeMatch: 'ОК',
    nodeGates: 'ВЕНТ.!',
    nodeSlow: 'МЕДЛ.!',
    nodeFault: 'СБОЙ',
    nodeGoal: 'ЦЕЛЬ',
    tickShort: 'Т',
    rowTarget: 'ЦЕЛЬ',
    rowRaw: 'ВХОД',
    rowInFaulty: 'ИТОГ (~)',
    rowIn: 'ФАКТ',
    removeGateTitle: 'Удалить вентиль (вернётся на склад)',
    mysteryHiddenOp: 'СКРЫТЫЙ ОП.',
    mysteryLockedTitle: 'Заблокированный чёрный ящик (нельзя удалить)',

    dockAria: 'Панель логических вентилей',
    gateStockLabel: 'СКЛАД:',
    spawnGateAria: (gate, remaining) => `Добавить вентиль ${gate} (осталось ${remaining})`,
    inspectGateTitle: (gate) => `Таблица истинности ${gate}`,
    inspectGateAria: (gate) => `Открыть таблицу истинности для ${gate}`,
    tipPlace: 'КЛИК/ПЕРЕТАСКИВАНИЕ',
    tipConnect: 'СОЕДИНЯЙТЕ ПИНЫ',
    tipCut: 'КЛИК ПО ПРОВОДУ — РАЗРЫВ',
    tipPanZoom: 'СЕТКА — СДВИГ · КОЛЕСО — ЗУМ',
    tipDelete: 'DEL — УДАЛИТЬ',

    zoomToolbarAria: 'Управление масштабом и сдвигом поля',
    zoomOutTitle: 'Уменьшить масштаб (мин. 50%)',
    zoomInTitle: 'Увеличить масштаб (макс. 100%)',
    zoomResetTitle: 'Сбросить масштаб до 100%',
    zoomFitLabel: 'ВПИСАТЬ',
    zoomFitTitle: 'Вписать схему и сбросить сдвиг',

    opsPanelAria: 'Справочник логических операторов и таблицы истинности',
    opsPanelTitle: 'СПРАВОЧНИК // АЛУ И ВЕНТИЛИ',
    opsPanelSubtitle: 'ПОБИТОВЫЕ ВЕНТИЛИ, СДВИГИ И АРИФМЕТИКА АЛУ',
    opsCloseAria: 'Закрыть справочник операторов',
    opsInStockBadge: 'НА СКЛАДЕ',
    opsOrderMattersBadge: (opSymbol) => `НЕКОММУТАТИВЕН: A (ВЕРХ) ${opSymbol} B (НИЗ)`,
    opsTruthTableLabel: 'ТАБЛИЦА ИСТИННОСТИ',
    opsShiftExamplesLabel: 'ПРИМЕРЫ 4-БИТ (BIN / DEC)',
    opsArithExamplesLabel: 'ПРИМЕРЫ 4-БИТ БЕЗ ЗНАКА (MOD 16)',
    opsMysteryTitle: 'ТАИНСТВЕННЫЕ ВЕНТИЛИ (???) // ЧЁРНЫЙ ЯЩИК',
    opsMysteryBody:
      'Заблокированные чипы ??? содержат скрытый оператор. Их нельзя удалить, но можно двигать и проверять в реальном времени — подайте входы и по результату определите, какая операция внутри.',
    opsHintFooter: 'СОВЕТ: НАЖМИТЕ ? НА ВЕНТИЛЕ В СКЛАДЕ ДЛЯ БЫСТРОГО ПЕРЕХОДА · ESC — ЗАКРЫТЬ',
  },
};

export const OPERATOR_DESCRIPTIONS: Record<Language, Record<OperatorType, string>> = {
  en: {
    NOT: 'Inverts every bit: 0 becomes 1 and 1 becomes 0.',
    AND: 'Outputs 1 only when BOTH input bits are 1.',
    OR: 'Outputs 1 when AT LEAST ONE input bit is 1.',
    XOR: 'Exclusive OR: outputs 1 only when the two bits DIFFER.',
    NAND: 'Inverted AND (Sheffer stroke): outputs 0 only when both bits are 1.',
    NOR: 'Inverted OR (Peirce arrow): outputs 1 only when both bits are 0.',
    XNOR: 'Bitwise equality: outputs 1 when both bits MATCH.',
    IMP: 'Logical implication (~A | B): outputs 0 ONLY when A=1 and B=0.',
    SHL: 'Logical shift left by 1 bit: multiplies by 2 (MSB drops off, 0 enters at LSB).',
    SHR: 'Logical shift right by 1 bit: integer division by 2 (LSB remainder drops, 0 enters at MSB).',
    ADD: 'Unsigned addition (A + B) masked to bit width; overflow wraps around modulo 2^bits.',
    SUB: 'Unsigned subtraction (A - B) masked to bit width; underflow wraps via Two\'s Complement.',
    MUL: 'Unsigned multiplication (A * B) masked to bit width; keeps the low bits on overflow.',
    DIV: 'Unsigned integer division (A / B, remainder dropped). Division by 0 safely outputs 0.',
  },
  ru: {
    NOT: 'Инвертирует каждый бит: 0 становится 1, а 1 становится 0.',
    AND: 'Выдаёт 1 только тогда, когда ОБА входных бита равны 1.',
    OR: 'Выдаёт 1, если ХОТЯ БЫ ОДИН входной бит равен 1.',
    XOR: 'Исключающее ИЛИ: выдаёт 1 только когда биты РАЗЛИЧАЮТСЯ.',
    NAND: 'Штрих Шеффера (инверсия AND): выдаёт 0 только если оба бита 1.',
    NOR: 'Стрелка Пирса (инверсия OR): выдаёт 1 только если оба бита 0.',
    XNOR: 'Побитовое равенство: выдаёт 1, когда оба бита СОВПАДАЮТ.',
    IMP: 'Импликация (~A | B): выдаёт 0 ТОЛЬКО при A=1 и B=0.',
    SHL: 'Логический сдвиг влево на 1 бит: умножает на 2 (старший бит теряется, справа входит 0).',
    SHR: 'Логический сдвиг вправо на 1 бит: целочисленное деление на 2 (младший бит теряется, слева входит 0).',
    ADD: 'Беззнаковое сложение (A + B) по маске разрядности; переполнение обнуляется по модулю 2^бит.',
    SUB: 'Беззнаковое вычитание (A - B) по маске разрядности; при A < B оборачивается в доп. коде.',
    MUL: 'Беззнаковое умножение (A * B) по маске разрядности; сохраняются младшие биты.',
    DIV: 'Целочисленное деление (A / B, остаток отбрасывается). Деление на 0 безопасно выдаёт 0.',
  },
};

export const CHAPTER_HEADINGS: Record<Language, Record<ChapterGroup['chapter'], string>> = {
  en: {
    1: 'CHAPTER 1 = BASICS',
    2: 'CHAPTER 2 = CHAINS && CONSTRAINTS',
    3: 'CHAPTER 3 = UNIVERSAL BASES && FAULTS',
    4: 'CHAPTER 4 = 8-BIT, MULTI-TEST && DUAL OUTPUTS',
    5: 'CHAPTER 5 = DECOYS && DEDUCTION',
    6: 'CHAPTER 6 = BITWISE SHIFTS',
    7: 'CHAPTER 7 = ARITHMETIC UNDER THE HOOD',
    8: "CHAPTER 8 = SIGNED NUMBERS && TWO'S COMPLEMENT",
    9: 'CHAPTER 9 = CLOCK TICKS && PROPAGATION DELAY',
    10: 'CHAPTER 10 = BLACK BOX && CPU ARCHITECTURE',
  },
  ru: {
    1: 'ГЛАВА 1 = ОСНОВЫ',
    2: 'ГЛАВА 2 = ЦЕПОЧКИ && ОГРАНИЧЕНИЯ',
    3: 'ГЛАВА 3 = БАЗИСЫ && СБОИ',
    4: 'ГЛАВА 4 = 8-БИТ, ТЕСТЫ && 2 ВЫХОДА',
    5: 'ГЛАВА 5 = ОБМАНКИ && ДЕДУКЦИЯ',
    6: 'ГЛАВА 6 = ПОБИТОВЫЕ СДВИГИ',
    7: 'ГЛАВА 7 = АРИФМЕТИКА ПОД КАПОТОМ',
    8: 'ГЛАВА 8 = ЗНАКОВЫЕ ЧИСЛА && ДОП. КОД',
    9: 'ГЛАВА 9 = ТАКТЫ && ЗАДЕРЖКА СИГНАЛА',
    10: 'ГЛАВА 10 = ЧЁРНЫЙ ЯЩИК && АРХИТЕКТУРА ЦП',
  },
};

export interface LevelTranslation {
  title: string;
  objective: string;
  hint: string;
}

export const LEVEL_TRANSLATIONS_RU: Record<string, LevelTranslation> = {
  'lvl-01': {
    title: 'Инвертор',
    objective: 'Преобразуйте вход A так, чтобы получить OUT. Попробуйте переключить BIN/HEX сверху.',
    hint: 'Проведите A через вентиль NOT, чтобы инвертировать каждый бит (0110 -> 1001).',
  },
  'lvl-02': {
    title: 'Побитовое OR',
    objective: 'Задайте переменную B (макс. 1 единица) в таблице переменных, чтобы получить OUT.',
    hint: 'Задайте B = 0100 (1 единица) в таблице переменных и объедините A с B через OR.',
  },
  'lvl-03': {
    title: 'Побитовое XOR',
    objective: 'Измените нужные биты A с помощью переменной B (макс. 2 единицы), чтобы получить OUT.',
    hint: 'Задайте B = 1010 (2 единицы) и подайте A и B на XOR, чтобы перевернуть биты 3 и 1.',
  },
  'lvl-04': {
    title: 'Импликация',
    objective: 'Получите OUT, настроив переменную B (макс. 1 единица) и доступные вентили.',
    hint: 'Задайте B = 0010 и подключите A (верхний пин) -> B (нижний пин) к IMP (~A | B некоммутативна).',
  },
  'lvl-05': {
    title: 'Штрих Шеффера',
    objective: 'Обнулите нужный разряд с помощью 1-битной маски B, чтобы получить OUT.',
    hint: 'Задайте B = 0100 (1 единица) и подайте A и B на NAND: 0 появляется только там, где оба бита равны 1.',
  },
  'lvl-06': {
    title: 'Запертая маска',
    objective: 'Получите целевое значение, используя все доступные вентили.',
    hint: 'Синтезируйте NAND, соединив AND последовательно с NOT.',
  },
  'lvl-07': {
    title: 'Шина из 3 входов',
    objective: 'Объедините фиксированные регистры A, B и C, используя все вентили, чтобы получить OUT.',
    hint: 'Сначала проведите A и B через AND, затем объедините результат с C через OR: (A & B) | C.',
  },
  'lvl-08': {
    title: 'Фильтр сигнала',
    objective: 'Отфильтруйте фиксированные входы A, B и C до целевого OUT, задействовав все 3 вентиля.',
    hint: 'Вычислите (A ^ B) через XOR, инвертируйте C через NOT и объедините оба сигнала через AND.',
  },
  'lvl-09': {
    title: 'Инъекция NOR',
    objective: 'Объедините фиксированные A, B и 1-битную маску C для получения OUT, используя все вентили.',
    hint: 'Подайте A и B на NOR (получится 0010), задайте C = 1000 и объедините сигналы через OR.',
  },
  'lvl-10': {
    title: 'Логическая цепь',
    objective: 'Босс Гл.2: проведите фиксированные A, B и C через все вентили, чтобы получить OUT.',
    hint: 'Сначала вычислите A -> B через IMP (A сверху, B снизу), затем объедините результат с C через XOR.',
  },
  'lvl-11': {
    title: 'Инвертор Шеффера',
    objective: 'Соберите NOT A, используя только вентиль на складе.',
    hint: 'Разветвите вход A сразу на ОБА входных пина одного вентиля NAND: A NAND A = ~A.',
  },
  'lvl-12': {
    title: 'AND из NAND',
    objective: 'Постройте A AND B, используя только вентили со склада.',
    hint: 'Подайте A и B на NAND1, чтобы получить ~(A & B), затем подайте выход NAND1 на ОБА входа NAND2.',
  },
  'lvl-13': {
    title: 'OR из NOR',
    objective: 'Постройте A OR B, используя только вентили со склада.',
    hint: 'Подайте A и B на NOR1, чтобы получить ~(A | B), затем подайте выход NOR1 на ОБА входа NOR2.',
  },
  'lvl-14': {
    title: 'Неисправный OUT',
    objective: 'Порт OUT повреждён и инвертирует входящие биты! Скомпенсируйте сбой.',
    hint: 'Поскольку OUT переворачивает все биты, подайте на него ~(ЦЕЛЬ) = 0110 — это ровно A XOR B.',
  },
  'lvl-15': {
    title: 'Универсальный XOR',
    objective: 'Соберите A XOR B, используя только вентили со склада.',
    hint: 'Классический XOR на 4 NAND: подайте A и B в NAND1, затем разветвите NAND1 с A в NAND2 и с B в NAND3, а их выходы соедините в NAND4.',
  },
  'lvl-16': {
    title: 'Инверсия полубайта',
    objective: '8-битный режим! Инвертируйте только старшие 4 бита A для совпадения с OUT. Попробуйте HEX.',
    hint: 'Инвертируйте B (00001111 -> 11110000) через NOT, затем объедините с A через XOR для инверсии старшего полубайта.',
  },
  'lvl-17': {
    title: 'Установка LSB',
    objective: 'Установите младший бит (LSB) числа A в 1 на всех 3 тестах.',
    hint: 'Задайте постоянную маску B = 0001 в таблице переменных и соедините A и B через OR.',
  },
  'lvl-18': {
    title: 'Средние биты',
    objective: 'Инвертируйте только два средних бита A на всех 3 тестах.',
    hint: 'Задайте постоянную маску B = 0110 (2 единицы) в таблице переменных и подайте A и B на XOR.',
  },
  'lvl-19': {
    title: 'Полусумматор',
    objective: 'Соберите побитовый полусумматор: подайте SUM на OUT 1 и CARRY на OUT 2 на всех тестах.',
    hint: 'Разветвите A и B на оба вентиля: A XOR B на OUT 1 (SUM) и A AND B на OUT 2 (CARRY).',
  },
  'lvl-20': {
    title: 'Разделитель байта',
    objective: 'Разделите 8-битное A: младший полубайт на OUT 1 (LOW), старший на OUT 2 (HIGH).',
    hint: 'Для OUT 1 используйте A AND B (маска 0F); инвертируйте B через NOT (маска F0) и подайте A AND (~B) на OUT 2.',
  },
  'lvl-21': {
    title: 'Побитовое равенство',
    objective: 'Выдайте 1 там, где A и B совпадают, и 0 — где различаются. Остерегайтесь лишних вентилей.',
    hint: 'Синтезируйте XNOR из склада: подайте A и B в XOR, затем инвертируйте результат через NOT.',
  },
  'lvl-22': {
    title: 'Обратная импликация',
    objective: 'Выдайте 1 везде, кроме позиций где A=0 и B=1, на всех тестах.',
    hint: 'Используйте один вентиль IMP с обратным порядком входов: B на верхний пин A, а A на нижний пин B (~B | A).',
  },
  'lvl-23': {
    title: 'Выборочная очистка',
    objective: 'Обнулите все биты A в позициях, где у B стоит 1, на всех тестах.',
    hint: 'Инвертируйте маску B через NOT, затем объедините A и (~B) через AND: A & (~B).',
  },
  'lvl-24': {
    title: 'Побитовый мультиплексор',
    objective: 'Используйте C как селектор: берите биты из A при C=1 и из B при C=0.',
    hint: 'Классический мультиплексор 2:1: вычислите (A AND C) и (B AND (~C)), затем объедините ветви через OR.',
  },
  'lvl-25': {
    title: 'Сбойный декодер',
    objective: 'Босс Гл.5: выдайте различия битов на OUT 1 и общие единицы на OUT 2. Учтите сбой порта!',
    hint: 'Подайте A XOR B на OUT 1. Так как OUT 2 инвертирован, подайте на него A NAND B — сбой превратит его в A AND B.',
  },
  'lvl-26': {
    title: 'Умножение x2',
    objective: 'Умножьте A на 2 на всех тестах. Переключитесь на DEC, чтобы увидеть результат.',
    hint: 'Проведите A через SHL (A << 1) — сдвиг всех битов влево на 1 разряд удваивает число.',
  },
  'lvl-27': {
    title: 'Деление нацело /2',
    objective: 'Выполните целочисленное деление A / 2 (отбросив остаток) на всех тестах.',
    hint: 'Проведите A через SHR (A >> 1) — сдвиг вправо на 1 бит отбрасывает младший бит-остаток.',
  },
  'lvl-28': {
    title: 'Сделать чётным',
    objective: 'Округлите каждое нечётное число A вниз до ближайшего чётного на всех тестах.',
    hint: 'Соедините A -> SHR -> SHL: сдвиг вправо стирает младший бит, а сдвиг обратно влево заполняет его нулём.',
  },
  'lvl-29': {
    title: 'Код Грея',
    objective: 'Преобразуйте двоичное число A в код Грея на всех тестах.',
    hint: 'Примените формулу кода Грея: A XOR (A >> 1) с помощью SHR и XOR.',
  },
  'lvl-30': {
    title: 'Циклический сдвиг влево',
    objective: 'Босс Гл.6: циклически поверните A влево на 1 бит так, чтобы старший бит перешёл в бит 0.',
    hint: 'Разделите A на две ветви: SHL(A) и цепочку из трёх SHR (A >> 3) для переноса старшего бита в бит 0, затем объедините через OR.',
  },
  'lvl-31': {
    title: 'Собери ADD: 2-битный сумматор',
    objective: 'Соберите 2-битный сумматор (A + B) из логических вентилей.',
    hint: 'Объедините полусумму (A XOR B) со сдвинутым переносом ((A AND B) << 1) через второй XOR.',
  },
  'lvl-32': {
    title: 'Собери ADD: 3-битный каскад',
    objective: 'Соберите 3-битный сумматор (A + B) из логических вентилей на всех тестах.',
    hint: 'Повторите каскад полусумматора дважды: S1 = A ^ B, C1 = (A & B) << 1; затем S2 = S1 ^ C1, C2 = (S1 & C1) << 1; итог S2 ^ C2.',
  },
  'lvl-33': {
    title: 'АЛУ открыт: Вычитание',
    objective: 'Модули АЛУ открыты! Вычислите A - B на всех тестах.',
    hint: 'Подключите A к верхнему пину (A) и B к нижнему пину (B) модуля SUB (порядок входов важен).',
  },
  'lvl-34': {
    title: 'Умножение и масштаб',
    objective: 'Вычислите 2 * (A * B) на всех тестах.',
    hint: 'Перемножьте A и B через MUL, затем подайте произведение на SHL для удвоения.',
  },
  'lvl-35': {
    title: 'Формула трёх регистров',
    objective: 'Босс Гл.7: вычислите (A + B) / C на трёх 8-битных регистрах. Проверьте в DEC!',
    hint: 'Сложите A и B через ADD, затем подайте сумму на верхний пин (A) модуля DIV, а C — на нижний пин (B).',
  },
  'lvl-36': {
    title: 'Детектор знакового бита',
    objective: 'Выделите только знаковый бит (MSB) числа A. Переключитесь на DEC, чтобы увидеть знак!',
    hint: 'Наложите маску B (1000) на A через AND: для отрицательных чисел останется 1000 (-8), для неотрицательных — 0000 (0).',
  },
  'lvl-37': {
    title: 'Смена знака (Доп. код)',
    objective: 'Измените знак числа A (превратите A в -A).',
    hint: 'Правило дополнительного кода: инвертируйте все биты (~A) через NOT и прибавьте B (1) через ADD.',
  },
  'lvl-38': {
    title: 'Знаковое переполнение',
    objective: 'Вызовите знаковое переполнение маской B (макс. 1 бит), чтобы +7 перешло в -8, а -1 в 0.',
    hint: 'Задайте B = 0001 (+1) в таблице переменных и сложите A и B через ADD: в 4-битном доп. коде 7 + 1 даёт -8.',
  },
  'lvl-39': {
    title: 'Вычитание через сложение',
    objective: 'Вычислите знаковое A - B, используя только вентили со склада (C = 1).',
    hint: 'Получите -B как (~B) + C через NOT и ADD1, затем сложите результат с A через ADD2: A + (~B + 1).',
  },
  'lvl-40': {
    title: 'Знаковая сумма и зеркало',
    objective: 'Босс Гл.8: подайте A + B на OUT 1 (SUM) и -(A + B) на OUT 2 (NEG), используя C = 1.',
    hint: 'Вычислите S = A + B через ADD1 и подайте на OUT 1; разветвите S в NOT (~S), затем сложите с C (1) через ADD2 для OUT 2.',
  },
  'lvl-41': {
    title: 'Срез по Де Моргану',
    objective: 'Вычислите (~A) | (~B) с задержкой не более 1 такта.',
    hint: 'Примените закон Де Моргана: (~A) | (~B) эквивалентно A NAND B и выполняется за 1 такт.',
  },
  'lvl-42': {
    title: 'NOR по Де Моргану',
    objective: 'Вычислите (~A) & (~B) с задержкой не более 1 такта.',
    hint: 'Примените закон Де Моргана: (~A) & (~B) эквивалентно A NOR B вместо медленной 2-тактовой цепочки NOT + AND.',
  },
  'lvl-43': {
    title: 'Параллельное дерево сумм',
    objective: 'Вычислите 2*A + B + C с задержкой не более 2 тактов.',
    hint: 'Выполните SHL(A) и ADD(B, C) параллельно (по 1 такту), затем сложите их финальным ADD (итого 2 такта).',
  },
  'lvl-44': {
    title: 'Сжатый конвейер',
    objective: 'Вычислите ~((A -> B) & C) с задержкой не более 2 тактов.',
    hint: 'Подайте A -> B на IMP (1 такт), затем замените финальные AND + NOT одним вентилем NAND с входом C (итого 2 такта).',
  },
  'lvl-45': {
    title: 'Двойной критический путь',
    objective: 'Босс: OUT 1 = (A ^ B) & (~C), OUT 2 = (A + B) >> 1 не более чем за 2 такта.',
    hint: '1-й такт (параллельно): XOR(A,B), NOT(C) и ADD(A,B). 2-й такт: AND(XOR, NOT) -> OUT 1 и SHR(ADD) -> OUT 2.',
  },
  'lvl-46': {
    title: 'Зонд чёрного ящика',
    objective: 'Проверьте заблокированный вентиль ???, чтобы узнать его операцию, и соберите схему под цель на всех тестах.',
    hint: 'Подайте A и B в ??? — он работает как NAND. Инвертируйте его выход через NOT, чтобы получить A AND B.',
  },
  'lvl-47': {
    title: 'Обратная инженерия',
    objective: 'Определите скрытый оператор внутри ??? и объедините его с вентилями со склада для прохождения всех тестов.',
    hint: 'Внутри ??? скрыт вентиль OR. Соберите A XOR B по формуле (A OR B) AND (A NAND B).',
  },
  'lvl-48': {
    title: 'Детектор изменений',
    objective: 'Сравните старое состояние A и новое B: биты, ставшие 1, подайте на OUT 1 (RISE), а ставшие 0 — на OUT 2 (FALL) за 2 такта.',
    hint: 'Соберите (~A) AND B для OUT 1 (RISE) и A AND (~B) для OUT 2 (FALL). Обе ветви укладываются в 2 такта.',
  },
  'lvl-49': {
    title: 'Мажоритарный элемент',
    objective: 'Отказоустойчивая логика ЦП: выдайте 1 в каждом бите, где минимум два из входов A, B и C равны 1.',
    hint: 'Проверьте все три пары через AND (A&B, B&C, A&C), затем объедините три результата двумя вентилями OR.',
  },
  'lvl-50': {
    title: 'ФИНАЛ: 16-битный АЛУ-роутер',
    objective: '16-битный финал (попробуйте HEX!): выдайте младший байт A + B на OUT 1 и старший байт A ^ B на OUT 2. Учтите сбой и лимит 2 такта!',
    hint: 'OUT 1 = (A ADD B) AND C. Для сбойного OUT 2 инвертируйте маску C (NOT C = 0xFF00) и объедините с (A XOR B) через NAND — сбой порта восстановит старший байт за 2 такта.',
  },
};

export function getLevelText(level: LevelDefinition, lang: Language): LevelTranslation {
  if (lang === 'ru') {
    const tr = LEVEL_TRANSLATIONS_RU[level.id];
    if (tr) return tr;
  }
  return { title: level.title, objective: level.objective, hint: level.hint };
}

export function getChapterHeading(
  chapter: ChapterGroup['chapter'],
  lang: Language
): string {
  return CHAPTER_HEADINGS[lang][chapter];
}

export function formatTestCaseLabel(index: number, lang: Language): string {
  return `${UI_STRINGS[lang].testCasePrefix} ${index + 1}`;
}

export function formatConstraintDescription(
  constraint: VariableConstraint | undefined,
  lang: Language
): string {
  if (!constraint) return UI_STRINGS[lang].unconstrained;
  if (lang === 'en') return constraint.description;
  if (constraint.maxOnes !== undefined) {
    const noun = constraint.maxOnes === 1 ? 'ЕДИНИЦА' : 'ЕДИНИЦЫ';
    return `МАКС. ${constraint.maxOnes} ${noun} (popcount <= ${constraint.maxOnes})`;
  }
  if (constraint.maxBits !== undefined) {
    return `МАКС. ${constraint.maxBits} БИТ`;
  }
  return constraint.description;
}

export function formatValidationError(
  validation: VariableValidationResult,
  raw: string,
  radix: Radix,
  bits: number,
  constraint: VariableConstraint | undefined,
  lang: Language,
  signed = false
): string | null {
  if (validation.valid || !validation.error) return null;
  if (lang === 'en') return validation.error;

  const isSignedDec = signed && radix === 'DEC';
  const trimmed = raw.trim();
  const maxStr = formatValue(bitMask(bits), radix, bits);
  if (!trimmed) {
    return isSignedDec
      ? `Введите знаковое значение DEC (от ${signedMin(bits)} до ${signedMax(bits)}).`
      : `Введите значение в ${radix} (от 0 до ${maxStr}).`;
  }
  if (validation.error.startsWith('Invalid')) {
    const allowed: Record<Radix, string> = {
      BIN: '0–1',
      OCT: '0–7',
      DEC: isSignedDec ? '+/- и 0–9' : '0–9',
      HEX: '0–9, A–F',
    };
    return `Неверный формат ${radix}. Допустимые символы: ${allowed[radix]}.`;
  }
  if (validation.error.startsWith('Out of')) {
    return isSignedDec
      ? `Выход за пределы ${bits}-битного знакового диапазона (от ${signedMin(bits)} до ${signedMax(bits)} в DEC).`
      : `Выход за пределы ${bits} бит (макс. ${maxStr} в ${radix}).`;
  }
  if (constraint?.maxOnes !== undefined && validation.onesCount !== null) {
    return `Нарушено ограничение: ${validation.onesCount} ед. превышает лимит (${constraint.maxOnes}).`;
  }
  if (constraint?.maxBits !== undefined) {
    return `Нарушено ограничение: превышен лимит ${constraint.maxBits} бит.`;
  }
  return validation.error;
}
