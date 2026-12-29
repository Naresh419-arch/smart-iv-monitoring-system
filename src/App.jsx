import React, { useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import {
  Activity, AlertOctagon, AlertTriangle, Bell, BedDouble, Check, CheckCircle2,
  ChevronDown, Clock3, Droplets, Gauge, HeartPulse, LayoutDashboard, Menu,
  Radio, Search, Settings, ShieldAlert, Signal, Wifi, WifiOff, X, Zap
} from "lucide-react";
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
  BarChart, Bar
} from "recharts";
import {
  getPatients,
  createPatient,
  saveMonitoringReading,
  getMonitoringHistory,
} from "./services/api";

const initialPatients = [
  { id:"PAT-1001", name:"Patient 01", bed:"ICU-01", initial:500, remaining:342, rate:28, factor:20, connected:true, dropsActive:true, acknowledged:false },
  { id:"PAT-1002", name:"Patient 02", bed:"ICU-02", initial:500, remaining:96, rate:18, factor:20, connected:true, dropsActive:true, acknowledged:false },
  { id:"PAT-1003", name:"Patient 03", bed:"WARD-04", initial:1000, remaining:42, rate:0, factor:20, connected:true, dropsActive:false, acknowledged:false },
  { id:"PAT-1004", name:"Patient 04", bed:"WARD-05", initial:500, remaining:265, rate:24, factor:20, connected:false, dropsActive:true, acknowledged:false },
  { id:"PAT-1005", name:"Patient 05", bed:"ICU-05", initial:500, remaining:410, rate:32, factor:20, connected:true, dropsActive:true, acknowledged:false },
];

const socket = io("http://localhost:5000", {
  autoConnect: false,
});
const timeLabel = () => new Date().toLocaleTimeString([], {hour:"2-digit", minute:"2-digit", second:"2-digit"});
const mlMin = p => p.rate > 0 ? p.rate / p.factor : 0;
const eta = p => mlMin(p) > 0 ? Math.max(0, Math.round(p.remaining / mlMin(p))) : null;
const pct = p => Math.max(0, Math.min(100, Math.round((p.remaining / p.initial) * 100)));

function getStatus(p) {
  if (!p.connected) return { key:"offline", label:"Device offline", color:"gray", message:"No recent device connection" };
  if (!p.dropsActive && p.remaining > 5) return { key:"emergency", label:"Flow interruption", color:"red", message:"No drops detected while fluid remains" };
  if (p.rate > 45 || (p.rate > 0 && p.rate < 10)) return { key:"emergency", label:"Abnormal drip rate", color:"red", message:"Drip rate is outside the demo range; verify manually" };
  if (p.remaining <= 50 || pct(p) <= 10) return { key:"critical", label:"Critical fluid", color:"red", message:"Fluid level is nearly empty" };
  if (p.remaining <= 125 || pct(p) <= 25) return { key:"warning", label:"Low fluid", color:"amber", message:"Fluid level is running low" };
  return { key:"normal", label:"Normal", color:"green", message:"No simulated alert" };
}

function makeHistory() {
  return Array.from({length:12}, (_,i) => ({
    time: `${String((i*5)%60).padStart(2,"0")} min`,
    fluid: Math.max(0, 500 - i*12 - Math.round(Math.random()*5)),
    drops: 24 + Math.round(Math.random()*10)
  }));
}

function StatCard({icon:Icon, label, value, sub, tone="cyan"}) {
  return <div className="stat-card">
    <div className={`stat-icon ${tone}`}><Icon size={19}/></div>
    <div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-sub">{sub}</div></div>
  </div>;
}

function StatusPill({status}) {
  const Icon = status.color === "red" ? AlertOctagon : status.color === "amber" ? AlertTriangle : status.color === "gray" ? WifiOff : CheckCircle2;
  return <span className={`status-pill ${status.color}`}><Icon size={13}/>{status.label}</span>;
}

