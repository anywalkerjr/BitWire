import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, Eye, Lock, Maximize2, Minus, Plus, X } from 'lucide-react';
import {
  CircuitNode,
  CircuitWire,
  computeOrthogonalPath,
  EvaluationResult,
  getInputCountForNode,
  getInputPinPosition,
  getNodeDimensions,
  getOutputPinPosition,
  getPolylineLabelPoint,
  PIN_PROTRUSION,
  Point,
  TestSuiteEvaluation,
} from '../core/graphEngine';
import { OPERATORS } from '../core/operators';
import { formatDisplayValue, Radix } from '../core/radix';
import {
  DEFAULT_VIEWPORT,
  MAX_ZOOM,
  MIN_ZOOM,
  screenToWorld,
  ViewportState,
  WHEEL_ZOOM_STEP,
  ZOOM_STEP,
  zoomViewportAtPoint,
} from '../core/viewport';
import { LevelDefinition, VariableKey } from '../data/levels';
import { formatTestCaseLabel, getLevelText, Language, UI_STRINGS } from '../i18n';

interface PendingWire {
  originKind: 'output' | 'input';
  nodeId: string;
  inputIndex?: number;
  startPoint: Point;
  pointerPoint: Point;
  dragging: boolean;
}

interface CircuitCanvasProps {
  level: LevelDefinition;
  hasNextLevel: boolean;
  radix: Radix;
  lang: Language;
  nodes: CircuitNode[];
  wires: CircuitWire[];
  evaluation: EvaluationResult;
  testSuite: TestSuiteEvaluation;
  activeTestIndex: number;
  activeTargetExpecteds: Record<string, bigint>;
  sourceValidByKey: Record<VariableKey, boolean>;
  selectedNodeId: string | null;
  statusMessage: string | null;
  hintsRemaining: number;
  hintUnlocked: boolean;
  hintVisible: boolean;
  chapterRewardToast: string | null;
  viewport: ViewportState;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  onHintButtonClick: () => void;
  onChangeViewport: React.Dispatch<React.SetStateAction<ViewportState>>;
  onFitViewport: () => void;
  onSelectTestIndex: (index: number) => void;
  onSelectNode: (id: string | null) => void;
  onMoveNode: (id: string, x: number, y: number) => void;
  onDeleteGate: (id: string) => void;
  onConnectWire: (fromNodeId: string, toNodeId: string, toInputIndex: number) => void;
  onDisconnectWire: (wireId: string) => void;
  onNextLevel: () => void;
  onReplayFirstLevel: () => void;
}

const GRID_SNAP = 16;
const WORLD_MIN_X = -1200;
const WORLD_MAX_X = 3200;
const WORLD_MIN_Y = -800;
const WORLD_MAX_Y = 2400;

function snapToGrid(val: number): number {
  return Math.round(val / GRID_SNAP) * GRID_SNAP;
}

