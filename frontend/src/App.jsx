import React, { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  LineChart, Line, PieChart, Pie, Cell, Legend, AreaChart, Area
} from "recharts";
import {
  Activity, Users, UserX, UserCheck, Percent, Wallet, TrendingUp,
  RefreshCw, Download, Search, Filter, ShieldAlert, MapPinned,
  BarChart3, Database, AlertTriangle, CheckCircle2, CircleDollarSign
} from "lucide-react";

const API = "http://127.0.0.1:8000/api";
const GOLD = "#e5b94f";
const COLORS = ["#e5b94f", "#38bdf8", "#34d399", "#fb7185", "#a78bfa", "#f97316"];
const money = (n) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(n) || 0);
const number = (n) => new Intl.NumberFormat("en-IN").format(Number(n) || 0);
const pct = (n) => `${(Number(n) || 0).toFixed(1)}%`;
const ageGroup = (age) => age <= 25 ? "18-25" : age <= 35 ? "26-35" : age <= 45 ? "36-45" : age <= 60 ? "46-60" : "60+";
const safeArray = (x) => Array.isArray(x) ? x : [];

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  return response.json();
}

async function getAllCustomers() {
  const first = await getJson(`${API}/customers/?limit=100&offset=0`);
  const rows = safeArray(first.customers);
  const total = Number(first.total) || rows.length;
  const pageSize = Number(first.limit) || 100;
  for (let offset = rows.length; offset < total; offset += pageSize) {
    const page = await getJson(`${API}/customers/?limit=${pageSize}&offset=${offset}`);
    rows.push(...safeArray(page.customers));
    if (!page.customers?.length) break;
  }
  return rows;
}

function Metric({ title, value, sub, icon: Icon, tone = "gold" }) {
  return <article className={`metric-card metric-${tone}`}>
    <div className="metric-top"><span>{title}</span><span className="metric-icon"><Icon size={19}/></span></div>
    <strong>{value}</strong>
    <small>{sub}</small>
  </article>;
}

function Panel({ title, subtitle, children, className = "" }) {
  return <section className={`panel dashboard-panel ${className}`}>
    <div className="panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div></div>
    {children}
  </section>;
}

function Empty({ text = "No data available" }) { return <div className="empty-state">{text}</div>; }

function normalizeStateName(value = "") {
  const name = String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
  const aliases = { nctofdelhi: "delhi", nationalcapitalterritoryofdelhi: "delhi", orissa: "odisha", uttaranchal: "uttarakhand", dadraandnagarhavelianddamananddiu: "dadraandnagarhavelianddamananddiu", jammuandkashmir: "jammuandkashmir" };
  return aliases[name] || name;
}