function PatientCard({patient, selected, onClick}) {
  const status = getStatus(patient);
  return <button className={`patient-card ${selected ? "selected" : ""}`} onClick={onClick}>
    <div className="patient-top">
      <div><div className="bed-label"><BedDouble size={14}/>{patient.bed}</div><div className="patient-id">{patient.id}</div></div>
      <StatusPill status={status}/>
    </div>
    <div className="fluid-line"><span>Remaining fluid</span><strong>{Math.round(patient.remaining)} <small>ml</small></strong></div>
    <div className="progress-track"><div className={`progress-fill ${status.color}`} style={{width:`${pct(patient)}%`}}/></div>
    <div className="card-bottom"><span>{pct(patient)}% remaining</span><span>{patient.rate} drops/min</span></div>
  </button>;
}

export default function App() {
  const [patients, setPatients] = useState(initialPatients);
  const [selectedId, setSelectedId] = useState("");
  const [activeTab, setActiveTab] = useState("Overview");
  const [search, setSearch] = useState("");
  const [socketConnected, setSocketConnected] = useState(false);
  const [running, setRunning] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(timeLabel());
  const [history, setHistory] = useState(makeHistory);
  const [databaseHistory, setDatabaseHistory] = useState([]);
const [savingReading, setSavingReading] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [newBed, setNewBed] = useState("WARD-06");
  const [newPatient, setNewPatient] = useState("PAT-1006");
  const [toast, setToast] = useState("");

  useEffect(() => {
  let cancelled = false;

  const loadPatients = async () => {
    try {
      const result = await getPatients();

      if (cancelled || !result.success || !result.data.length) {
        return;
      }

      const savedPatients = result.data.map((record) => ({
        id: record.patientId,
        mongoId: record._id,
        name: record.name,
        bed: record.bedNumber,
        ward: record.ward || "General",
        initial: 500,
        remaining: 500,
        rate: 28,
        factor: 20,
        connected: false,
        dropsActive: false,
        acknowledged: false,
      }));

      setPatients(savedPatients);
      setSelectedId(savedPatients[0].id);
    } catch (error) {
      console.error("Unable to load patients:", error);
    }
  };

  loadPatients();

  return () => {
    cancelled = true;
  };
}, []);

useEffect(() => {
  const handleConnect = () => {
    console.log("Smart IV connected to backend:", socket.id);
    setSocketConnected(true);
    setToast("Live server connection established");
  };

  const handleDisconnect = () => {
    console.log("Smart IV disconnected from backend");
    setSocketConnected(false);
    setToast("Live server disconnected");
  };

  socket.on("connect", handleConnect);
  socket.on("disconnect", handleDisconnect);

  socket.connect();

  return () => {
    socket.off("connect", handleConnect);
    socket.off("disconnect", handleDisconnect);
    socket.disconnect();
  };
}, []);
  const selected = patients.find(p => p.id === selectedId) || patients[0];

  const monitoringDataRef = useRef(null);

monitoringDataRef.current = selected
  ? {
      patientId: selected.id,
      fluidLevel: Number(selected.remaining.toFixed(2)),
      fluidPercentage: pct(selected),
      dripRate: selected.rate,
      estimatedMinutes: eta(selected),
      source: "simulation",
    }
  : null;

  useEffect(() => {
  if (!selected?.id) return;

  let cancelled = false;

  const loadMonitoringHistory = async () => {
    try {
      const result = await getMonitoringHistory(selected.id);

      if (!cancelled && result.success) {
        setDatabaseHistory(result.data || []);
      }
    } catch (error) {
      console.error("Monitoring history loading failed:", error);
    }
  };

  loadMonitoringHistory();

  return () => {
    cancelled = true;
  };
}, [selected?.id]);

  const selectedStatus = getStatus(selected);
  const alerts = patients.map(p => ({...p, status:getStatus(p)})).filter(p => !["normal"].includes(p.status.key));
  const normalCount = patients.filter(p => getStatus(p).key === "normal").length;
  const criticalCount = patients.filter(p => ["critical","emergency"].includes(getStatus(p).key)).length;
  const avgFluid = Math.round(patients.reduce((a,p)=>a+p.remaining,0)/patients.length);
  const filtered = patients.filter(p => `${p.id} ${p.name} ${p.bed}`.toLowerCase().includes(search.toLowerCase()));

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setPatients(prev => prev.map(p => {
        if (!p.connected || !p.dropsActive || p.remaining <= 0) return p;
        const consumed = (p.rate / p.factor) / 60 * 5;
        return {...p, remaining:Math.max(0, p.remaining - consumed)};
      }));
      setLastUpdate(timeLabel());
    }, 5000);
    return () => clearInterval(timer);
  }, [running]);

 

  useEffect(() => {
    const timer = setInterval(() => {
      setHistory(prev => {
        const next = [...prev.slice(1), {time:timeLabel().slice(0,5), fluid:Math.round(selected.remaining), drops:selected.rate}];
        return next;
      });
    }, 10000);
    return () => clearInterval(timer);
  }, [selected.remaining, selected.rate]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(()=>setToast(""), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const priorityAlerts = useMemo(() => [...alerts].sort((a,b) => {
    const rank = {emergency:0, critical:1, warning:2, offline:3, normal:4};
    return rank[a.status.key] - rank[b.status.key];
  }), [patients]);

 function updatePatient(id, patch) {
  const currentPatient = patients.find((p) => p.id === id);

  if (!currentPatient) return;

  const updatedPatient = {
    ...currentPatient,
    ...patch,
  };

  setPatients((prev) =>
    prev.map((p) =>
      p.id === id ? updatedPatient : p
    )
  );
}

async function saveCurrentMonitoringReading() {
  if (!selected) {
    setToast("Please select a patient.");
    return;
  }

  if (savingReading) return;

  setSavingReading(true);

  try {
    const fluidPercentage = pct(selected);
    const remainingMinutes = eta(selected);

    const result = await saveMonitoringReading({
      patientId: selected.id,
      fluidLevel: Number(selected.remaining.toFixed(2)),
      fluidPercentage,
      dripRate: selected.rate,
      estimatedMinutes: remainingMinutes,
      source: "simulation",
    });

    if (result.success) {
      setDatabaseHistory((prev) => [result.data, ...prev].slice(0, 100));
      setToast("Monitoring reading saved to MongoDB.");
    }
  } catch (error) {
    console.error("Monitoring save failed:", error);
    setToast(
      error.response?.data?.message || "Unable to save monitoring reading."
    );
  } finally {
    setSavingReading(false);
  }
}


useEffect(() => {
  if (!running) return;

  const timer = setInterval(async () => {
    const reading = monitoringDataRef.current;

    if (!reading) return;

    try {
      const result = await saveMonitoringReading(reading);

      if (result.success && result.data) {
        setDatabaseHistory((prev) =>
          [result.data, ...prev].slice(0, 100)
        );
        console.log("Automatic monitoring reading saved.");
      }
    } catch (error) {
      console.error("Automatic monitoring save failed:", error);
    }
  }, 30000);

  return () => clearInterval(timer);
}, [running]);

  function simulate(id, kind) {
    const p = patients.find(x=>x.id===id);
    if (!p) return;
    if (kind==="slow") updatePatient(id,{rate:5,dropsActive:true});
    if (kind==="fast") updatePatient(id,{rate:55,dropsActive:true});
    if (kind==="block") updatePatient(id,{rate:0,dropsActive:false});
    if (kind==="normal") updatePatient(id,{rate:28,dropsActive:true,remaining:Math.max(p.remaining,220),connected:true});
    if (kind==="offline") updatePatient(id,{connected:false});
    if (kind==="online") updatePatient(id,{connected:true});
    setToast(`Simulation updated: ${kind.toUpperCase()}`);
  }
  function acknowledge(id) {
    updatePatient(id,{acknowledged:true});
    setToast("Alert acknowledged for nursing review.");
  }
  
async function addPatient(e) {
  e.preventDefault();

  const patientId = newPatient.trim().toUpperCase();
  const bedNumber = newBed.trim();

  if (
    patients.some(
      (p) => p.id.toUpperCase() === patientId || p.bed === bedNumber
    )
  ) {
    setToast("Patient ID and bed number must be unique.");
    return;
  }

  const patientData = {
    patientId,
    name: `Patient ${patients.length + 1}`,
    bedNumber,
    ward: bedNumber.split("-")[0] || "General",
  };

  try {
    const result = await createPatient(patientData);

    if (!result.success || !result.data) {
      throw new Error("Patient could not be saved.");
    }

    const record = result.data;

    const newRecord = {
      id: record.patientId,
      mongoId: record._id,
      name: record.name,
      bed: record.bedNumber,
      ward: record.ward || "General",
      initial: 500,
      remaining: 500,
      rate: 0,
      factor: 20,
      connected: true,
      dropsActive: true,
      acknowledged: false,
    };

    setPatients((prev) => [...prev, newRecord]);
    setSelectedId(newRecord.id);
    setShowAdd(false);
    setToast("Patient successfully saved to MongoDB.");
  } catch (error) {
    console.error("Patient creation failed:", error);
    setToast(
      error.response?.data?.message ||
      error.message ||
      "Unable to save patient."
    );
  }
}

  const navItems = [
    {name:"Overview",icon:LayoutDashboard},
    {name:"Patient Monitoring",icon:HeartPulse},
    {name:"Alert Center",icon:Bell},
    {name:"Analytics",icon:Activity},
    {name:"Device Status",icon:Radio},
  ];

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Droplets size={23}/></div><div><b>SMART IV</b><span>CARE MONITORING</span></div></div>
      <div className="side-caption">WORKSPACE</div>
      <nav>{navItems.map(item=><button key={item.name} className={`nav-item ${activeTab===item.name?"active":""}`} onClick={()=>setActiveTab(item.name)}><item.icon size={18}/>{item.name}{item.name==="Alert Center" && alerts.length>0 && <em>{alerts.length}</em>}</button>)}</nav>
      <div className="sidebar-bottom">
        <div className="connection-box"><span className="live-dot"/><div><b>Simulation mode</b><small>Sensor data is generated</small></div></div>
        <div className="profile"><div className="avatar">NS</div><div><b>Nurse Supervisor</b><small>Demo administrator</small></div><ChevronDown size={15}/></div>
      </div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <div><div className="eyebrow">HOSPITAL / MONITORING</div><h1>{activeTab}</h1></div>
        <div className="top-actions">
          <div className="update-label"><span className="live-dot"/>Live simulation <small>Updated {lastUpdate}</small></div>
          <button className="icon-button" title="Notifications" onClick={()=>setActiveTab("Alert Center")}><Bell size={19}/>{alerts.length>0&&<i/>}</button>
          <div className="avatar">NS</div>
        </div>
      </header>

      {activeTab==="Overview" && <>
        <section className="welcome-row"><div><h2>Good day, Nurse Supervisor</h2><p>Here is the current IV monitoring summary across your demo beds.</p></div><button className="primary-btn" onClick={()=>setShowAdd(true)}>＋ Add patient</button></section>
        <section className="stats-grid">
          <StatCard icon={BedDouble} label="Monitored beds" value={patients.length} sub="Registered demo patients"/>
          <StatCard icon={CheckCircle2} label="Normal status" value={normalCount} sub="No simulated alert" tone="green"/>
          <StatCard icon={AlertTriangle} label="Needs attention" value={alerts.length} sub="Warnings and device issues" tone="amber"/>
          <StatCard icon={Droplets} label="Average fluid left" value={`${avgFluid} ml`} sub="Across monitored beds" tone="blue"/>
        </section>
        <section className="section-heading"><div><h3>Patient monitoring</h3><p>Select a bed to view detailed readings.</p></div><div className="search-box"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search patient or bed"/></div></section>
        <section className="patient-grid">{filtered.map(p=><PatientCard key={p.id} patient={p} selected={selectedId===p.id} onClick={()=>{setSelectedId(p.id);setActiveTab("Patient Monitoring")}}/>)}</section>
        <section className="content-grid">
          <div className="panel"><div className="panel-heading"><div><h3>Priority attention</h3><p>Patients sorted by simulated alert severity</p></div><button className="text-btn" onClick={()=>setActiveTab("Alert Center")}>View all</button></div>
            {priorityAlerts.length===0?<div className="empty-state"><CheckCircle2/>No active alerts</div>:priorityAlerts.slice(0,4).map(p=><div className="alert-row" key={p.id}><div className={`alert-icon ${p.status.color}`}><AlertTriangle size={17}/></div><div className="alert-info"><b>{p.bed} · {p.id}</b><small>{p.status.message}</small></div><StatusPill status={p.status}/></div>)}
          </div>
          <div className="panel"><div className="panel-heading"><div><h3>System status</h3><p>Prototype connectivity overview</p></div><Signal size={18} className="muted"/></div>
            <div className="system-line"><span><Wifi size={16}/> Connected devices</span><b>{patients.filter(p=>p.connected).length}/{patients.length}</b></div>
            <div className="system-line"><span><Activity size={16}/> Simulation engine</span><b className="good-text">{running?"Running":"Paused"}</b></div>
            <button className="secondary-btn full" onClick={()=>setRunning(v=>!v)}>{running?"Pause simulation":"Resume simulation"}</button>
          </div>
        </section>
      </>}

      {activeTab==="Patient Monitoring" && <section className="page-content">
        
<div className="section-heading">
  <div>
    <h3>Live patient details</h3>
    <p>Choose a patient to inspect their simulated sensor readings.</p>
  </div>

  <div style={{display:"flex", gap:"10px", alignItems:"center", flexWrap:"wrap"}}>
    <select
      value={selectedId}
      onChange={e => setSelectedId(e.target.value)}
    >
      {patients.map(p => (
        <option key={p.id} value={p.id}>
          {p.bed} — {p.id}
        </option>
      ))}
    </select>

    <button
      className="primary-btn"
      onClick={saveCurrentMonitoringReading}
      disabled={savingReading}
    >
      {savingReading ? "Saving..." : "Save Monitoring Reading"}
    </button>
  </div>
</div>
 
        <div className="detail-grid">
          <div className="panel fluid-panel"><div className="panel-heading"><div><h3>Remaining IV fluid</h3><p>{selected.bed} · {selected.id}</p></div><StatusPill status={selectedStatus}/></div>
            <div className="fluid-number">{Math.round(selected.remaining)} <small>ml</small></div>
            <div className="large-progress"><div className={`progress-fill ${selectedStatus.color}`} style={{width:`${pct(selected)}%`}}/></div>
            <div className="between"><span>{pct(selected)}% remaining</span><span>Initial {selected.initial} ml</span></div>
            <div className="metric-pair"><div><span>Fluid consumed</span><b>{Math.round(selected.initial-selected.remaining)} ml</b></div><div><span>Estimated time remaining</span><b>{eta(selected)===null?"Unavailable":`${eta(selected)} min`}</b></div></div>
          </div>
          <div className="panel"><div className="panel-heading"><div><h3>Drip-rate monitoring</h3><p>Optical drop counter simulation</p></div><Gauge size={19} className="muted"/></div>
            <div className="fluid-number">{selected.rate} <small>DPM</small></div>
            <div className="metric-pair"><div><span>Estimated flow</span><b>{mlMin(selected).toFixed(2)} ml/min</b></div><div><span>Configured drop factor</span><b>{selected.factor} drops/ml</b></div></div>
            <p className="hint">Drop factor is configurable for the demonstration. Actual tubing sets differ.</p>
          </div>
        </div>
        <div className="panel chart-panel"><div className="panel-heading"><div><h3>Fluid level trend</h3><p>Illustrative recent sensor history</p></div><span className="chart-legend"><i/> Fluid (ml)</span></div>
          <ResponsiveContainer width="100%" height={240}><AreaChart data={history}><defs><linearGradient id="fluidGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#24c6c8" stopOpacity={0.3}/><stop offset="100%" stopColor="#24c6c8" stopOpacity={0}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="#243247"/><XAxis dataKey="time" stroke="#8291a7" tick={{fontSize:11}}/><YAxis stroke="#8291a7" tick={{fontSize:11}}/><Tooltip contentStyle={{background:"#101b2c",border:"1px solid #293a50",borderRadius:10}}/><Area type="monotone" dataKey="fluid" stroke="#24c6c8" fill="url(#fluidGradient)" strokeWidth={2}/></AreaChart></ResponsiveContainer>
        </div>
        <div className="panel"><div className="panel-heading"><div><h3>Simulation controls</h3><p>Trigger test scenarios for this patient. These controls do not operate real medical equipment.</p></div><Settings size={18} className="muted"/></div>
          <div className="simulation-buttons"><button onClick={()=>simulate(selected.id,"normal")}>Reset to normal</button><button onClick={()=>simulate(selected.id,"slow")}>Simulate slow flow</button><button onClick={()=>simulate(selected.id,"fast")}>Simulate fast flow</button><button className="danger-outline" onClick={()=>simulate(selected.id,"block")}>Simulate no drops</button><button onClick={()=>simulate(selected.id,"offline")}>Disconnect device</button><button onClick={()=>simulate(selected.id,"online")}>Reconnect device</button></div>
        </div>


<div className="panel">
  <div className="panel-heading">
    <div>
      <h3>Saved Monitoring History</h3>
      <p>Latest readings stored in MongoDB</p>
    </div>
    <span>{databaseHistory.length} records</span>
  </div>

  {databaseHistory.length === 0 ? (
    <div className="empty-state">
      No saved monitoring readings yet.
    </div>
  ) : (
    <div style={{overflowX:"auto"}}>
      <table>
        <thead>
          <tr>
            <th>Time</th>
            <th>Fluid (ml)</th>
            <th>Fluid (%)</th>
            <th>Drip rate</th>
            <th>ETA (min)</th>
          </tr>
        </thead>
        <tbody>
          {databaseHistory.map(record => (
            <tr key={record._id}>
              <td>{new Date(record.createdAt).toLocaleTimeString()}</td>
              <td>{record.fluidLevel}</td>
              <td>{record.fluidPercentage}%</td>
              <td>{record.dripRate} DPM</td>
              <td>{record.estimatedMinutes ?? "Unavailable"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )}
</div>

      </section>}

      {activeTab==="Alert Center" && <section className="page-content"><div className="section-heading"><div><h3>Alert management</h3><p>Review and acknowledge simulated monitoring events.</p></div><span className="count-chip">{alerts.length} active alerts</span></div>
        {priorityAlerts.length===0?<div className="panel empty-state"><CheckCircle2/>All monitored patients are currently normal.</div>:priorityAlerts.map(p=><div className="panel alert-detail" key={p.id}><div className={`alert-icon ${p.status.color}`}><ShieldAlert size={19}/></div><div className="alert-info"><b>{p.bed} · {p.id}</b><p>{p.status.message}</p><small>{Math.round(p.remaining)} ml remaining · {p.rate} drops/min</small></div><div className="alert-actions"><StatusPill status={p.status}/><button className="secondary-btn" onClick={()=>acknowledge(p.id)}>{p.acknowledged?<><Check size={14}/> Acknowledged</>:"Acknowledge"}</button></div></div>)}
        <div className="notice-box"><AlertTriangle size={17}/> Alerts are generated from simulated values and thresholds. They are not clinical instructions.</div>
      </section>}

      {activeTab==="Analytics" && <section className="page-content"><div className="section-heading"><div><h3>Monitoring analytics</h3><p>Comparison of simulated fluid levels across beds.</p></div></div>
        <div className="stats-grid"><StatCard icon={Droplets} label="Total fluid remaining" value={`${Math.round(patients.reduce((a,p)=>a+p.remaining,0))} ml`} sub="All demo patients"/><StatCard icon={Gauge} label="Average drip rate" value={`${Math.round(patients.reduce((a,p)=>a+p.rate,0)/patients.length)} DPM`} sub="Across demo patients"/><StatCard icon={Clock3} label="Active devices" value={patients.filter(p=>p.connected).length} sub="Simulated connections"/><StatCard icon={AlertOctagon} label="Critical conditions" value={criticalCount} sub="Requires manual review" tone="amber"/></div>
        <div className="panel chart-panel"><div className="panel-heading"><div><h3>Fluid remaining by bed</h3><p>Current simulated fluid quantity</p></div></div><ResponsiveContainer width="100%" height={290}><BarChart data={patients}><CartesianGrid strokeDasharray="3 3" stroke="#243247"/><XAxis dataKey="bed" stroke="#8291a7" tick={{fontSize:11}}/><YAxis stroke="#8291a7"/><Tooltip contentStyle={{background:"#101b2c",border:"1px solid #293a50",borderRadius:10}}/><Bar dataKey="remaining" fill="#24c6c8" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></div>
      </section>}

      {activeTab==="Device Status" && <section className="page-content"><div className="section-heading"><div><h3>Device connectivity</h3><p>Simulated ESP32 and sensor status.</p></div></div>
        <div className="device-grid">{patients.map(p=><div className="panel device-card" key={p.id}><div className="device-head"><div className="device-icon"><Radio/></div><StatusPill status={p.connected?{color:"green",label:"Connected"}:{color:"gray",label:"Offline"}}/></div><h3>{p.bed}</h3><p>{p.id} · SIM-{p.id.slice(-4)}</p><div className="system-line"><span>Load cell / HX711</span><b className="good-text">{p.connected?"Simulated OK":"No data"}</b></div><div className="system-line"><span>IR drop sensor</span><b className={p.dropsActive?"good-text":"warn-text"}>{p.dropsActive?"Activity":"No drops"}</b></div><button className="secondary-btn full" onClick={()=>simulate(p.id,p.connected?"offline":"online")}>{p.connected?"Simulate disconnect":"Reconnect device"}</button></div>)}</div>
      </section>}
      <footer>SMART IV · Educational simulation prototype · Not for clinical use</footer>
    </main>

    {showAdd && <div className="modal-backdrop" onClick={()=>setShowAdd(false)}><form className="modal" onSubmit={addPatient} onClick={e=>e.stopPropagation()}><div className="modal-head"><div><h3>Add demo patient</h3><p>Create a simulated bed record.</p></div><button type="button" className="icon-button" onClick={()=>setShowAdd(false)}><X size={18}/></button></div><label>Patient ID<input value={newPatient} onChange={e=>setNewPatient(e.target.value)} required/></label><label>Bed number<input value={newBed} onChange={e=>setNewBed(e.target.value)} required/></label><div className="modal-actions"><button type="button" className="secondary-btn" onClick={()=>setShowAdd(false)}>Cancel</button><button className="primary-btn">Add patient</button></div></form></div>}
    {toast && <div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
  </div>;
}
