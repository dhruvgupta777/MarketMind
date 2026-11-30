import {
  Camera,
  Eraser,
  Expand,
  Minus,
  Minimize2,
  MousePointer,
  Scan,
  Slash,
  TrendingUp,
  Undo2,
} from 'lucide-react';
import {
  dispose,
  init,
  type CandleType,
  type Chart,
  type KLineData,
} from 'klinecharts';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/store/WorkspaceContext';
import type { ChartEventMarker, OhlcBar, SupportResistanceLevel } from '@/types/market';

interface KLineTechnicalChartProps {
  symbol: string;
  timeframe: '1D' | '1M' | '3M';
  bars: OhlcBar[];
  supportResistance: SupportResistanceLevel[];
  markers: ChartEventMarker[];
  onTimeframeChange?: (tf: '1D' | '1M' | '3M') => void;
  height?: number;
}

type IndicatorKey = 'MA' | 'EMA' | 'BOLL' | 'VOL' | 'RSI' | 'MACD';
type DrawingToolKey =
  | 'cursor'
  | 'segment'
  | 'straightLine'
  | 'horizontalStraightLine'
  | 'priceLine'
  | 'fibonacciLine';

const DRAWING_TOOLS: Array<{ id: DrawingToolKey; label: string; icon: typeof MousePointer }> = [
  { id: 'cursor', label: 'Pointer', icon: MousePointer },
  { id: 'segment', label: 'Trendline', icon: Slash },
  { id: 'straightLine', label: 'Ray Line', icon: TrendingUp },
  { id: 'horizontalStraightLine', label: 'H-Level', icon: Minus },
  { id: 'priceLine', label: 'Price Line', icon: Minus },
  { id: 'fibonacciLine', label: 'Fib Retrace', icon: TrendingUp },
];

