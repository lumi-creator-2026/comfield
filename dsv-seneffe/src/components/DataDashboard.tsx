import { useEffect, useState } from 'react';
import { DASHBOARD_TABS, sampleSource, type DashboardPanel, type DashboardSource, type DashboardTab, type Kpi } from '../data/dashboard';
import { BarChart, DataTable, LineChart, Meter } from './charts';

function formatKpi(k: Kpi) {
  if (k.format === 'pct') return `${(k.value * 100).toFixed(k.value < 0.995 && k.value > 0.99 ? 1 : 0)}%`;
  return k.value.toLocaleString('en-GB') + (k.unit ? ` ${k.unit}` : '');
}

export function DataDashboard({ source = sampleSource }: { source?: DashboardSource }) {
  const [tab, setTab] = useState<DashboardTab>('warehouse');
  const [panel, setPanel] = useState<DashboardPanel | null>(null);
  const [table, setTable] = useState(false);

  useEffect(() => {
    let alive = true;
    void source.get(tab).then((p) => alive && setPanel(p));
    return () => {
      alive = false;
    };
  }, [source, tab]);

  return (
    <div className="dash glass" data-reveal>
      <div className="dash__top">
        <div role="tablist" aria-label="Dashboard" className="tabs">
          {DASHBOARD_TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              id={`tab-${t.key}`}
              aria-selected={tab === t.key}
              aria-controls="dash-panel"
              tabIndex={tab === t.key ? 0 : -1}
              onClick={() => setTab(t.key)}
              onKeyDown={(e) => {
                const i = DASHBOARD_TABS.findIndex((x) => x.key === tab);
                const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
                if (!d) return;
                const next = DASHBOARD_TABS[(i + d + DASHBOARD_TABS.length) % DASHBOARD_TABS.length];
                setTab(next.key);
                document.getElementById(`tab-${next.key}`)?.focus();
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
        {panel?.sample && (
          <span className="badge" title="Illustrative values — not DSV Seneffe figures">
            Sample data · for illustration only
          </span>
        )}
      </div>
      {panel && (
        <div id="dash-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="dash__grid" key={panel.tab}>
          <div className="dash__kpis">
            <h3 className="label">{panel.title}</h3>
            {panel.kpis.map((k) => (
              <div className="kpi" key={k.label}>
                <span className="kpi__value">{formatKpi(k)}</span>
                <span className="kpi__label">{k.label}</span>
              </div>
            ))}
            <Meter value={panel.meter.value} label={panel.meter.label} />
          </div>
          <div className="dash__chart">
            <div className="dash__chart-head">
              <h4>{panel.line.label}</h4>
              <button className="link" onClick={() => setTable((t) => !t)} aria-pressed={table}>
                {table ? 'Chart view' : 'Table view'}
              </button>
            </div>
            {table ? <DataTable caption={panel.line.label} unit={panel.line.unit} points={panel.line.points} /> : <LineChart {...panel.line} />}
          </div>
          <div className="dash__chart">
            <div className="dash__chart-head">
              <h4>{panel.bars.label}</h4>
            </div>
            {table ? <DataTable caption={panel.bars.label} unit={panel.bars.unit} points={panel.bars.points} /> : <BarChart {...panel.bars} />}
          </div>
        </div>
      )}
    </div>
  );
}