function pointsToSvgAttr(points: Point[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export const CircuitCanvas: React.FC<CircuitCanvasProps> = ({
  level,
  hasNextLevel,
  radix,
  lang,
  nodes,
  wires,
  evaluation,
  testSuite,
  activeTestIndex,
  activeTargetExpecteds,
  sourceValidByKey,
  selectedNodeId,
  statusMessage,
  hintsRemaining,
  hintUnlocked,
  hintVisible,
  chapterRewardToast,
  viewport,
  canvasRef,
  onHintButtonClick,
  onChangeViewport,
  onFitViewport,
  onSelectTestIndex,
  onSelectNode,
  onMoveNode,
  onDeleteGate,
  onConnectWire,
  onDisconnectWire,
  onNextLevel,
  onReplayFirstLevel,
}) => {
  const [draggingNode, setDraggingNode] = useState<{
    id: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const [panState, setPanState] = useState<{
    startClientX: number;
    startClientY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  const [spacePressed, setSpacePressed] = useState(false);
  const [pendingWire, setPendingWire] = useState<PendingWire | null>(null);
  const [hoveredWireId, setHoveredWireId] = useState<string | null>(null);
  const [victoryDismissed, setVictoryDismissed] = useState(false);
  const pointerDownPosRef = useRef<Point | null>(null);
  const viewportRef = useRef<ViewportState>(viewport);
  viewportRef.current = viewport;

  // Automatically re-show victory banner whenever a level transitions to solved or changes
  useEffect(() => {
    setVictoryDismissed(false);
  }, [level.id, testSuite.isSolved]);

  const nodeById = new Map<string, CircuitNode>(nodes.map((n) => [n.id, n]));
  const varConfigByKey = new Map(level.variables.map((v) => [v.key, v]));

  const getWorldPoint = (clientX: number, clientY: number): Point => {
    const el = canvasRef.current;
    if (!el) return { x: clientX, y: clientY };
    const rect = el.getBoundingClientRect();
    const worldPt = screenToWorld({ x: clientX, y: clientY }, rect, viewportRef.current);
    return {
      x: Math.round(worldPt.x),
      y: Math.round(worldPt.y),
    };
  };

  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      return Boolean(
        el &&
          (el.tagName === 'INPUT' ||
            el.tagName === 'SELECT' ||
            el.tagName === 'TEXTAREA' ||
            el.isContentEditable)
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPendingWire(null);
      }
      if (e.code === 'Space' && !isTypingTarget(e.target)) {
        e.preventDefault();
        setSpacePressed(true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };

    const onBlur = () => {
      setSpacePressed(false);
      setPanState(null);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Native non-passive wheel listener for cursor-anchored canvas zoom (0.5x – 1.0x)
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.deltaY === 0) return;
      const rect = el.getBoundingClientRect();
      const localAnchor: Point = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
      const delta = e.deltaY < 0 ? WHEEL_ZOOM_STEP : -WHEEL_ZOOM_STEP;
      onChangeViewport((prev) => zoomViewportAtPoint(prev, prev.zoom + delta, localAnchor));
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, [canvasRef, onChangeViewport]);

  // Global pointer tracking for panning, node dragging, and live orthogonal wire previews
  useEffect(() => {
    if (!draggingNode && !pendingWire && !panState) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (panState) {
        const dx = e.clientX - panState.startClientX;
        const dy = e.clientY - panState.startClientY;
        onChangeViewport((prev) => ({
          ...prev,
          panX: Math.round(panState.startPanX + dx),
          panY: Math.round(panState.startPanY + dy),
        }));
        return;
      }

      const pt = getWorldPoint(e.clientX, e.clientY);

      if (draggingNode) {
        const rawX = pt.x - draggingNode.offsetX;
        const rawY = pt.y - draggingNode.offsetY;
        const clampedX = Math.max(WORLD_MIN_X, Math.min(WORLD_MAX_X, snapToGrid(rawX)));
        const clampedY = Math.max(WORLD_MIN_Y, Math.min(WORLD_MAX_Y, snapToGrid(rawY)));
        onMoveNode(draggingNode.id, clampedX, clampedY);
      }

      if (pendingWire) {
        const downPt = pointerDownPosRef.current;
        const movedFar =
          downPt !== null &&
          Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 8;
        setPendingWire((prev) =>
          prev
            ? {
                ...prev,
                pointerPoint: pt,
                dragging: prev.dragging || movedFar,
              }
            : null
        );
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (panState) {
        setPanState(null);
      }

      if (draggingNode) {
        setDraggingNode(null);
      }

      if (pendingWire && pendingWire.dragging) {
        const elAt = document.elementFromPoint(e.clientX, e.clientY);
        const pinEl = elAt?.closest('[data-pin-kind]') as HTMLElement | null;
        if (pinEl) {
          const targetKind = pinEl.dataset.pinKind as 'input' | 'output' | undefined;
          const targetNodeId = pinEl.dataset.nodeId;
          const targetInputIdx = pinEl.dataset.inputIndex
            ? Number(pinEl.dataset.inputIndex)
            : 0;

          if (targetNodeId && targetKind && targetKind !== pendingWire.originKind) {
            if (pendingWire.originKind === 'output' && targetKind === 'input') {
              onConnectWire(pendingWire.nodeId, targetNodeId, targetInputIdx);
            } else if (pendingWire.originKind === 'input' && targetKind === 'output') {
              onConnectWire(targetNodeId, pendingWire.nodeId, pendingWire.inputIndex ?? 0);
            }
          }
        }
        setPendingWire(null);
        pointerDownPosRef.current = null;
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [draggingNode, pendingWire, panState, onMoveNode, onConnectWire, onChangeViewport]);

  const handleOutputPinPointerDown = (e: React.PointerEvent, node: CircuitNode) => {
    if (e.button === 1 || (e.button === 0 && spacePressed)) return;
    if (e.button !== 0) return;
    e.stopPropagation();
    const startPoint = getOutputPinPosition(node);
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };

    if (pendingWire && pendingWire.originKind === 'input') {
      onConnectWire(node.id, pendingWire.nodeId, pendingWire.inputIndex ?? 0);
      setPendingWire(null);
      pointerDownPosRef.current = null;
      return;
    }

    if (pendingWire && pendingWire.originKind === 'output' && pendingWire.nodeId === node.id) {
      setPendingWire(null);
      pointerDownPosRef.current = null;
      return;
    }

    setPendingWire({
      originKind: 'output',
      nodeId: node.id,
      startPoint,
      pointerPoint: startPoint,
      dragging: false,
    });
  };

  const handleInputPinPointerDown = (
    e: React.PointerEvent,
    node: CircuitNode,
    inputIndex: number
  ) => {
    if (e.button === 1 || (e.button === 0 && spacePressed)) return;
    if (e.button !== 0) return;
    e.stopPropagation();
    const startPoint = getInputPinPosition(node, inputIndex);
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };

    if (pendingWire && pendingWire.originKind === 'output') {
      onConnectWire(pendingWire.nodeId, node.id, inputIndex);
      setPendingWire(null);
      pointerDownPosRef.current = null;
      return;
    }

    if (
      pendingWire &&
      pendingWire.originKind === 'input' &&
      pendingWire.nodeId === node.id &&
      pendingWire.inputIndex === inputIndex
    ) {
      setPendingWire(null);
      pointerDownPosRef.current = null;
      return;
    }

    setPendingWire({
      originKind: 'input',
      nodeId: node.id,
      inputIndex,
      startPoint,
      pointerPoint: startPoint,
      dragging: false,
    });
  };

  const handleOutputPinClick = (e: React.MouseEvent, node: CircuitNode) => {
    e.stopPropagation();
    if (e.detail !== 0) return;
    const startPoint = getOutputPinPosition(node);
    if (pendingWire && pendingWire.originKind === 'input') {
      onConnectWire(node.id, pendingWire.nodeId, pendingWire.inputIndex ?? 0);
      setPendingWire(null);
      return;
    }
    setPendingWire({
      originKind: 'output',
      nodeId: node.id,
      startPoint,
      pointerPoint: startPoint,
      dragging: false,
    });
  };

  const handleInputPinClick = (
    e: React.MouseEvent,
    node: CircuitNode,
    inputIndex: number
  ) => {
    e.stopPropagation();
    if (e.detail !== 0) return;
    const startPoint = getInputPinPosition(node, inputIndex);
    if (pendingWire && pendingWire.originKind === 'output') {
      onConnectWire(pendingWire.nodeId, node.id, inputIndex);
      setPendingWire(null);
      return;
    }
    setPendingWire({
      originKind: 'input',
      nodeId: node.id,
      inputIndex,
      startPoint,
      pointerPoint: startPoint,
      dragging: false,
    });
  };

  const handleNodePointerDown = (e: React.PointerEvent, node: CircuitNode) => {
    // Allow Middle-Click or Space+Left-Click to bubble up to canvas pan handler
    if (e.button === 1 || (e.button === 0 && spacePressed)) {
      return;
    }
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.stopPropagation();
    onSelectNode(node.id);
    const pt = getWorldPoint(e.clientX, e.clientY);
    setDraggingNode({
      id: node.id,
      offsetX: pt.x - node.x,
      offsetY: pt.y - node.y,
    });
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    const isMiddleButton = e.button === 1;
    const isPrimaryPan = e.button === 0;
    if (isMiddleButton) {
      e.preventDefault();
    }
    if (isMiddleButton || isPrimaryPan) {
      if (!isMiddleButton && !spacePressed) {
        onSelectNode(null);
        setPendingWire(null);
      }
      setPanState({
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: viewportRef.current.panX,
        startPanY: viewportRef.current.panY,
      });
    }
  };

  const handleStepZoom = (delta: number) => {
    const el = canvasRef.current;
    const anchor: Point = el
      ? { x: el.clientWidth / 2, y: el.clientHeight / 2 }
      : { x: 640, y: 320 };
    onChangeViewport((prev) => zoomViewportAtPoint(prev, prev.zoom + delta, anchor));
  };

  const previewPoints = pendingWire
    ? pendingWire.originKind === 'output'
      ? computeOrthogonalPath(pendingWire.startPoint, pendingWire.pointerPoint)
      : computeOrthogonalPath(pendingWire.pointerPoint, pendingWire.startPoint)
    : null;

  const t = UI_STRINGS[lang];
  const levelText = getLevelText(level, lang);
  const hasTestSuite = Boolean(level.testCases && level.testCases.length > 0);
  const is16BitBin = level.bits >= 16 && radix === 'BIN';
  const is8BitBin = level.bits >= 8 && radix === 'BIN';
  const mandatoryWarningText = !testSuite.allGatesPlaced
    ? t.mandatoryUnplaced(testSuite.remainingGateCount)
    : t.mandatoryUnconnected;

  const majorGrid = 64 * viewport.zoom;
  const minorGrid = 16 * viewport.zoom;
  const gridPos = `${viewport.panX}px ${viewport.panY}px`;
  const gridStyle: React.CSSProperties = {
    backgroundSize: `${majorGrid}px ${majorGrid}px, ${majorGrid}px ${majorGrid}px, ${minorGrid}px ${minorGrid}px, ${minorGrid}px ${minorGrid}px`,
    backgroundPosition: `${gridPos}, ${gridPos}, ${gridPos}, ${gridPos}`,
  };

  const zoomPercent = Math.round(viewport.zoom * 100);
  const canZoomOut = viewport.zoom > MIN_ZOOM + 0.001;
  const canZoomIn = viewport.zoom < MAX_ZOOM - 0.001;

  return (
    <main
      ref={canvasRef}
      data-testid="circuit-canvas"
      style={gridStyle}
      onPointerDown={handleCanvasPointerDown}
      onAuxClick={(e) => {
        if (e.button === 1) e.preventDefault();
      }}
      className={`pcb-grid-bg relative flex-1 overflow-hidden select-none ${
        panState ? 'cursor-grabbing' : spacePressed ? 'cursor-grab' : ''
      }`}
    >
      {/* Top Canvas HUD Stack: Level Objective + Optional Test Suite Bar */}
      <div className="pointer-events-none absolute top-3 left-4 right-4 z-20 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 border border-[#2B323B] bg-[#0B0E11]/95 px-3 py-1.5 text-xs text-[#C9D1D9]">
            <span className="font-bold text-[#00FF66] whitespace-nowrap">
              {t.chapterShort}{level.chapter} • {t.levelShort} {pad2(level.number)}
            </span>
            <span className="text-[#4B5868]" aria-hidden="true">
              /
            </span>
            <span>{levelText.objective}</span>
            {level.bits !== 4 && (
              <span
                data-testid={level.bits >= 8 ? 'badge-8bit' : `badge-${level.bits}bit`}
                className="border border-[#38BDF8] bg-[#38BDF8]/15 px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-wide text-[#38BDF8] whitespace-nowrap"
              >
                [{level.bits}{t.bitLabelSuffix}]
              </span>
            )}
            {level.signed && (
              <span
                data-testid="badge-signed-mode"
                className="border border-[#FFB000] bg-[#FFB000]/15 px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-wide text-[#FFB000] whitespace-nowrap"
              >
                {t.badgeSignedMode}
              </span>
            )}
            {level.maxDepth !== undefined && (
              <span
                data-testid="badge-max-delay"
                className={`border px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-wide whitespace-nowrap ${
                  testSuite.timingViolated
                    ? 'border-[#FF5555] bg-[#FF5555]/15 text-[#FF7B7B]'
                    : testSuite.currentDelay !== null
                      ? 'border-[#00FF66] bg-[#00FF66]/15 text-[#00FF66]'
                      : 'border-[#FFB000]/80 bg-[#FFB000]/12 text-[#FFB000]'
                }`}
              >
                {t.badgeMaxDelay(level.maxDepth, testSuite.currentDelay)}
              </span>
            )}
            {level.mustUseAllGates && (
              <span
                data-testid="rule-use-all-gates"
                className="border border-[#FFB000] bg-[#FFB000]/15 px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-wide text-[#FFB000] whitespace-nowrap"
              >
                {t.badgeUseAllGates}
              </span>
            )}
            {(level.outputFault === 'INVERT' ||
              level.outputs?.some((o) => o.outputFault === 'INVERT')) && (
              <span
                data-testid="hint-output-fault"
                className="border border-[#FF5555] bg-[#FF5555]/15 px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-wide text-[#FF5555] whitespace-nowrap"
              >
                {t.badgeFaultyOutHint}
              </span>
            )}
            <button
              type="button"
              data-testid="hint-button"
              disabled={!hintUnlocked && hintsRemaining === 0}
              aria-pressed={hintUnlocked ? hintVisible : undefined}
              title={
                hintUnlocked
                  ? t.hintToggleTitle
                  : hintsRemaining === 0
                    ? t.hintEmptyTooltip
                    : t.hintUnlockTitle
              }
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onHintButtonClick();
              }}
              className={`border px-2 py-0.5 font-mono text-[11px] font-bold tracking-wide transition-colors whitespace-nowrap ${
                hintUnlocked
                  ? hintVisible
                    ? 'border-[#FFB000] bg-[#FFB000]/20 text-[#FFB000] hover:bg-[#FFB000]/30 cursor-pointer'
                    : 'border-[#FFB000]/60 bg-[#0B0E11] text-[#FFB000]/80 hover:border-[#FFB000] hover:text-[#FFB000] cursor-pointer'
                  : hintsRemaining > 0
                    ? 'border-[#FFB000]/75 bg-[#FFB000]/10 text-[#FFB000] hover:border-[#FFB000] hover:bg-[#FFB000]/20 cursor-pointer'
                    : 'border-[#2B323B] bg-[#11161C] text-[#5C6878] cursor-not-allowed opacity-70'
              }`}
            >
              {hintUnlocked
                ? hintVisible
                  ? t.hintBtnUnlockedOn
                  : t.hintBtnUnlockedOff
                : t.hintBtnLocked(hintsRemaining)}
            </button>
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            {/* Chapter completion hint reward toast */}
            {chapterRewardToast && (
              <div
                role="status"
                data-testid="chapter-reward-toast"
                onPointerDown={(e) => e.stopPropagation()}
                className="border-2 border-[#00FF66] bg-[#09180F]/95 px-3 py-1.5 font-mono text-xs font-bold tracking-wide text-[#00FF66] shadow-[3px_3px_0px_#000000] whitespace-nowrap"
              >
                {chapterRewardToast}
              </div>
            )}

            {/* Transient error/status toast */}
            {statusMessage && (
              <div
                role="status"
                className="border border-[#FFB000] bg-[#0B0E11]/95 px-3 py-1.5 font-mono text-xs font-semibold text-[#FFB000]"
              >
                {statusMessage}
              </div>
            )}

            {/* Re-open toggle when user dismissed the Victory Banner */}
            {testSuite.isSolved && victoryDismissed && (
              <button
                type="button"
                data-testid="reopen-victory-banner"
                onClick={(e) => {
                  e.stopPropagation();
                  setVictoryDismissed(false);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-[#00FF66] bg-[#0B0E11]/95 px-3 font-mono text-xs font-bold text-[#00FF66] hover:bg-[#00FF66]/15 cursor-pointer whitespace-nowrap"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>{t.reopenBanner}</span>
              </button>
            )}
          </div>
        </div>

        {/* Unlocked Terminal Hint Strip (Directly below the objective bar) */}
        {hintUnlocked && hintVisible && (
          <div
            role="note"
            data-testid="hint-strip"
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto flex w-fit max-w-full flex-wrap items-baseline gap-2 border border-[#FFB000]/75 bg-[#181208]/95 px-3 py-1.5 font-mono text-xs text-[#F5D08A] shadow-[3px_3px_0px_#000000]"
          >
            <span className="font-bold tracking-wide text-[#FFB000] whitespace-nowrap">
              {t.hintStripPrefix} //
            </span>
            <span className="text-[#FDE6B3]">{levelText.hint}</span>
          </div>
        )}

        {/* Multi-Test Suite Bar (Clickable tabs switching live canvas preview) */}
        {hasTestSuite && (
          <div
            data-testid="test-suite-bar"
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto inline-flex w-fit flex-wrap items-center gap-1.5 border border-[#2B323B] bg-[#0B0E11]/95 px-2.5 py-1.5 font-mono text-xs"
            role="tablist"
            aria-label={t.testsSummaryPrefix}
          >
            <span
              data-testid="test-suite-summary"
              className={`mr-1 font-bold tracking-wider whitespace-nowrap ${
                testSuite.allTestsPassed ? 'text-[#00FF66]' : 'text-[#8B98A8]'
              }`}
            >
              {t.testsSummaryPrefix} {testSuite.passedCount}/{testSuite.totalCount}:
            </span>
            {testSuite.testResults.map((tc, idx) => {
              const isActive = idx === activeTestIndex;
              return (
                <button
                  key={tc.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`test-tab-${idx}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectTestIndex(idx);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 text-[11px] font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? tc.passed
                        ? 'border-[#00FF66] bg-[#00FF66]/20 text-[#00FF66]'
                        : 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#E6EDF3]'
                      : tc.passed
                        ? 'border-[#00FF66]/40 bg-[#0D1C14]/80 text-[#00FF66]/90 hover:border-[#00FF66]'
                        : 'border-[#2B323B] bg-[#11161C] text-[#8B98A8] hover:border-[#4B5868] hover:text-[#E6EDF3]'
                  }`}
                >
                  <span>{formatTestCaseLabel(idx, lang)}</span>
                  <span
                    className={
                      tc.passed ? 'text-[#00FF66]' : 'text-[#FF5555]'
                    }
                  >
                    {tc.passed ? t.testPassBadge : t.testFailBadge}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Timing Violation Warning Banner (Top-Center, Non-Blocking) */}
        {testSuite.allTestsPassed &&
          testSuite.timingViolated &&
          level.maxDepth !== undefined &&
          testSuite.currentDelay !== null && (
            <div
              role="status"
              data-testid="timing-violation-banner"
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto self-center flex max-w-[92vw] items-center gap-2.5 border-2 border-[#FF5555] bg-[#0B0E11]/95 px-4 py-2 font-mono text-xs font-bold tracking-wide text-[#FF7B7B] shadow-[4px_4px_0px_#000000]"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#FF5555]" />
              <span className="whitespace-nowrap">
                {t.timingViolationBanner(testSuite.currentDelay, level.maxDepth)}
              </span>
            </div>
          )}

        {/* Mandatory Gates Incomplete Warning Banner (Top-Center, Non-Blocking) */}
        {testSuite.allTestsPassed &&
          !testSuite.timingViolated &&
          testSuite.missingMandatoryGates && (
          <div
            role="status"
            data-testid="mandatory-gates-banner"
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto self-center flex max-w-[92vw] items-center gap-2.5 border-2 border-[#FFB000] bg-[#0B0E11]/95 px-4 py-2 font-mono text-xs font-bold tracking-wide text-[#FFB000] shadow-[4px_4px_0px_#000000]"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">{mandatoryWarningText}</span>
          </div>
        )}

        {/* Compact Top-Center Victory Banner with Dismiss Button (Never overlaps VAR B/C or Test Suite Bar!) */}
        {testSuite.isSolved && !victoryDismissed && (
          <div
            role="status"
            data-testid="level-complete-banner"
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto self-center flex max-w-[92vw] flex-wrap sm:flex-nowrap items-center justify-center gap-3 border-2 border-[#00FF66] bg-[#0B0E11]/95 px-4 py-2 shadow-[4px_4px_0px_#000000]"
          >
            <span className="font-mono text-xs font-bold tracking-wide text-[#00FF66] whitespace-nowrap">
              {hasTestSuite
                ? t.victoryAllTests(testSuite.totalCount)
                : t.victoryTargetMatched}{' '}
              -&gt; {hasNextLevel ? t.victoryNextSuffix : t.victoryAllClearedSuffix}
            </span>
            {hasNextLevel ? (
              <button
                type="button"
                onClick={onNextLevel}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[2px] bg-[#00FF66] px-3 font-mono text-xs font-bold tracking-wider text-[#0B0E11] hover:bg-[#33FF85] transition-colors cursor-pointer whitespace-nowrap"
                style={lang === 'en' ? { fontFamily: 'var(--font-pixel)', fontSize: '11px' } : undefined}
              >
                <span>{t.nextLevelBtn}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onReplayFirstLevel}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[2px] bg-[#00FF66] px-3 font-mono text-xs font-bold tracking-wider text-[#0B0E11] hover:bg-[#33FF85] transition-colors cursor-pointer whitespace-nowrap"
                style={lang === 'en' ? { fontFamily: 'var(--font-pixel)', fontSize: '11px' } : undefined}
              >
                <span>{t.replayBtn}</span>
              </button>
            )}
            <button
              type="button"
              aria-label={t.dismissBannerAria}
              title={t.dismissBannerTitle}
              onClick={() => setVictoryDismissed(true)}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-[#2B323B] text-[#8B98A8] hover:border-[#00FF66] hover:text-[#00FF66] transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Unified Transformed World Layer: SVG Orthogonal Wires + Interactive Nodes */}
      <div
        data-testid="canvas-world"
        data-zoom={viewport.zoom.toFixed(2)}
        data-pan-x={viewport.panX}
        data-pan-y={viewport.panY}
        style={{
          transform: `translate3d(${viewport.panX}px, ${viewport.panY}px, 0) scale(${viewport.zoom})`,
          transformOrigin: '0 0',
        }}
        className="pointer-events-none absolute inset-0 origin-top-left"
      >
        {/* SVG Layer: Strict 90-Degree Orthogonal Manhattan Wires */}
        <svg
          data-testid="wires-svg"
          className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible"
        >
        {wires.map((wire) => {
          const fromNode = nodeById.get(wire.fromNodeId);
          const toNode = nodeById.get(wire.toNodeId);
          if (!fromNode || !toNode) return null;

          // Detect parallel fan-out wires from the exact same output to both pins of the same gate
          const samePairWires = wires.filter(
            (w) => w.fromNodeId === wire.fromNodeId && w.toNodeId === wire.toNodeId
          );
          const laneOffset =
            samePairWires.length > 1 ? (wire.toInputIndex === 0 ? -14 : 14) : 0;

          const start = getOutputPinPosition(fromNode);
          const end = getInputPinPosition(toNode, wire.toInputIndex);
          const points = computeOrthogonalPath(start, end, laneOffset);
          const labelPt = getPolylineLabelPoint(points, laneOffset);
          const val = evaluation.wireValues[wire.id] ?? null;
          const isActive = val !== null;
          const isHovered = hoveredWireId === wire.id;

          const strokeColor = isHovered
            ? '#FFB000'
            : isActive
              ? '#00FF66'
              : '#2B323B';

          const formattedVal = formatDisplayValue(val, radix, level.bits, Boolean(level.signed));
          const toPinLabel =
            toNode.kind === 'gate' && toNode.operator
              ? toNode.mystery
                ? OPERATORS[toNode.operator].inputCount === 1
                  ? 'IN'
                  : String(wire.toInputIndex + 1)
                : OPERATORS[toNode.operator].inputPinLabels[wire.toInputIndex] ??
                  String(wire.toInputIndex + 1)
              : 'IN';

          const displayText = isHovered ? `${formattedVal} ×` : formattedVal;
          const badgeWidth = Math.max(
            52,
            Math.round(displayText.length * (is16BitBin ? 6.6 : 8) + 16)
          );
          const halfBadgeW = Math.round(badgeWidth / 2);

          const isTightParallelSecondary =
            samePairWires.length > 1 &&
            wire.id !== samePairWires[0].id &&
            !isHovered &&
            (points.length !== 4 || Math.abs(points[3].x - points[2].x) < badgeWidth + 4);

          return (
            <g key={wire.id} data-testid={`wire-${wire.id}`}>
              <polyline
                points={pointsToSvgAttr(points)}
                fill="none"
                stroke="transparent"
                strokeWidth={16}
                strokeLinejoin="miter"
                className="pointer-events-auto cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`Disconnect wire from ${fromNode.label} to ${toNode.label} input ${toPinLabel} (value ${formattedVal})`}
                onPointerEnter={() => setHoveredWireId(wire.id)}
                onPointerLeave={() => setHoveredWireId(null)}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onDisconnectWire(wire.id);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onDisconnectWire(wire.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ' || e.key === 'Delete' || e.key === 'Backspace') {
                    e.preventDefault();
                    onDisconnectWire(wire.id);
                  }
                }}
              />

              <polyline
                points={pointsToSvgAttr(points)}
                fill="none"
                stroke={strokeColor}
                strokeWidth={isHovered ? 3 : 2.5}
                strokeLinejoin="miter"
                strokeLinecap="square"
                strokeDasharray={!isActive && !isHovered ? '6 4' : undefined}
                className="pointer-events-none transition-colors"
              />

              <rect
                x={start.x - 3}
                y={start.y - 3}
                width={6}
                height={6}
                fill={strokeColor}
                className="pointer-events-none"
              />
              <rect
                x={end.x - 3}
                y={end.y - 3}
                width={6}
                height={6}
                fill={strokeColor}
                className="pointer-events-none"
              />

              {!isTightParallelSecondary && (
                <g
                  transform={`translate(${labelPt.x}, ${labelPt.y})`}
                  className="pointer-events-none"
                >
                  <rect
                    x={-halfBadgeW}
                    y={-11}
                    width={badgeWidth}
                    height={22}
                    rx={1}
                    fill="#0B0E11"
                    stroke={strokeColor}
                    strokeWidth={1.5}
                  />
                  <text
                    x={0}
                    y={4}
                    textAnchor="middle"
                    fill={isHovered ? '#FFB000' : isActive ? '#00FF66' : '#6E7A8A'}
                    fontSize={is16BitBin ? '10' : '11'}
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {displayText}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {previewPoints && (
          <polyline
            points={pointsToSvgAttr(previewPoints)}
            fill="none"
            stroke="#00FF66"
            strokeWidth={2}
            strokeDasharray="5 4"
            strokeLinejoin="miter"
            strokeLinecap="square"
            className="pointer-events-none"
          />
        )}
      </svg>

      {/* Interactive Nodes Layer */}
      {nodes.map((node) => {
        const dims = getNodeDimensions(node);
        const value = evaluation.nodeValues[node.id] ?? null;
        const formattedVal = formatDisplayValue(value, radix, level.bits, Boolean(level.signed));
        const isSelected = selectedNodeId === node.id;
        const inputCount = getInputCountForNode(node);

        const isSource = node.kind === 'source';
        const isGate = node.kind === 'gate';
        const isTarget = node.kind === 'target';
        const isMystery = Boolean(node.mystery);
        const isLocked = Boolean(node.locked);
        const gateDef = isGate && node.operator ? OPERATORS[node.operator] : null;

        const sourceCfg = isSource && node.sourceKey ? varConfigByKey.get(node.sourceKey) : null;
        const isEditableSource = Boolean(sourceCfg?.editable);
        const isSourceInvalid =
          isSource && node.sourceKey ? !sourceValidByKey[node.sourceKey] : false;

        const targetKey = node.targetKey ?? 'OUT';
        const isTargetFaulty = isTarget && Boolean(node.outputFault);
        const isPortMatched = isTarget && evaluation.targetMatches[targetKey] === true;
        const isTargetTimingViolated = isTarget && isPortMatched && testSuite.timingViolated;
        const isTargetPendingGates =
          isTarget && isPortMatched && !isTargetTimingViolated && testSuite.missingMandatoryGates;
        const isTargetMatchedVisual =
          isTarget && isPortMatched && !isTargetPendingGates && !isTargetTimingViolated;

        const nodeDepth = evaluation.nodeDepths[node.id] ?? null;
        const isGateOverBudget =
          isGate &&
          level.maxDepth !== undefined &&
          nodeDepth !== null &&
          nodeDepth > level.maxDepth;

        const borderClass = isTargetMatchedVisual
          ? 'border-[#00FF66] bg-[#0D1C14]'
          : isTargetTimingViolated
            ? 'border-[#FF5555] bg-[#1E1012]'
            : isTargetPendingGates || isSourceInvalid
              ? 'border-[#FFB000] bg-[#1C160C]'
              : isGateOverBudget
                ? 'border-[#FF5555] bg-[#1D1113]'
                : isTargetFaulty
                  ? 'border-[#FF5555] bg-[#1D1113]'
                  : isMystery
                    ? isSelected
                      ? 'border-[#FFB000] bg-[#1E132B]'
                      : 'border-[#C084FC] bg-[#181122] hover:border-[#D8B4FE]'
                    : isSelected
                      ? 'border-[#00FF66] bg-[#141C24]'
                      : 'border-[#394452] bg-[#141A22] hover:border-[#5A687A]';

        const connectedInputs = new Set(
          wires.filter((w) => w.toNodeId === node.id).map((w) => w.toInputIndex)
        );
        const hasOutgoing = wires.some((w) => w.fromNodeId === node.id);

        return (
          <div
            key={node.id}
            data-testid={`node-${node.id}`}
            data-mystery={isMystery ? 'true' : undefined}
            data-locked={isLocked ? 'true' : undefined}
            onPointerDown={(e) => handleNodePointerDown(e, node)}
            style={{
              left: node.x,
              top: node.y,
              width: dims.width,
              height: dims.height,
            }}
            className={`pointer-events-auto absolute z-20 flex flex-col justify-between rounded-[2px] border-2 transition-colors ${
              spacePressed ? 'cursor-grab' : 'cursor-grab active:cursor-grabbing'
            } ${borderClass}`}
          >
            {/* LEFT INPUT PINS */}
            {inputCount > 0 &&
              Array.from({ length: inputCount }).map((_, idx) => {
                const pinPos = getInputPinPosition(node, idx);
                const relY = pinPos.y - node.y - 2;
                const pinLabel = isMystery
                  ? inputCount === 1
                    ? 'IN'
                    : String(idx + 1)
                  : gateDef
                    ? gateDef.inputPinLabels[idx]
                    : 'IN';
                const isConnected = connectedInputs.has(idx);
                const isPendingOrigin =
                  pendingWire?.originKind === 'input' &&
                  pendingWire.nodeId === node.id &&
                  pendingWire.inputIndex === idx;
                const isCompatibleTarget = pendingWire?.originKind === 'output';

                return (
                  <React.Fragment key={idx}>
                    <button
                      type="button"
                      data-pin-kind="input"
                      data-node-id={node.id}
                      data-input-index={idx}
                      aria-label={`Input pin ${pinLabel} of ${node.label}`}
                      onPointerDown={(e) => handleInputPinPointerDown(e, node, idx)}
                      onClick={(e) => handleInputPinClick(e, node, idx)}
                      style={{
                        left: -PIN_PROTRUSION - 2,
                        top: relY - 8,
                        width: PIN_PROTRUSION,
                        height: 16,
                      }}
                      className={`absolute flex items-center justify-center bg-[#000000] border transition-colors cursor-crosshair ${
                        isPendingOrigin
                          ? 'border-[#00FF66] ring-2 ring-[#00FF66]/50'
                          : isCompatibleTarget
                            ? 'border-[#FFB000] hover:border-[#00FF66]'
                            : isConnected
                              ? 'border-[#00FF66]'
                              : isMystery
                                ? 'border-[#C084FC] hover:border-[#FFB000]'
                                : 'border-[#6E7A8A] hover:border-[#E6EDF3]'
                      }`}
                    />
                    {isGate && (
                      <span
                        style={{ top: relY - 8 }}
                        className={`pointer-events-none absolute left-1.5 font-mono text-[11px] font-bold leading-4 ${
                          isMystery
                            ? 'text-[#C084FC]'
                            : gateDef?.nonCommutative
                              ? 'text-[#FFB000]'
                              : 'text-[#8B98A8]'
                        }`}
                      >
                        {pinLabel}
                      </span>
                    )}
                  </React.Fragment>
                );
              })}

            {/* RIGHT OUTPUT PIN */}
            {!isTarget && (() => {
              const outPinPos = getOutputPinPosition(node);
              const outRelY = outPinPos.y - node.y - 2;
              return (
                <button
                  type="button"
                  data-pin-kind="output"
                  data-node-id={node.id}
                  aria-label={`Output pin of ${node.label}`}
                  onPointerDown={(e) => handleOutputPinPointerDown(e, node)}
                  onClick={(e) => handleOutputPinClick(e, node)}
                  style={{
                    right: -PIN_PROTRUSION - 2,
                    top: outRelY - 8,
                    width: PIN_PROTRUSION,
                    height: 16,
                  }}
                  className={`absolute flex items-center justify-center bg-[#000000] border transition-colors cursor-crosshair ${
                    pendingWire?.originKind === 'output' && pendingWire.nodeId === node.id
                      ? 'border-[#00FF66] ring-2 ring-[#00FF66]/50'
                      : pendingWire?.originKind === 'input'
                        ? 'border-[#FFB000] hover:border-[#00FF66]'
                        : hasOutgoing && value !== null
                          ? 'border-[#00FF66]'
                          : 'border-[#6E7A8A] hover:border-[#E6EDF3]'
                  }`}
                />
              );
            })()}

            {/* NODE HEADER BAR */}
            <div
              className={`flex items-center justify-between gap-1 border-b px-2.5 py-1.5 ${
                isMystery
                  ? 'border-[#C084FC]/45 bg-[#120C1B]'
                  : 'border-[#2B323B] bg-[#0E1319]'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`${
                    isTarget && node.label.length > 5 ? 'text-[9px]' : 'text-[10px]'
                  } tracking-wider truncate ${
                    isTargetMatchedVisual
                      ? 'text-[#00FF66]'
                      : isTargetTimingViolated
                        ? 'text-[#FF7B7B]'
                        : isTargetPendingGates || isEditableSource
                          ? 'text-[#FFB000]'
                          : isMystery
                            ? 'text-[#D8B4FE]'
                            : 'text-[#E6EDF3]'
                  }`}
                  style={{ fontFamily: 'var(--font-pixel)' }}
                >
                  {isSource
                    ? `VAR ${node.sourceKey}`
                    : isTarget
                      ? node.label
                      : isMystery
                        ? '???'
                        : gateDef?.label}
                </span>
              </div>

              {isSource && (
                <span
                  className={`font-mono text-[10px] font-semibold shrink-0 ${
                    isEditableSource ? 'text-[#FFB000]' : 'text-[#6E7A8A]'
                  }`}
                >
                  {isEditableSource ? (isSourceInvalid ? t.nodeErr : t.nodeEdit) : t.nodeFix}
                </span>
              )}

              {isTarget && (
                <span
                  className={`font-mono text-[10px] font-bold shrink-0 ${
                    isTargetMatchedVisual
                      ? 'text-[#00FF66]'
                      : isTargetTimingViolated
                        ? 'text-[#FF7B7B]'
                        : isTargetPendingGates
                          ? 'text-[#FFB000]'
                          : isTargetFaulty
                            ? 'text-[#FF5555]'
                            : 'text-[#8B98A8]'
                  }`}
                >
                  {isTargetMatchedVisual
                    ? t.nodeMatch
                    : isTargetTimingViolated
                      ? t.nodeSlow
                      : isTargetPendingGates
                        ? t.nodeGates
                        : isTargetFaulty
                          ? t.nodeFault
                          : t.nodeGoal}
                </span>
              )}

              {isGate && (
                <div className="flex items-center gap-1 shrink-0">
                  {level.maxDepth !== undefined && (
                    <span
                      data-testid={`gate-depth-${node.id}`}
                      className={`border px-1 py-0.5 font-mono text-[9px] font-bold leading-none tabular-nums ${
                        isGateOverBudget
                          ? 'border-[#FF5555] bg-[#FF5555]/20 text-[#FF7B7B]'
                          : nodeDepth !== null
                            ? 'border-[#00FF66]/60 bg-[#00FF66]/12 text-[#00FF66]'
                            : 'border-[#2B323B] bg-[#0B0E11] text-[#6E7A8A]'
                      }`}
                    >
                      {nodeDepth === null ? `--${t.tickShort}` : `${nodeDepth}${t.tickShort}`}
                    </span>
                  )}
                  {isLocked ? (
                    <span
                      data-testid={`locked-indicator-${node.id}`}
                      title={t.mysteryLockedTitle}
                      aria-label={t.mysteryLockedTitle}
                      className="flex h-5 w-5 items-center justify-center border border-[#FFB000]/50 bg-[#FFB000]/10 text-[#FFB000]"
                    >
                      <Lock className="h-3 w-3" />
                    </span>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Delete ${node.label} gate`}
                      title={t.removeGateTitle}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteGate(node.id);
                      }}
                      className="flex h-5 w-5 items-center justify-center border border-transparent text-[#8B98A8] hover:border-[#FFB000] hover:text-[#FFB000] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Hardware Fault Warning Strip on Faulty OUT Port */}
            {isTargetFaulty && (
              <div
                data-testid={targetKey === 'OUT' ? 'output-fault-badge' : `output-fault-badge-${targetKey}`}
                className="border-b border-[#FF5555]/50 bg-[#FF5555]/15 px-2 py-1 text-center font-mono text-[10px] font-bold tracking-wider text-[#FF7B7B]"
              >
                {t.badgeFaultyOutNode}
              </div>
            )}

            {/* NODE BODY */}
            <div className="flex flex-1 flex-col items-center justify-center px-2.5 py-1.5">
              {isSource && (
                <>
                  <div
                    data-testid={`value-${node.id}`}
                    className={`font-mono ${
                      is16BitBin
                        ? 'text-[11px] tracking-normal whitespace-nowrap'
                        : is8BitBin
                          ? 'text-sm tracking-wider'
                          : 'text-lg tracking-widest'
                    } font-bold tabular-nums ${
                      isSourceInvalid
                        ? 'text-[#FFB000]'
                        : value !== null
                          ? 'text-[#00FF66]'
                          : 'text-[#6E7A8A]'
                    }`}
                  >
                    {isSourceInvalid ? 'ERR!' : formattedVal}
                  </div>
                  <div className="font-mono text-[10px] text-[#6E7A8A]">{radix}</div>
                </>
              )}

              {isGate && gateDef && (
                <>
                  <div
                    data-testid={`gate-subtitle-${node.id}`}
                    className={`font-mono text-[10px] font-semibold tracking-wide ${
                      isMystery
                        ? 'text-[#FFB000]'
                        : gateDef.nonCommutative
                          ? 'text-[#FFB000]'
                          : 'text-[#8B98A8]'
                    }`}
                  >
                    {isMystery ? t.mysteryHiddenOp : gateDef.symbol}
                  </div>
                  <div
                    data-testid={`value-${node.id}`}
                    className={`mt-0.5 font-mono ${
                      is16BitBin
                        ? 'text-[11px] tracking-normal whitespace-nowrap'
                        : is8BitBin
                          ? 'text-sm tracking-wider'
                          : 'text-base tracking-widest'
                    } font-bold tabular-nums ${
                      value !== null ? 'text-[#00FF66]' : 'text-[#526071]'
                    }`}
                  >
                    {formattedVal}
                  </div>
                </>
              )}

              {isTarget && (() => {
                const expectedVal = activeTargetExpecteds[targetKey] ?? level.targetValue;
                const rawVal = evaluation.targetRawValues[targetKey] ?? null;
                const targetValSize = is16BitBin
                  ? 'text-[10px] tracking-normal whitespace-nowrap'
                  : 'text-[11px] tracking-wider';
                return (
                  <div className="flex w-full flex-col gap-1 font-mono tabular-nums">
                    <div className="flex items-center justify-between gap-1 text-[11px]">
                      <span className="text-[#8B98A8] shrink-0">{t.rowTarget}</span>
                      <span
                        data-testid={
                          targetKey === 'OUT'
                            ? 'target-expected-value'
                            : `target-expected-${targetKey}`
                        }
                        className={`font-bold text-[#E6EDF3] ${targetValSize}`}
                      >
                        {formatDisplayValue(expectedVal, radix, level.bits, Boolean(level.signed))}
                      </span>
                    </div>
                    {isTargetFaulty && (
                      <div className="flex items-center justify-between gap-1 border-t border-[#2B323B] pt-1 text-[11px]">
                        <span className="text-[#FF7B7B] shrink-0">{t.rowRaw}</span>
                        <span
                          data-testid={
                            targetKey === 'OUT'
                              ? 'target-raw-value'
                              : `target-raw-${targetKey}`
                          }
                          className={`font-bold text-[#FFB000] ${targetValSize}`}
                        >
                          {formatDisplayValue(rawVal, radix, level.bits, Boolean(level.signed))}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-1 border-t border-[#2B323B] pt-1 text-[11px]">
                      <span className="text-[#8B98A8] shrink-0">
                        {isTargetFaulty ? t.rowInFaulty : t.rowIn}
                      </span>
                      <span
                        data-testid={
                          targetKey === 'OUT'
                            ? 'target-actual-value'
                            : `target-actual-${targetKey}`
                        }
                        className={`font-bold ${targetValSize} ${
                          isTargetMatchedVisual
                            ? 'text-[#00FF66]'
                            : value !== null
                              ? 'text-[#FFB000]'
                              : 'text-[#526071]'
                        }`}
                      >
                        {formattedVal}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        );
      })}
      </div>

      {/* Floating Bottom-Right Zoom & Pan Controls */}
      <div
        data-testid="zoom-toolbar"
        role="group"
        aria-label={t.zoomToolbarAria}
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-auto absolute right-4 bottom-4 z-30 flex items-center border-2 border-[#2B323B] bg-[#0B0E11]/95 font-mono text-xs shadow-[4px_4px_0px_#000000]"
      >
        <button
          type="button"
          data-testid="zoom-out-btn"
          disabled={!canZoomOut}
          title={t.zoomOutTitle}
          aria-label={t.zoomOutTitle}
          onClick={() => handleStepZoom(-ZOOM_STEP)}
          className={`flex h-8 w-8 items-center justify-center border-r border-[#2B323B] transition-colors ${
            canZoomOut
              ? 'cursor-pointer text-[#C9D1D9] hover:bg-[#16231C] hover:text-[#00FF66]'
              : 'cursor-not-allowed text-[#4B5868] opacity-50'
          }`}
        >
          <Minus className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          data-testid="zoom-level-readout"
          title={t.zoomResetTitle}
          aria-label={t.zoomResetTitle}
          onClick={() => onChangeViewport(DEFAULT_VIEWPORT)}
          className="flex h-8 min-w-[54px] cursor-pointer items-center justify-center border-r border-[#2B323B] px-2 font-mono text-xs font-bold tabular-nums text-[#00FF66] hover:bg-[#141A22] transition-colors"
        >
          {zoomPercent}%
        </button>

        <button
          type="button"
          data-testid="zoom-in-btn"
          disabled={!canZoomIn}
          title={t.zoomInTitle}
          aria-label={t.zoomInTitle}
          onClick={() => handleStepZoom(ZOOM_STEP)}
          className={`flex h-8 w-8 items-center justify-center border-r border-[#2B323B] transition-colors ${
            canZoomIn
              ? 'cursor-pointer text-[#C9D1D9] hover:bg-[#16231C] hover:text-[#00FF66]'
              : 'cursor-not-allowed text-[#4B5868] opacity-50'
          }`}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          data-testid="zoom-fit-btn"
          title={t.zoomFitTitle}
          aria-label={t.zoomFitTitle}
          onClick={onFitViewport}
          className="flex h-8 cursor-pointer items-center gap-1.5 px-2.5 font-mono text-[11px] font-bold tracking-wider text-[#C9D1D9] hover:bg-[#16231C] hover:text-[#00FF66] transition-colors whitespace-nowrap"
        >
          <Maximize2 className="h-3 w-3" />
          <span>{t.zoomFitLabel}</span>
        </button>
      </div>
    </main>
  );
};
