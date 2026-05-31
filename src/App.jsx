import { useState, useEffect } from "react";

const STORAGE_KEY = "ororo_sessions_v2";

function formatMinutes(min) {
  if (!min) return "0m";
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function niceDate(dateStr) {
  const d = new Date(dateStr + "T12:00:00");
  return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

function getCalendarDays(year, month) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return { firstDay, daysInMonth };
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function TitlesList({ titles }) {
  if (!titles || titles.length === 0) return <span style={{ color: "#b0a89a" }}>\u2014</span>;
  return (
    <>
      {titles.map((t, i) => (
        <span key={i} style={{ marginRight: 10 }}>
          {t.title}
          {t.episodes ? <span style={{ color: "#b0a89a", fontSize: 12 }}> \u00d7{t.episodes}ep</span> : ""}
        </span>
      ))}
    </>
  );
}

// Inline edit form for a single session
function EditRow({ session, onSave, onCancel }) {
  const initHr = String(Math.floor((session.minutes || 0) / 60));
  const initMin = String((session.minutes || 0) % 60);
  const [hr, setHr] = useState(initHr === "0" ? "" : initHr);
  const [min, setMin] = useState(initMin === "0" ? "" : initMin);
  const [titles, setTitles] = useState(
    session.titles && session.titles.length > 0
      ? session.titles
      : [{ title: session.note || "", episodes: "" }]
  );

  function addTitleRow() {
    setTitles(prev => [...prev, { title: "", episodes: "" }]);
  }
  function updateTitle(idx, field, val) {
    setTitles(prev => prev.map((t, i) => i === idx ? { ...t, [field]: val } : t));
  }
  function removeTitle(idx) {
    setTitles(prev => prev.length === 1 ? [{ title: "", episodes: "" }] : prev.filter((_, i) => i !== idx));
  }

  function handleSave() {
    const total = (parseInt(hr) || 0) * 60 + (parseInt(min) || 0);
    if (!total || total <= 0) return;
    onSave({ minutes: total, titles: titles.filter(t => t.title.trim()), time: session.time });
  }

  return (
    <div style={{ padding: "12px 0", borderBottom: "1px solid #e2ddd6" }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
        <input className="input-field input-hr" type="number" placeholder="hr" min="0" value={hr} onChange={e => setHr(e.target.value)} />
        <input className="input-field input-min" type="number" placeholder="min" min="0" max="59" value={min} onChange={e => setMin(e.target.value)} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 7, marginBottom: 10 }}>
        {titles.map((t, i) => (
          <div key={i} className="title-row">
            <input className="input-field input-title" placeholder="Title" value={t.title} onChange={e => updateTitle(i, "title", e.target.value)} />
            <input className="input-field input-eps" type="number" placeholder="ep." min="1" value={t.episodes} onChange={e => updateTitle(i, "episodes", e.target.value)} />
            <button className="remove-title-btn" onClick={() => removeTitle(i)}>&times;</button>
          </div>
        ))}
        <button className="add-title-btn" onClick={addTitleRow}>+ add title</button>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button className="save-btn" onClick={handleSave}>Save</button>
        <button className="cancel-btn" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

export default function OroroTracker() {
  const [sessions, setSessions] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch { return {}; }
  });

  // New session form state
  const [manualHr, setManualHr] = useState("");
  const [manualMin, setManualMin] = useState("");
  const [titles, setTitles] = useState([{ title: "", episodes: "" }]);

  function addTitleRow() { setTitles(prev => [...prev, { title: "", episodes: "" }]); }
  function updateTitle(idx, field, val) { setTitles(prev => prev.map((t, i) => i === idx ? { ...t, [field]: val } : t)); }
  function removeTitle(idx) { setTitles(prev => prev.length === 1 ? [{ title: "", episodes: "" }] : prev.filter((_, i) => i !== idx)); }

  const [showLog, setShowLog] = useState(false);
  const [mounted, setMounted] = useState(false);
  // editKey = "date:index" of the session currently being edited
  const [editKey, setEditKey] = useState(null);
  // confirmDeleteKey = "date:index" waiting for delete confirmation
  const [confirmDeleteKey, setConfirmDeleteKey] = useState(null);

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(today());

  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,500;1,400&family=DM+Sans:wght@300;400&display=swap";
    document.head.appendChild(link);
    setMounted(true);
    return () => { document.head.removeChild(link); };
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
  }, [sessions]);

  const selectedSessions = sessions[selectedDate] || [];
  const selectedTotal = selectedSessions.reduce((s, x) => s + x.minutes, 0);
  const isToday = selectedDate === today();
  const todayTotal = (sessions[today()] || []).reduce((s, x) => s + x.minutes, 0);
  const weekTotal = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - i);
    return (sessions[d.toISOString().slice(0, 10)] || []).reduce((s, x) => s + x.minutes, 0);
  }).reduce((a, b) => a + b, 0);
  const monthTotal = (() => {
    const n = new Date();
    const prefix = `${n.getFullYear()}-${pad2(n.getMonth() + 1)}-`;
    return Object.entries(sessions)
      .filter(([k]) => k.startsWith(prefix))
      .reduce((sum, [, entries]) => sum + entries.reduce((s, x) => s + x.minutes, 0), 0);
  })();

  function addSession(dateKey) {
    const total = (parseInt(manualHr) || 0) * 60 + (parseInt(manualMin) || 0);
    if (!total || total <= 0) return;
    const entry = {
      minutes: total,
      titles: titles.filter(t => t.title.trim()),
      time: new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
    };
    setSessions(prev => ({ ...prev, [dateKey]: [...(prev[dateKey] || []), entry] }));
    setManualHr(""); setManualMin(""); setTitles([{ title: "", episodes: "" }]);
  }

  function deleteSession(date, idx) {
    setSessions(prev => {
      const updated = [...(prev[date] || [])];
      updated.splice(idx, 1);
      return { ...prev, [date]: updated };
    });
    setConfirmDeleteKey(null);
    setEditKey(null);
  }

  function saveEdit(date, idx, updated) {
    setSessions(prev => {
      const list = [...(prev[date] || [])];
      list[idx] = updated;
      return { ...prev, [date]: list };
    });
    setEditKey(null);
  }

  const { firstDay, daysInMonth } = getCalendarDays(calYear, calMonth);
  const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });

  function prevMonth() {
    if (calMonth === 0) { setCalYear(y => y - 1); setCalMonth(11); }
    else setCalMonth(m => m - 1);
  }
  function nextMonth() {
    if (calMonth === 11) { setCalYear(y => y + 1); setCalMonth(0); }
    else setCalMonth(m => m + 1);
  }

  function calDateKey(day) { return `${calYear}-${pad2(calMonth + 1)}-${pad2(day)}`; }
  function dayMinutes(day) { return (sessions[calDateKey(day)] || []).reduce((s, x) => s + x.minutes, 0); }

  const allDays = Object.entries(sessions).filter(([, v]) => v.length > 0).sort(([a], [b]) => b.localeCompare(a));

  const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

  function SessionRow({ s, date, idx, inCalendar }) {
    const key = `${date}:${idx}`;
    const isEditing = editKey === key;
    const isConfirmingDelete = confirmDeleteKey === key;

    if (isEditing) {
      return <EditRow session={s} onSave={updated => saveEdit(date, idx, updated)} onCancel={() => setEditKey(null)} />;
    }

    if (isConfirmingDelete) {
      return (
        <div style={{ padding: "10px 0", borderBottom: "1px solid #e2ddd6", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span style={{ fontSize: 13, color: "#6a6058", flex: 1 }}>Delete this session?</span>
          <button className="delete-confirm-btn" onClick={() => deleteSession(date, idx)}>Yes, delete</button>
          <button className="cancel-btn" onClick={() => setConfirmDeleteKey(null)}>Cancel</button>
        </div>
      );
    }

    return (
      <div className="session-item" style={inCalendar ? { borderColor: "#e2ddd6" } : {}}>
        <span className="session-min">{formatMinutes(s.minutes)}</span>
        <span className="session-time">{s.time}</span>
        <span className="session-note"><TitlesList titles={s.titles} /></span>
        <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
          <button className="edit-btn" onClick={() => { setEditKey(key); setConfirmDeleteKey(null); }}>Edit</button>
          <button className="del-btn" onClick={() => { setConfirmDeleteKey(key); setEditKey(null); }}>&times;</button>
        </div>
      </div>
    );
  }

  const css = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #f7f4ef; }
    .ororo-root {
      min-height: 100vh;
      background: #f7f4ef;
      font-family: 'DM Sans', sans-serif;
      font-weight: 300;
      color: #1a1714;
      transition: opacity 0.6s ease;
    }
    .header { padding: 44px 40px 0; max-width: 600px; margin: 0 auto; }
    .site-label { font-size: 11px; letter-spacing: 0.22em; color: #b0a89a; text-transform: uppercase; margin-bottom: 8px; }
    .main-title { font-family: 'Playfair Display', serif; font-size: 42px; font-weight: 400; letter-spacing: -0.02em; line-height: 1.1; color: #1a1714; }
    .main-title em { font-style: italic; color: #8a7f72; }
    .divider { height: 1px; background: #e2ddd6; max-width: 600px; margin: 28px auto 0; }
    .content { max-width: 600px; margin: 0 auto; padding: 0 40px 60px; }

    .today-block { padding: 40px 0 32px; border-bottom: 1px solid #e2ddd6; }
    .stats-row { display: flex; gap: 0; }
    .stat-cell { flex: 1; padding-right: 24px; }
    .stat-cell + .stat-cell { padding-left: 24px; padding-right: 0; border-left: 1px solid #e2ddd6; }
    .today-number { font-family: 'Playfair Display', serif; font-size: 52px; font-weight: 400; letter-spacing: -0.03em; line-height: 1; color: #1a1714; }
    .stat-number { font-family: 'Playfair Display', serif; font-size: 36px; font-weight: 400; letter-spacing: -0.02em; line-height: 1; color: #1a1714; }
    .stat-number.muted { color: #c8c0b4; }
    .today-label { font-size: 11px; color: #b0a89a; letter-spacing: 0.12em; text-transform: uppercase; margin-top: 6px; }
    .stat-label { font-size: 11px; color: #b0a89a; letter-spacing: 0.12em; text-transform: uppercase; margin-top: 6px; }

    .section-label { font-size: 11px; letter-spacing: 0.22em; color: #b0a89a; text-transform: uppercase; margin-bottom: 20px; }

    .log-section { padding: 32px 0 28px; border-bottom: 1px solid #e2ddd6; }
    .input-row { display: flex; gap: 10px; }
    .input-field {
      padding: 12px 16px; background: #efeae3; border: none; border-radius: 10px;
      color: #1a1714; font-size: 15px; font-family: 'DM Sans', sans-serif;
      font-weight: 300; outline: none; transition: background 0.2s;
    }
    .input-field:focus { background: #e8e2da; }
    .input-field::placeholder { color: #b0a89a; }
    .input-hr { width: 72px; }
    .input-min { width: 80px; }
    .input-title { flex: 1; }
    .input-eps { width: 72px; }

    .titles-block { margin-top: 14px; display: flex; flex-direction: column; gap: 8px; }
    .title-row { display: flex; gap: 8px; align-items: center; }
    .add-title-btn {
      background: none; border: 1.5px solid #c8c0b4; color: #8a7f72;
      border-radius: 8px; padding: 8px 14px; font-size: 13px;
      font-family: 'DM Sans', sans-serif; cursor: pointer; transition: all 0.2s;
      margin-top: 2px;
    }
    .add-title-btn:hover { border-color: #1a1714; color: #1a1714; }
    .remove-title-btn { background: none; border: none; color: #d4cec7; cursor: pointer; font-size: 18px; padding: 0 4px; flex-shrink: 0; transition: color 0.2s; }
    .remove-title-btn:hover { color: #c0392b; }

    .add-btn { background: #1a1714; border: none; color: #f7f4ef; padding: 12px 22px; border-radius: 10px; font-size: 14px; font-family: 'DM Sans', sans-serif; cursor: pointer; transition: opacity 0.2s; flex-shrink: 0; }
    .add-btn:hover { opacity: 0.8; }

    .save-btn { background: #1a1714; border: none; color: #f7f4ef; padding: 9px 20px; border-radius: 8px; font-size: 13px; font-family: 'DM Sans', sans-serif; cursor: pointer; transition: opacity 0.2s; }
    .save-btn:hover { opacity: 0.75; }
    .cancel-btn { background: none; border: 1.5px solid #c8c0b4; color: #8a7f72; padding: 8px 16px; border-radius: 8px; font-size: 13px; font-family: 'DM Sans', sans-serif; cursor: pointer; transition: all 0.2s; }
    .cancel-btn:hover { border-color: #8a7f72; color: #1a1714; }
    .edit-btn { background: none; border: 1.5px solid #d4cec7; color: #b0a89a; padding: 4px 12px; border-radius: 6px; font-size: 12px; font-family: 'DM Sans', sans-serif; cursor: pointer; transition: all 0.2s; }
    .edit-btn:hover { border-color: #1a1714; color: #1a1714; }
    .delete-confirm-btn { background: #c0392b; border: none; color: #fff; padding: 7px 14px; border-radius: 8px; font-size: 13px; font-family: 'DM Sans', sans-serif; cursor: pointer; transition: opacity 0.2s; }
    .delete-confirm-btn:hover { opacity: 0.85; }

    .session-list { margin-top: 14px; }
    .session-item { display: flex; align-items: center; gap: 10px; padding: 9px 0; border-bottom: 1px solid #ede8e1; font-size: 14px; }
    .session-min { font-family: 'Playfair Display', serif; font-size: 16px; color: #1a1714; min-width: 44px; flex-shrink: 0; }
    .session-time { color: #c8c0b4; font-size: 12px; flex-shrink: 0; }
    .session-note { flex: 1; color: #6a6058; }
    .del-btn { background: none; border: none; color: #d4cec7; cursor: pointer; font-size: 20px; line-height: 1; padding: 0 2px; transition: color 0.2s; flex-shrink: 0; }
    .del-btn:hover { color: #c0392b; }

    .cal-section { padding: 32px 0 28px; border-bottom: 1px solid #e2ddd6; }
    .cal-nav { display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px; }
    .cal-month-label { font-family: 'Playfair Display', serif; font-size: 18px; font-weight: 400; color: #1a1714; }
    .cal-nav-btn { background: none; border: none; cursor: pointer; color: #b0a89a; font-size: 18px; padding: 4px 10px; border-radius: 6px; transition: color 0.2s, background 0.2s; }
    .cal-nav-btn:hover { color: #1a1714; background: #efeae3; }
    .cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 3px; }
    .cal-dow { font-size: 10px; letter-spacing: 0.12em; color: #c8c0b4; text-align: center; padding-bottom: 8px; text-transform: uppercase; }
    .cal-day { aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; border-radius: 8px; cursor: pointer; transition: background 0.15s; gap: 2px; }
    .cal-day:hover { background: #efeae3; }
    .cal-day.selected { background: #1a1714 !important; }
    .cal-day.selected .cal-day-num { color: #f7f4ef; }
    .cal-day.selected .cal-day-dot { background: #f7f4ef; opacity: 0.6; }
    .cal-day.is-today .cal-day-num { color: #8a7f72; font-weight: 500; }
    .cal-day.empty { cursor: default; }
    .cal-day.empty:hover { background: none; }
    .cal-day-num { font-size: 13px; color: #1a1714; line-height: 1; }
    .cal-day-dot { width: 4px; height: 4px; border-radius: 50%; background: #8a7f72; }

    .selected-day-block { margin-top: 18px; padding: 16px 18px; background: #efeae3; border-radius: 12px; }
    .selected-day-title { font-family: 'Playfair Display', serif; font-size: 15px; color: #1a1714; margin-bottom: 4px; }
    .selected-day-total { font-size: 13px; color: #8a7f72; margin-bottom: 10px; }
    .selected-empty { font-size: 13px; color: #b0a89a; font-style: italic; }

    .history-toggle { background: none; border: none; padding: 28px 0 0; font-family: 'DM Sans', sans-serif; font-size: 13px; color: #b0a89a; cursor: pointer; letter-spacing: 0.1em; text-transform: uppercase; display: flex; align-items: center; gap: 8px; }
    .history-toggle:hover { color: #1a1714; }
    .history-day { padding: 20px 0 0; }
    .history-day-label { font-family: 'Playfair Display', serif; font-size: 17px; color: #1a1714; margin-bottom: 8px; display: flex; align-items: baseline; gap: 12px; }
    .history-day-total { font-family: 'DM Sans', sans-serif; font-size: 13px; font-weight: 300; color: #b0a89a; }
    .footer-note { margin-top: 48px; font-family: 'Playfair Display', serif; font-style: italic; font-size: 13px; color: #c8c0b4; text-align: center; }
  `;

  return (
    <>
      <style>{css}</style>
      <div className="ororo-root" style={{ opacity: mounted ? 1 : 0 }}>

        <div className="header">
          <div className="site-label">ororo.tv</div>
          <h1 className="main-title">Screen<br /><em>time</em></h1>
        </div>
        <div className="divider" />

        <div className="content">

          {/* STATS */}
          <div className="today-block">
            <div className="stats-row">
              <div className="stat-cell">
                <div className="today-number">{formatMinutes(todayTotal)}</div>
                <div className="today-label">Today</div>
              </div>
              <div className="stat-cell">
                <div className={`stat-number${weekTotal === 0 ? " muted" : ""}`}>{formatMinutes(weekTotal)}</div>
                <div className="stat-label">This week</div>
              </div>
              <div className="stat-cell">
                <div className={`stat-number${monthTotal === 0 ? " muted" : ""}`}>{formatMinutes(monthTotal)}</div>
                <div className="stat-label">This month</div>
              </div>
            </div>
          </div>

          {/* LOG FORM */}
          <div className="log-section">
            <div className="section-label">Log session</div>
            <div className="input-row">
              <input className="input-field input-hr" type="number" placeholder="hr" min="0" value={manualHr} onChange={e => setManualHr(e.target.value)} />
              <input className="input-field input-min" type="number" placeholder="min" min="0" max="59" value={manualMin} onChange={e => setManualMin(e.target.value)} />
              <button className="add-btn" onClick={() => addSession(selectedDate)}>Save</button>
            </div>
            <div className="titles-block">
              {titles.map((t, i) => (
                <div key={i} className="title-row">
                  <input className="input-field input-title" placeholder="Title (e.g. Dark, Severance\u2026)" value={t.title} onChange={e => updateTitle(i, "title", e.target.value)} onKeyDown={e => e.key === "Enter" && addSession(selectedDate)} />
                  <input className="input-field input-eps" type="number" placeholder="ep." min="1" value={t.episodes} onChange={e => updateTitle(i, "episodes", e.target.value)} />
                  <button className="remove-title-btn" onClick={() => removeTitle(i)}>&times;</button>
                </div>
              ))}
              <button className="add-title-btn" onClick={addTitleRow}>+ add another title</button>
            </div>
            {!isToday && <div style={{ marginTop: 10, fontSize: 12, color: "#b0a89a" }}>Saving to {niceDate(selectedDate)}</div>}
          </div>

          {/* CALENDAR */}
          <div className="cal-section">
            <div className="section-label">Calendar</div>
            <div className="cal-nav">
              <button className="cal-nav-btn" onClick={prevMonth}>&#8592;</button>
              <span className="cal-month-label">{monthLabel}</span>
              <button className="cal-nav-btn" onClick={nextMonth}>&#8594;</button>
            </div>
            <div className="cal-grid">
              {DAYS.map(d => <div key={d} className="cal-dow">{d}</div>)}
              {Array.from({ length: firstDay }).map((_, i) => <div key={`e${i}`} className="cal-day empty" />)}
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
                const dk = calDateKey(day);
                const mins = dayMinutes(day);
                const isTodayCell = dk === today();
                const isSelected = dk === selectedDate;
                return (
                  <div key={day} className={`cal-day${isSelected ? " selected" : ""}${isTodayCell ? " is-today" : ""}`} onClick={() => setSelectedDate(dk)}>
                    <span className="cal-day-num">{day}</span>
                    {mins > 0 && <div className="cal-day-dot" />}
                  </div>
                );
              })}
            </div>

            <div className="selected-day-block">
              <div className="selected-day-title">{niceDate(selectedDate)}</div>
              {selectedTotal > 0 ? (
                <>
                  <div className="selected-day-total">{formatMinutes(selectedTotal)} watched</div>
                  {selectedSessions.map((s, i) => (
                    <SessionRow key={i} s={s} date={selectedDate} idx={i} inCalendar={true} />
                  ))}
                </>
              ) : (
                <div className="selected-empty">Nothing logged.</div>
              )}
            </div>
          </div>

          {/* HISTORY */}
          <button className="history-toggle" onClick={() => setShowLog(x => !x)}>
            <span>{showLog ? "\u25b2" : "\u25bc"}</span> Full history
          </button>

          {showLog && (
            <div>
              {allDays.length === 0
                ? <p style={{ color: "#b0a89a", fontSize: 14, paddingTop: 16, fontStyle: "italic" }}>Nothing yet.</p>
                : allDays.map(([date, entries]) => (
                  <div key={date} className="history-day">
                    <div className="history-day-label">
                      {niceDate(date)}
                      <span className="history-day-total">{formatMinutes(entries.reduce((s, x) => s + x.minutes, 0))}</span>
                    </div>
                    {entries.map((s, i) => (
                      <SessionRow key={i} s={s} date={date} idx={i} inCalendar={false} />
                    ))}
                  </div>
                ))
              }
            </div>
          )}

          <div className="footer-note">awareness is the first step</div>
        </div>
      </div>
    </>
  );
}