export function KLineTechnicalChart({
  symbol,
  timeframe,
  bars,
  supportResistance,
  markers,
  onTimeframeChange,
  height = 500,
}: KLineTechnicalChartProps) {
  const containerId = useId().replace(/:/g, '_');
  const containerRef = useRef<HTMLDivElement>(null);
  const chartFrameRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<Chart | null>(null);
  const barsRef = useRef<OhlcBar[]>(bars);
  const hasAutoFittedRef = useRef(false);
  const { theme, chartDrawings, saveSymbolDrawings } = useWorkspace();

  const [candleType, setCandleType] = useState<CandleType>('candle_solid');
  const [activeIndicators, setActiveIndicators] = useState<IndicatorKey[]>(['MA', 'VOL']);
  const [showSR, setShowSR] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);
  const [activeTool, setActiveTool] = useState<DrawingToolKey>('cursor');
  const [userOverlayIds, setUserOverlayIds] = useState<string[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  barsRef.current = bars;

  const fitAllBars = useCallback((barCount = barsRef.current.length) => {
    const chart = chartRef.current;
    const element = containerRef.current;
    if (
      !chart ||
      !element ||
      barCount === 0 ||
      element.clientWidth === 0 ||
      chart.getDataList().length !== barCount
    ) {
      return;
    }

    chart.resize();
    const availableWidth = Math.max(120, element.clientWidth - 76);
    const { min, max } = chart.getLayoutOptions().barSpaceLimit;
    let barSpace = Math.max(min, Math.min(max, availableWidth / (barCount + 2)));
    chart.setBarSpace(barSpace);
    chart.scrollToRealTime();

    let visibleRange = chart.getVisibleRange();
    for (
      let attempt = 0;
      attempt < 12 && (visibleRange.from > 0 || visibleRange.to < barCount) && barSpace > min;
      attempt += 1
    ) {
      barSpace = Math.max(min, barSpace * 0.9);
      chart.setBarSpace(barSpace);
      chart.scrollToRealTime();
      visibleRange = chart.getVisibleRange();
    }
    hasAutoFittedRef.current = true;
  }, []);

  // Initialize KLineChart instance once per container
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = init(el);
    if (!chart) return;
    chartRef.current = chart;

    const resizeObserver = new ResizeObserver(() => {
      chart.resize();
      if (!hasAutoFittedRef.current && barsRef.current.length > 0) {
        fitAllBars(barsRef.current.length);
      }
    });
    if (chartFrameRef.current) resizeObserver.observe(chartFrameRef.current);
    resizeObserver.observe(el);

    const handleFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === chartFrameRef.current);
      chart.resize();
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      resizeObserver.disconnect();
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      dispose(el);
      chartRef.current = null;
    };
  }, [fitAllBars]);

  // Apply light/dark chart styling & candle type
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    const isDark = theme === 'dark';
    chart.setStyles({
      grid: {
        horizontal: { color: isDark ? '#1e2633' : '#e2e8f0' },
        vertical: { color: isDark ? '#1e2633' : '#e2e8f0' },
      },
      candle: {
        type: candleType,
        bar: {
          upColor: isDark ? '#10b981' : '#059669',
          downColor: isDark ? '#ef4444' : '#dc2626',
          upBorderColor: isDark ? '#10b981' : '#059669',
          downBorderColor: isDark ? '#ef4444' : '#dc2626',
          upWickColor: isDark ? '#10b981' : '#059669',
          downWickColor: isDark ? '#ef4444' : '#dc2626',
        },
        priceMark: {
          last: {
            upColor: isDark ? '#10b981' : '#059669',
            downColor: isDark ? '#ef4444' : '#dc2626',
          },
        },
        tooltip: {
          title: {
            color: isDark ? '#cbd5e1' : '#334155',
          },
          legend: {
            color: isDark ? '#cbd5e1' : '#334155',
          },
        },
      },
      xAxis: {
        axisLine: { color: isDark ? '#334155' : '#cbd5e1' },
        tickText: { color: isDark ? '#94a3b8' : '#64748b' },
      },
      yAxis: {
        axisLine: { color: isDark ? '#334155' : '#cbd5e1' },
        tickText: { color: isDark ? '#94a3b8' : '#64748b' },
      },
      crosshair: {
        horizontal: { line: { color: isDark ? '#64748b' : '#94a3b8' } },
        vertical: { line: { color: isDark ? '#64748b' : '#94a3b8' } },
      },
    });
  }, [theme, candleType]);

  // Load bars via KLineCharts v10 setDataLoader + setSymbol + setPeriod
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    hasAutoFittedRef.current = false;

    const mappedBars: KLineData[] = bars.map((b) => ({
      timestamp: b.timestamp,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      volume: b.volume,
    }));

    chart.setDataLoader({
      getBars: ({ type, callback }) => {
        if (type === 'init') {
          callback(mappedBars, false);
          if (mappedBars.length > 0) {
            window.requestAnimationFrame(() => {
              window.requestAnimationFrame(() => fitAllBars(mappedBars.length));
            });
          }
        } else {
          callback([], false);
        }
      },
    });

    chart.setSymbol({
      ticker: symbol,
      pricePrecision: 2,
      volumePrecision: 0,
    });
    chart.setPeriod({
      span: timeframe === '1D' ? 5 : 1,
      type: timeframe === '1D' ? 'minute' : 'day',
    });
  }, [symbol, timeframe, bars, fitAllBars]);

  useEffect(() => {
    if (barsRef.current.length === 0) return;
    const frame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(fitAllBars);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [fitAllBars, isFullscreen]);

  const toggleFullscreen = async () => {
    const frame = chartFrameRef.current;
    if (!frame) return;
    try {
      if (document.fullscreenElement === frame) {
        await document.exitFullscreen();
      } else {
        await frame.requestFullscreen();
      }
    } catch (error) {
      console.error('Unable to toggle chart fullscreen mode', error);
    }
  };

  // Sync indicators
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    chart.removeIndicator();
    for (const ind of activeIndicators) {
      if (ind === 'MA' || ind === 'EMA' || ind === 'BOLL') {
        chart.createIndicator({ name: ind, paneId: 'candle_pane' }, true);
      } else {
        chart.createIndicator(ind);
      }
    }
  }, [activeIndicators]);

  // Sync Support/Resistance, Event Markers, and saved user drawings
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    chart.removeOverlay({ groupId: 'system_sr' });
    chart.removeOverlay({ groupId: 'system_markers' });

    if (showSR && supportResistance.length > 0 && bars.length > 0) {
      const anchorTs = bars[bars.length - 1]!.timestamp;
      for (const level of supportResistance) {
        chart.createOverlay({
          name: 'priceLine',
          groupId: 'system_sr',
          lock: true,
          points: [{ timestamp: anchorTs, value: level.price }],
          styles: {
            line: {
              color: level.type === 'Support' ? '#059669' : '#dc2626',
              style: 'dashed',
            },
            text: {
              backgroundColor: level.type === 'Support' ? '#059669' : '#dc2626',
              color: '#ffffff',
            },
          },
        });
      }
    }

    if (showMarkers && markers.length > 0 && bars.length > 0) {
      for (const m of markers.slice(0, 8)) {
        const targetBar =
          bars.find((b) => b.timestamp === m.timestamp) ?? bars[bars.length - 1]!;
        const markerColor =
          m.type === 'BLOCK_DEAL' ? '#2563eb' : m.type === 'BULK_DEAL' ? '#d97706' : '#6366f1';
        const shortLabel =
          m.type === 'BLOCK_DEAL' ? 'BLK' : m.type === 'BULK_DEAL' ? 'BULK' : 'NEWS';

        chart.createOverlay({
          name: 'simpleAnnotation',
          groupId: 'system_markers',
          lock: true,
          points: [{ timestamp: targetBar.timestamp, value: m.price ?? targetBar.high }],
          extendData: shortLabel,
          styles: {
            line: { color: markerColor },
            text: {
              backgroundColor: markerColor,
              color: '#ffffff',
            },
          },
        });
      }
    }
  }, [showSR, showMarkers, supportResistance, markers, bars]);

  // Restore saved user drawings on symbol change
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.removeOverlay({ groupId: 'user_drawings' });
    const saved = chartDrawings[symbol.toUpperCase()] ?? [];
    const createdIds: string[] = [];
    for (const d of saved) {
      const id = chart.createOverlay({
        name: d.toolName,
        groupId: 'user_drawings',
        points: d.points,
      });
      if (typeof id === 'string') {
        createdIds.push(id);
      }
    }
    setUserOverlayIds(createdIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol]);

  const toggleIndicator = (key: IndicatorKey) => {
    setActiveIndicators((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  };

  const persistCurrentUserDrawings = () => {
    const chart = chartRef.current;
    if (!chart) return;
    const overlays = chart.getOverlays({ groupId: 'user_drawings' });
    saveSymbolDrawings(
      symbol,
      overlays.map((o) => ({
        id: o.id,
        toolName: o.name,
        points: o.points.map((p) => ({ timestamp: p.timestamp, value: p.value })),
      })),
    );
  };

  const handleSelectDrawingTool = (tool: DrawingToolKey) => {
    setActiveTool(tool);
    const chart = chartRef.current;
    if (!chart || tool === 'cursor') return;

    const id = chart.createOverlay({
      name: tool,
      groupId: 'user_drawings',
      onDrawEnd: () => {
        setActiveTool('cursor');
        persistCurrentUserDrawings();
      },
    });
    if (typeof id === 'string') {
      setUserOverlayIds((prev) => [...prev, id]);
    }
  };

  const handleUndoDrawing = () => {
    const chart = chartRef.current;
    if (!chart || userOverlayIds.length === 0) return;
    const lastId = userOverlayIds[userOverlayIds.length - 1]!;
    chart.removeOverlay({ id: lastId });
    setUserOverlayIds((prev) => prev.slice(0, -1));
    persistCurrentUserDrawings();
  };

  const handleClearDrawings = () => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.removeOverlay({ groupId: 'user_drawings' });
    setUserOverlayIds([]);
    saveSymbolDrawings(symbol, []);
  };

  const handleExportScreenshot = () => {
    const chart = chartRef.current;
    if (!chart) return;
    const dataUrl = chart.getConvertPictureUrl(
      true,
      'png',
      theme === 'dark' ? '#0d1117' : '#ffffff',
    );
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `MarketMind-${symbol}-${timeframe}.png`;
    link.click();
  };

  return (
    <div
      ref={chartFrameRef}
      className={`rounded-lg border border-border bg-card overflow-hidden ${
        isFullscreen ? 'flex h-screen flex-col rounded-none' : ''
      }`}
    >
      {/* Top Chart Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2 bg-muted/30">
        <div className="flex flex-wrap items-center gap-1.5">
          {onTimeframeChange && (
            <div className="flex items-center rounded-md border border-border bg-background p-0.5">
              {(['1D', '1M', '3M'] as const).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => onTimeframeChange(tf)}
                  className={`rounded px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                    timeframe === tf
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center rounded-md border border-border bg-background p-0.5">
            {(
              [
                { id: 'candle_solid', label: 'Candles' },
                { id: 'ohlc', label: 'OHLC' },
                { id: 'area', label: 'Area' },
              ] as const
            ).map((style) => (
              <button
                key={style.id}
                type="button"
                onClick={() => setCandleType(style.id)}
                className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
                  candleType === style.id
                    ? 'bg-secondary text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {style.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {(['MA', 'EMA', 'BOLL', 'VOL', 'RSI', 'MACD'] as const).map((ind) => {
              const active = activeIndicators.includes(ind);
              return (
                <button
                  key={ind}
                  type="button"
                  onClick={() => toggleIndicator(ind)}
                  className={`rounded border px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-primary/40 bg-primary/10 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {ind}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowSR((prev) => !prev)}
            className={`rounded border px-2 py-1 text-xs font-medium transition-colors ${
              showSR
                ? 'border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-border bg-background text-muted-foreground'
            }`}
          >
            S/R Levels
          </button>
          <button
            type="button"
            onClick={() => setShowMarkers((prev) => !prev)}
            className={`rounded border px-2 py-1 text-xs font-medium transition-colors ${
              showMarkers
                ? 'border-blue-600/30 bg-blue-500/10 text-blue-700 dark:text-blue-300'
                : 'border-border bg-background text-muted-foreground'
            }`}
          >
            Event Markers ({markers.length})
          </button>
          <button
            type="button"
            onClick={() => fitAllBars()}
            className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            title="Fit all candles in view"
          >
            <Scan className="h-3.5 w-3.5" />
            Fit all
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            title={isFullscreen ? 'Exit fullscreen' : 'View chart fullscreen'}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Expand className="h-3.5 w-3.5" />
            )}
            {isFullscreen ? 'Exit' : 'Expand'}
          </button>
          <Button variant="secondary" size="sm" onClick={handleExportScreenshot}>
            <Camera className="h-3.5 w-3.5" />
            PNG
          </Button>
        </div>
      </div>

      {/* Drawing Tools Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-1.5 bg-background/60">
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-1 text-[11px] font-medium text-muted-foreground">Drawing:</span>
          {DRAWING_TOOLS.map((tool) => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => handleSelectDrawingTool(tool.id)}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{tool.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {activeTool !== 'cursor' && (
            <Badge variant="info">Click on chart canvas to place {activeTool}</Badge>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleUndoDrawing}
            disabled={userOverlayIds.length === 0}
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClearDrawings}
            disabled={userOverlayIds.length === 0}
          >
            <Eraser className="h-3.5 w-3.5" />
            Clear
          </Button>
        </div>
      </div>

      {/* Canvas */}
      <div
        className="relative w-full"
        style={{
          height: isFullscreen ? 'calc(100vh - 106px)' : height,
          minHeight: isFullscreen ? 360 : undefined,
          flex: isFullscreen ? '1 1 auto' : undefined,
        }}
      >
        <div
          id={containerId}
          ref={containerRef}
          className="h-full w-full"
        />
        {bars.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-card p-6 text-center text-xs text-muted-foreground">
            No OHLC bars returned for {symbol} ({timeframe}). Try switching to 1M Daily Bhavcopy or
            checking ScrapingDog connectivity.
          </div>
        )}
      </div>
    </div>
  );
}