function geometryToPath(geometry) {
  if (!geometry) return "";
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.type === "MultiPolygon" ? geometry.coordinates : [];
  const project = ([lon, lat]) => [((lon - 67.5) / 31.5) * 700, ((38.8 - lat) / 33.2) * 690];
  return polygons.map(polygon => polygon.map(ring => ring.map((point, index) => {
    const [x, y] = project(point);
    return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ") + " Z").join(" ")).join(" ");
}

export default function App() {
  const [customers, setCustomers] = useState([]);
  const [summary, setSummary] = useState(null);
  const [insights, setInsights] = useState({});
  const [filtersMeta, setFiltersMeta] = useState({});
  const [quality, setQuality] = useState(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState("dark");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [stateFilter, setStateFilter] = useState("All");
  const [genderFilter, setGenderFilter] = useState("All");
  const [productFilter, setProductFilter] = useState("All");
  const [ageFilter, setAgeFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [indiaGeo, setIndiaGeo] = useState(null);
  const [geoError, setGeoError] = useState("");
  const [aiData, setAiData] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiRiskFilter, setAiRiskFilter] = useState("All");
  const [aiSearch, setAiSearch] = useState("");

  const loadDashboard = async () => {
    setLoading(true);
    setError("");
    try {
      const results = await Promise.allSettled([
        getAllCustomers(),
        getJson(`${API}/kpi/summary`),
        getJson(`${API}/insights/`),
        getJson(`${API}/customers/filters`),
        getJson(`${API}/data-quality/`)
      ]);
      if (results[0].status !== "fulfilled") throw results[0].reason;
      setCustomers(results[0].value);
      setSummary(results[1].status === "fulfilled" ? results[1].value : null);
      setInsights(results[2].status === "fulfilled" ? results[2].value : {});
      setFiltersMeta(results[3].status === "fulfilled" ? results[3].value : {});
      setQuality(results[4].status === "fulfilled" ? results[4].value : null);
      const failed = results.slice(1).filter(r => r.status === "rejected").length;
      if (failed) setError(`${failed} supplementary API section(s) could not load. Customer records are available.`);
      setLastUpdated(new Date());
    } catch (e) {
      setError(`Backend connection failed: ${e.message}. Check that FastAPI is running at http://127.0.0.1:8000.`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadDashboard(); }, []);

  // AI predictions update whenever dashboard filters change
  useEffect(() => {
    if (!customers.length) return;

    const controller = new AbortController();

    const loadPredictions = async () => {
      setAiLoading(true);
      setAiError("");

      try {
        const params = new URLSearchParams();

        if (stateFilter !== "All") params.set("state", stateFilter);
        if (genderFilter !== "All") params.set("gender", genderFilter);
        if (productFilter !== "All") params.set("product", productFilter);
        if (ageFilter !== "All") params.set("age_group", ageFilter);

        const response = await fetch(
          `${API}/churn/predictions?${params.toString()}`,
          { signal: controller.signal }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.detail || "Prediction API failed");
        }

        setAiData(result);
      } catch (err) {
        if (err.name !== "AbortError") {
          setAiData(null);
          setAiError(err.message || "Unable to load AI predictions");
        }
      } finally {
        if (!controller.signal.aborted) setAiLoading(false);
      }
    };

    loadPredictions();

    return () => controller.abort();
  }, [customers, stateFilter, genderFilter, productFilter, ageFilter]);

  useEffect(() => {
    fetch("/india-states.geojson")
      .then(response => { if (!response.ok) throw new Error("India boundary file not found"); return response.json(); })
      .then(data => setIndiaGeo(data))
      .catch(() => setGeoError("India boundary file is missing. Install india-states.geojson in frontend/public and refresh."));
  }, []);

  const filtered = useMemo(() => customers.filter(c =>
    (stateFilter === "All" || c.state === stateFilter) &&
    (genderFilter === "All" || c.gender === genderFilter) &&
    (productFilter === "All" || String(c.products) === productFilter) &&
    (ageFilter === "All" || ageGroup(Number(c.age)) === ageFilter) &&
    (!search || String(c.customer_id).includes(search.trim()) || String(c.state).toLowerCase().includes(search.toLowerCase()))
  ), [customers, stateFilter, genderFilter, productFilter, ageFilter, search]);

  const metrics = useMemo(() => {
    const total = filtered.length;
    const churnedRows = filtered.filter(c => Number(c.churn) === 1);
    const activeRows = filtered.filter(c => Number(c.churn) === 0);
    const lost = churnedRows.reduce((s, c) => s + (Number(c.balance) || 0), 0);
    const retained = activeRows.reduce((s, c) => s + (Number(c.balance) || 0), 0);
    const churned = churnedRows.length;
    return {
      total, churned, active: activeRows.length,
      rate: total ? churned / total * 100 : 0,
      lost, retained, profit: retained * 0.04,
      risk: total ? churned / total * 100 : 0
    };
  }, [filtered]);

  const ageData = useMemo(() => ["18-25","26-35","36-45","46-60","60+"].map(group => {
    const rows = filtered.filter(c => ageGroup(Number(c.age)) === group);
    return { age_group: group, customers: rows.length, churned: rows.filter(c => Number(c.churn) === 1).length };
  }), [filtered]);

  const productData = useMemo(() => [1,2,3,4].map(p => {
    const rows = filtered.filter(c => Number(c.products) === p);
    return { products: `${p} product${p > 1 ? "s" : ""}`, customers: rows.length, churned: rows.filter(c => Number(c.churn) === 1).length };
  }), [filtered]);

  const genderData = useMemo(() => ["Female","Male"].map(g => {
    const rows = filtered.filter(c => c.gender === g);
    return { gender: g, customers: rows.length, churned: rows.filter(c => Number(c.churn) === 1).length };
  }), [filtered]);

  const stateData = useMemo(() => {
    const mapCustomers = customers.filter(c =>
      (genderFilter === "All" || c.gender === genderFilter) &&
      (productFilter === "All" || String(c.products) === productFilter) &&
      (ageFilter === "All" || ageGroup(Number(c.age)) === ageFilter)
    );

    const names = [...new Set(
      mapCustomers.map(c => c.state).filter(Boolean)
    )];

    return names.map(state => {
      const rows = mapCustomers.filter(c => c.state === state);
      const churned = rows.filter(c => Number(c.churn) === 1).length;

      return {
        state,
        customers: rows.length,
        churned,
        churn_rate: rows.length
          ? +(churned / rows.length * 100).toFixed(2)
          : 0
      };
    }).sort((a, b) => b.churn_rate - a.churn_rate);
  }, [customers, genderFilter, productFilter, ageFilter]);

  const reasonData = useMemo(() => {
    const counts = {};
    filtered.filter(c => Number(c.churn) === 1).forEach(c => {
      const reason = c.exit_reason || "Not specified";
      counts[reason] = (counts[reason] || 0) + 1;
    });
    return Object.entries(counts).map(([reason, customers]) => ({ reason, customers })).sort((a,b) => b.customers-a.customers);
  }, [filtered]);

  const yearlyData = useMemo(() => {
    const years = [...new Set(filtered.map(c => Number(c.open_year)).filter(y => y >= 2000 && y <= 2026))].sort((a,b)=>a-b);
    return years.map(year => {
      const rows = filtered.filter(c => Number(c.open_year) === year);
      return { year, opened: rows.length, closed: rows.filter(c => Number(c.churn) === 1).length };
    });
  }, [filtered]);

  const trendData = useMemo(() => yearlyData.map(d => ({ open_year: d.year, customers: d.opened, churned: d.closed })), [yearlyData]);

  const drivers = safeArray(insights.top_churn_drivers);
  const resetFilters = () => { setStateFilter("All"); setGenderFilter("All"); setProductFilter("All"); setAgeFilter("All"); setSearch(""); };
  const exportCsv = () => {
    const headers = ["customer_id","state","gender","age","balance","products","churn","tenure","credit_score","open_year","exit_reason","close_year"];
    const csv = [headers.join(","), ...filtered.map(row => headers.map(h => `"${String(row[h] ?? "").replaceAll('"','""')}"`).join(","))].join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "netons-bank-churn-report.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  const hasFilters = stateFilter !== "All" || genderFilter !== "All" || productFilter !== "All" || ageFilter !== "All" || !!search;
  const riskLabel = metrics.risk < 15 ? "Low" : metrics.risk < 30 ? "Medium" : "High";
  const missingCount = quality?.missing_values ? Object.values(quality.missing_values).reduce((s,v)=>s+(Number(v)||0),0) : 0;
  const futureYearRows = customers.filter(c => Number(c.open_year) > 2026 || Number(c.close_year) > 2026).length;

  return <main className="app netons-app">
    <header className="header dashboard-header">
      <div className="brand-block">
        <div className="brand-mark">N</div>
        <div><div className="brand-name">NETONS BANK ANALYTICS</div><h1>Customer Churn Dashboard</h1><p>Indian Banking Customer Intelligence Platform</p></div>
      </div>
      <div className="header-actions">
        <span className={`connection-pill ${customers.length ? "online" : "offline"}`}><span className="status-dot"/> {customers.length ? "API Connected" : "Connecting..."}</span>
        <button
          className="action-btn theme-toggle"
          onClick={() => setTheme(current => current === "dark" ? "light" : "dark")}
          title="Switch dashboard theme"
        >
          {theme === "dark" ? "☀️ Light Mode" : "🌙 Dark Mode"}
        </button>
        <button className="action-btn" onClick={loadDashboard} disabled={loading}><RefreshCw size={16} className={loading ? "spin" : ""}/> Refresh</button>
        <button className="action-btn primary-btn" onClick={exportCsv} disabled={!filtered.length}><Download size={16}/> Export CSV</button>
      </div>
    </header>

    {error && <div className="notice warning"><AlertTriangle size={17}/>{error}</div>}
    <div className="toolbar">
      <div className="toolbar-title"><Filter size={17}/> Dashboard Filters</div>
      <select value={stateFilter} onChange={e=>setStateFilter(e.target.value)}><option value="All">All States</option>{safeArray(filtersMeta.states).map(x=><option key={x}>{x}</option>)}</select>
      <select value={genderFilter} onChange={e=>setGenderFilter(e.target.value)}><option value="All">All Genders</option>{safeArray(filtersMeta.genders).map(x=><option key={x}>{x}</option>)}</select>
      <select value={productFilter} onChange={e=>setProductFilter(e.target.value)}><option value="All">All Products</option>{safeArray(filtersMeta.products).map(x=><option key={x} value={String(x)}>{x} product{x>1?"s":""}</option>)}</select>
      <select value={ageFilter} onChange={e=>setAgeFilter(e.target.value)}><option value="All">All Age Groups</option>{safeArray(filtersMeta.age_groups).map(x=><option key={x}>{x}</option>)}</select>
      <button className="text-btn" onClick={resetFilters}>Reset</button>
    </div>

    <div className="dashboard-meta"><span>{hasFilters ? "Filtered customer view" : "Overall customer view"} Â· {number(filtered.length)} of {number(customers.length)} customers</span><span>{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : "Loading data..."}</span></div>

    {loading && !customers.length ? <div className="loading-screen"><div className="loader"/><p>Loading NETONS Bank Analytics...</p></div> : <>
      <section className="metrics-grid">
        <Metric title="Total Customers" value={number(metrics.total)} sub="Customers in current view" icon={Users}/>
        <Metric title="Churned Customers" value={number(metrics.churned)} sub="Customers who left" icon={UserX} tone="red"/>
        <Metric title="Active Customers" value={number(metrics.active)} sub="Currently retained" icon={UserCheck} tone="green"/>
        <Metric title="Churn Rate" value={pct(metrics.rate)} sub="Churned / total customers" icon={Percent} tone="blue"/>
        <Metric title="Total Balance Lost" value={money(metrics.lost)} sub="Balance held by churned customers" icon={Wallet} tone="red"/>
        <Metric title="Retained Balance" value={money(metrics.retained)} sub="Balance held by active customers" icon={CircleDollarSign} tone="green"/>
        <Metric title="Estimated Annual Profit" value={money(metrics.profit)} sub="4% estimate of retained balance" icon={TrendingUp}/>
      </section>

      <div className="charts-grid">
        <Panel title="Accounts Opened vs Closed" subtitle="Customer account activity by opening year">
          {yearlyData.length ? <ResponsiveContainer width="100%" height={270}><BarChart data={yearlyData}><CartesianGrid strokeDasharray="3 3" stroke="#26364b"/><XAxis dataKey="year" stroke="#91a0b5"/><YAxis stroke="#91a0b5"/><Tooltip/><Legend/><Bar dataKey="opened" name="Opened" fill={GOLD} radius={[5,5,0,0]}/><Bar dataKey="closed" name="Churned / closed" fill="#fb7185" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer> : <Empty/>}
        </Panel>
        <Panel title="Customer Churn Trend" subtitle="Churned customers by account opening cohort">
          {trendData.length ? <ResponsiveContainer width="100%" height={270}><AreaChart data={trendData}><defs><linearGradient id="churnFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#fb7185" stopOpacity={0.35}/><stop offset="100%" stopColor="#fb7185" stopOpacity={0.02}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="#26364b"/><XAxis dataKey="open_year" stroke="#91a0b5"/><YAxis stroke="#91a0b5"/><Tooltip/><Area type="monotone" dataKey="churned" name="Churned" stroke="#fb7185" fill="url(#churnFill)" strokeWidth={3}/><Line type="monotone" dataKey="customers" name="Customers" stroke={GOLD} strokeWidth={2}/></AreaChart></ResponsiveContainer> : <Empty/>}
        </Panel>
        <Panel title="Age Group Analysis" subtitle="Customer count and churn by age">
          <ResponsiveContainer width="100%" height={270}><BarChart data={ageData}><CartesianGrid strokeDasharray="3 3" stroke="#26364b"/><XAxis dataKey="age_group" stroke="#91a0b5"/><YAxis stroke="#91a0b5"/><Tooltip/><Legend/><Bar dataKey="customers" fill="#38bdf8" name="Customers" radius={[5,5,0,0]}/><Bar dataKey="churned" fill="#fb7185" name="Churned" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer>
        </Panel>
        <Panel title="Product Analysis" subtitle="Churn by number of products held">
          <ResponsiveContainer width="100%" height={270}><BarChart data={productData}><CartesianGrid strokeDasharray="3 3" stroke="#26364b"/><XAxis dataKey="products" stroke="#91a0b5"/><YAxis stroke="#91a0b5"/><Tooltip/><Legend/><Bar dataKey="customers" fill={GOLD} name="Customers" radius={[5,5,0,0]}/><Bar dataKey="churned" fill="#fb7185" name="Churned" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer>
        </Panel>
        <Panel title="Gender Distribution" subtitle="Customer distribution by gender">
          <div className="donut-layout"><ResponsiveContainer width="58%" height={245}><PieChart><Pie data={genderData} dataKey="customers" nameKey="gender" cx="50%" cy="50%" innerRadius={58} outerRadius={88} paddingAngle={4}>{genderData.map((d,i)=><Cell key={d.gender} fill={COLORS[i]}/>)}</Pie><Tooltip/><Legend/></PieChart></ResponsiveContainer><div className="donut-stats">{genderData.map((g,i)=><div key={g.gender}><i style={{background:COLORS[i]}}/><span>{g.gender}</span><strong>{number(g.customers)}</strong><small>{g.customers ? pct(g.churned/g.customers*100) : "0%"} churn</small></div>)}</div></div>
        </Panel>
        <Panel title="Churn Risk Gauge" subtitle="Current churn risk in selected customer segment">
          <div className="risk-gauge-wrap"><div className="risk-gauge" style={{"--risk":`${Math.min(100,metrics.risk)}%`}}><div className="gauge-inner"><strong>{pct(metrics.risk)}</strong><span>Risk Score</span></div></div><div className={`risk-label risk-${riskLabel.toLowerCase()}`}>{riskLabel} Risk</div><p className="gauge-note">Low: below 15% Â· Medium: 15â€“29.9% Â· High: 30% and above</p></div>
        </Panel>
      </div>

      <Panel title="India State-wise Churn Risk" subtitle="State ranking by churn rate Â· Parameter 10 includes state ranking">
        <div className="state-map-layout">
          <div className="india-state-visual geographic-map-card">
            <div className="map-title-row"><div className="india-emblem"><MapPinned size={27}/><strong>INDIA</strong><span>GEOGRAPHIC CHURN HEATMAP</span></div><div className="map-legend"><span><i className="legend-low"/>Low &lt;15%</span><span><i className="legend-medium"/>Medium 15â€“29.9%</span><span><i className="legend-high"/>High â‰¥30%</span><span><i className="legend-na"/>No data</span></div></div>
            {indiaGeo?.features?.length ? <svg className="india-geo-svg" viewBox="0 0 700 690" role="img" aria-label="India state-wise customer churn risk map">
              {indiaGeo.features.map((feature, index) => {
                const props = feature.properties || {};
                const featureName = props.shapeName || props.name || props.State_Name || props.ST_NM || props.NAME_1 || props.state;
                const match = stateData.find(item => normalizeStateName(item.state) === normalizeStateName(featureName));
                const rate = match ? match.churn_rate : null;
                const riskClass = rate == null ? "no-data" : rate >= 30 ? "high" : rate >= 15 ? "medium" : "low";
                return <path key={`${featureName || "state"}-${index}`} d={geometryToPath(feature.geometry)} className={`geo-state geo-${riskClass}`} onClick={() => match && setStateFilter(match.state)} role={match ? "button" : undefined} tabIndex={match ? 0 : -1} onKeyDown={event => { if (match && (event.key === "Enter" || event.key === " ")) setStateFilter(match.state); }}><title>{featureName || "State"}: {match ? `${pct(rate)} churn Â· ${match.churned}/${match.customers} customers. Click to filter.` : "No customer data available"}</title></path>;
              })}
            </svg> : <div className="map-loading"><MapPinned size={30}/><strong>{geoError || "Loading India state boundaries..."}</strong><small>Map boundaries are loaded locally from the GeoJSON file.</small></div>}
            <p className="map-note">Select a colored state to filter the dashboard. Gray states have no matching customer records in the current view.</p>
            <p className="map-credit">Boundary source: DataMeet India community Â· CC BY 2.5 India Â· Simplified 2011 boundary vintage</p>
          </div>
          <div className="state-risk-list"><div className="state-list-head"><strong>State Risk Ranking</strong><span>Churn rate</span></div>{stateData.map((s,i)=><button className="state-risk-item state-risk-button" key={s.state} onClick={()=>setStateFilter(s.state)} title={`Filter dashboard by ${s.state}`}><div className="state-rank">{i+1}</div><div className="state-info"><strong>{s.state}</strong><small>{s.churned} churned / {s.customers} customers</small><div className="mini-bar"><i style={{width:`${Math.min(100,s.churn_rate)}%`,background:s.churn_rate>=30?"#fb7185":s.churn_rate>=15?"#f5c451":"#34d399"}}/></div></div><div className={`state-rate ${s.churn_rate>=30?"high-text":s.churn_rate>=15?"medium-text":"low-text"}`}>{pct(s.churn_rate)}</div></button>)}<button className="map-reset-btn" onClick={()=>setStateFilter("All")}>Show all states</button></div>
        </div>
      </Panel>

      <div className="charts-grid lower-grid">
        <Panel title="Top Churn Drivers" subtitle="Backend-provided customer churn drivers">
          {drivers.length ? <div className="driver-list">{drivers.slice(0,3).map((d,i)=><div className="driver-item" key={d.driver}><span className="driver-number">{i+1}</span><div><strong>{d.driver}</strong><p>{d.description}</p></div><b>{number(d.affected_customers)}</b></div>)}</div> : <Empty/>}
        </Panel>
        <Panel title="Quit Reasons & Retention Solutions" subtitle="Exit reasons found among churned customers">
          {reasonData.length ? <div className="reason-list">{reasonData.map((r,i)=><div className="reason-row" key={r.reason}><div className="reason-top"><strong>{r.reason}</strong><span>{r.customers} customers</span></div><div className="reason-track"><i style={{width:`${r.customers/Math.max(1,reasonData[0].customers)*100}%`,background:COLORS[i%COLORS.length]}}/></div><p>{({"Poor Service":"Improve complaint resolution, support response time and service quality.","Better Offers":"Review competitor offers and introduce relevant loyalty benefits.","High Charges":"Communicate fees clearly and assess fair, personalized pricing.","Other":"Run exit surveys and follow up to identify the underlying reason."})[r.reason] || "Conduct customer follow-up to understand the reason and offer a suitable retention plan."}</p></div>)}</div> : <Empty text="No churned customers in this filter"/>}
        </Panel>
      </div>

      <Panel title="Data Quality Summary" subtitle="Dataset health and completeness from FastAPI">
        {quality ? <div className="quality-grid">
          <div className="quality-stat"><Database/><span>Total Rows</span><strong>{number(quality.total_rows)}</strong></div>
          <div className="quality-stat"><BarChart3/><span>Total Columns</span><strong>{number(quality.total_columns)}</strong></div>
          <div className="quality-stat"><CheckCircle2/><span>Duplicate Rows</span><strong>{number(quality.duplicate_rows)}</strong></div>
          <div className="quality-stat"><AlertTriangle/><span>Missing Values</span><strong>{number(missingCount)}</strong></div>
          <div className="quality-stat"><Activity/><span>Data Source</span><strong className="quality-source">{quality.data_source || "API"}</strong></div>
        </div> : <Empty text="Data quality endpoint unavailable"/>}
        {quality?.missing_values && <div className="missing-table"><h3>Missing values by column</h3><div className="missing-columns">{Object.entries(quality.missing_values).map(([key,val])=><div key={key}><span>{key}</span><strong className={Number(val)>0?"missing-value":"complete-value"}>{number(val)}</strong></div>)}</div></div>}
        {futureYearRows > 0 && <div className="notice warning quality-warning"><AlertTriangle size={17}/>{futureYearRows} customer record(s) contain a year later than 2026. Review the source data before drawing time-based conclusions.</div>}
      </Panel>

      <Panel title="AI Prediction Center" subtitle="Random Forest customer churn risk analysis and retention recommendations">
        <div className="ai-heading">
          <div>
            <strong>Random Forest Classifier</strong>
            <small>{aiData?.data_label || "Demo-trained exploratory model"}</small>
          </div>
          <span className="ai-model-tag">AI MODEL</span>
        </div>

        {aiLoading && <div className="empty-state">Analyzing customer churn risk...</div>}

        {aiError && <div className="notice warning">{aiError}</div>}

        {!aiLoading && aiData && <>
          <div className="ai-metrics-grid">
            <div className="ai-stat">
              <span>Total Analyzed</span>
              <strong>{number(aiData.total_customers)}</strong>
            </div>
            <div className="ai-stat ai-high">
              <span>High Risk</span>
              <strong>{number(aiData.high_risk)}</strong>
            </div>
            <div className="ai-stat ai-medium">
              <span>Medium Risk</span>
              <strong>{number(aiData.medium_risk)}</strong>
            </div>
            <div className="ai-stat ai-low">
              <span>Low Risk</span>
              <strong>{number(aiData.low_risk)}</strong>
            </div>
          </div>

          {aiData.metrics && <p className="ai-model-note">
            Holdout test accuracy: {aiData.metrics.accuracy}% ·
            Test records: {aiData.metrics.test_records} ·
            ROC-AUC: {aiData.metrics.roc_auc ?? "N/A"}.
            These are demo-data evaluation metrics, not proof of real-world performance.
          </p>}

          <div className="table-tools ai-tools">
            <input
              className="ai-search"
              value={aiSearch}
              onChange={e => setAiSearch(e.target.value)}
              placeholder="Search customer ID or state..."
            />
            <select value={aiRiskFilter} onChange={e => setAiRiskFilter(e.target.value)}>
              <option value="All">All Risk Levels</option>
              <option value="High">High Risk</option>
              <option value="Medium">Medium Risk</option>
              <option value="Low">Low Risk</option>
            </select>
            <button className="action-btn primary-btn" onClick={() => {
              const rows = (aiData.predictions || []).filter(p =>
                (aiRiskFilter === "All" || p.risk_level === aiRiskFilter) &&
                (!aiSearch || String(p.customer_id).toLowerCase().includes(aiSearch.toLowerCase()) ||
                String(p.state).toLowerCase().includes(aiSearch.toLowerCase()))
              );

              const header = ["Customer ID", "State", "Age", "Churn Probability", "Risk Level", "Recommendations"];
              const csvRows = rows.map(p => [
                p.customer_id, p.state, p.age, p.churn_probability,
                p.risk_level, (p.recommendations || []).join("; ")
              ]);

              const csv = [header, ...csvRows].map(row =>
                row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")
              ).join("\r\n");

              const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
              const url = URL.createObjectURL(blob);
              const link = document.createElement("a");
              link.href = url;
              link.download = "netons-ai-churn-predictions.csv";
              link.click();
              URL.revokeObjectURL(url);
            }}>
              <Download size={15}/> Export Predictions
            </button>
          </div>

          <div className="table-scroll">
            <table className="customer-table ai-table">
              <thead>
                <tr>
                  <th>Customer ID</th>
                  <th>State</th>
                  <th>Age</th>
                  <th>Churn Probability</th>
                  <th>Risk Level</th>
                  <th>Retention Recommendations</th>
                </tr>
              </thead>
              <tbody>
                {(aiData.predictions || [])
                  .filter(p =>
                    (aiRiskFilter === "All" || p.risk_level === aiRiskFilter) &&
                    (!aiSearch ||
                      String(p.customer_id).toLowerCase().includes(aiSearch.toLowerCase()) ||
                      String(p.state).toLowerCase().includes(aiSearch.toLowerCase()))
                  )
                  .map(p => (
                    <tr key={p.customer_id}>
                      <td>#{p.customer_id}</td>
                      <td>{p.state}</td>
                      <td>{p.age ?? "N/A"}</td>
                      <td><strong>{pct(p.churn_probability)}</strong></td>
                      <td>
                        <span className={`ai-risk-badge ai-${p.risk_level.toLowerCase()}`}>
                          {p.risk_level}
                        </span>
                      </td>
                      <td>{(p.recommendations || []).join(" · ")}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {!(aiData.predictions || []).some(p =>
            (aiRiskFilter === "All" || p.risk_level === aiRiskFilter) &&
            (!aiSearch ||
              String(p.customer_id).toLowerCase().includes(aiSearch.toLowerCase()) ||
              String(p.state).toLowerCase().includes(aiSearch.toLowerCase()))
          ) && <Empty text="No customers match the selected AI filters"/>}
        </>}

        {!aiLoading && !aiError && !aiData && <Empty text="AI predictions are waiting for customer data"/>}
      </Panel>

      <Panel title="Customer Records" subtitle="Search and review customer-level data">
        <div className="table-tools"><div className="search-box"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search customer ID or state..."/></div><span>Showing {number(Math.min(100,filtered.length))} of {number(filtered.length)} filtered records</span></div>
        <div className="table-scroll"><table className="customer-table"><thead><tr><th>Customer ID</th><th>State</th><th>Gender</th><th>Age</th><th>Balance</th><th>Products</th><th>Status</th><th>Credit Score</th></tr></thead><tbody>
          {filtered.slice(0,100).map(c=><tr key={c.customer_id}><td>#{c.customer_id}</td><td>{c.state}</td><td>{c.gender}</td><td>{c.age}</td><td>{money(c.balance)}</td><td>{c.products}</td><td><span className={`customer-status ${Number(c.churn)===1?"churned":"active"}`}>{Number(c.churn)===1?"Churned":"Active"}</span></td><td>{c.credit_score}</td></tr>)}
        </tbody></table>{!filtered.length && <Empty text="No customers match these filters"/>}</div>
      </Panel>
    </>}

    <footer className="dashboard-footer"><span>NETONS BANK ANALYTICS</span><span>Customer Churn Intelligence Â· React + FastAPI</span></footer>
  </main>;
}





