import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiCalendar, FiClock, FiCheck } from 'react-icons/fi';
import { supabase } from '../../supabaseClient';

export const HelperCalendar = () => {
  const navigate = useNavigate();
  const [helpers, setHelpers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newHelper, setNewHelper] = useState({ name: '', role: 'Maid', phone: '' });

  const resident = {
    flat: localStorage.getItem('currentResidentFlat'),
    name: localStorage.getItem('currentResidentName')
  };

  useEffect(() => {
    if (!resident.flat) {
      navigate('/resident');
      return;
    }
    fetchData();
  }, []);

  const fetchData = async () => {
    // 1. Fetch helpers assigned to this flat
    const { data: hData } = await supabase
      .from('service_personnel')
      .select('*')
      .eq('flat_number', resident.flat);
    
    if (hData) {
      setHelpers(hData);
      const helperIds = hData.map(h => h.id);
      
      // 2. Fetch last 7 days of logs for these helpers
      if (helperIds.length > 0) {
        const { data: lData } = await supabase
          .from('attendance_logs')
          .select('*')
          .in('personnel_id', helperIds)
          .order('date', { ascending: false })
          .limit(50);
        
        if (lData) setLogs(lData);
      }
    }
  };

  const handleAddHelper = async (e) => {
    e.preventDefault();
    if (!newHelper.name) return;

    const { error } = await supabase
      .from('service_personnel')
      .insert([{
        name: newHelper.name,
        role: newHelper.role,
        phone: newHelper.phone,
        flat_number: resident.flat
      }]);

    if (!error) {
      setShowAdd(false);
      setNewHelper({ name: '', role: 'Maid', phone: '' });
      fetchData();
    } else {
      alert("Failed to add staff member.");
    }
  };

  const formatTime = (isoString) => {
    if (!isoString) return '--:--';
    return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  };

  if (!resident.flat) return null;

  return (
    <div className="container animate-slide-up">
      <div className="header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: 16, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <button onClick={() => navigate('/resident/dash')} style={{ background: 'transparent', border: 'none', padding: 0, color: 'var(--text-main)', cursor: 'pointer' }}>
            <FiArrowLeft size={24} />
          </button>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800 }}>Staff Attendance</h1>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>Daily Helpers & Maids</p>
          </div>
        </div>
        <img 
          src="/hexamad_logo.png" 
          alt="Hexamad Logo" 
          style={{ height: '36px', width: 'auto', objectFit: 'contain' }} 
        />
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <button className="btn-green" style={{ padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9rem', borderRadius: 20 }} onClick={() => setShowAdd(!showAdd)}>
          + Add Staff
        </button>
      </div>

      {showAdd && (
        <div className="card" style={{ marginBottom: 24, border: '2px solid var(--primary-blue)' }}>
          <h3 style={{ marginTop: 0, marginBottom: 16 }}>Register New Staff</h3>
          <form onSubmit={handleAddHelper}>
            <div className="input-group">
              <label className="input-label">Full Name</label>
              <input type="text" placeholder="e.g. Ramesh Kumar" value={newHelper.name} onChange={e => setNewHelper({...newHelper, name: e.target.value})} required />
            </div>
            <div className="input-group">
              <label className="input-label">Role</label>
              <select value={newHelper.role} onChange={e => setNewHelper({...newHelper, role: e.target.value})}>
                <option>Maid</option>
                <option>Driver</option>
                <option>Cook</option>
                <option>Nanny</option>
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">Phone Number (Optional)</label>
              <input type="tel" placeholder="10-digit number" value={newHelper.phone} onChange={e => setNewHelper({...newHelper, phone: e.target.value})} />
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <button type="submit" className="btn-green" style={{ flex: 1, padding: 12 }}>Save Staff</button>
              <button type="button" onClick={() => setShowAdd(false)} className="btn-outline" style={{ flex: 1, padding: 12 }}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div style={{ marginBottom: 24, display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 8 }}>
        {helpers.map(h => (
          <div key={h.id} style={{ padding: '8px 16px', backgroundColor: 'var(--primary-blue)', color: 'white', borderRadius: 20, fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
            {h.name} ({h.role})
          </div>
        ))}
        {helpers.length === 0 && <p style={{ color: 'var(--text-muted)' }}>No service personnel registered.</p>}
      </div>

      <h3 style={{ marginBottom: 16, color: 'var(--text-muted)', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 8 }}>
        <FiCalendar /> Recent Logs
      </h3>

      <div className="grid-list">
        {logs.map(log => {
          const helper = helpers.find(h => h.id === log.personnel_id);
          if (!helper) return null;

          return (
            <div key={log.id} className="card" style={{ padding: 16 }}>
              <div className="flex-between" style={{ marginBottom: 12, paddingBottom: 12, borderBottom: '1px solid #f3f4f6' }}>
                <div style={{ fontWeight: 600, fontSize: '1.05rem' }}>{formatDate(log.date)}</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', backgroundColor: '#f3f4f6', padding: '4px 10px', borderRadius: 12 }}>
                  {helper.name}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 24 }}>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 4 }}>Check In</div>
                  <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <FiCheck color="var(--success-green)" /> {formatTime(log.check_in)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 4 }}>Check Out</div>
                  <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                    {log.check_out ? (
                      <><FiCheck color="var(--primary-orange)" /> {formatTime(log.check_out)}</>
                    ) : (
                      <><FiClock color="#9ca3af" /> Pending</>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {logs.length === 0 && helpers.length > 0 && (
          <div className="card text-center" style={{ padding: '40px 20px', border: 'none', boxShadow: 'none' }}>
            <p style={{ color: 'var(--text-muted)' }}>No recent attendance logs.</p>
          </div>
        )}
      </div>
      
      {/* Simple Professional Footer */}
      <div style={{ marginTop: 40, borderTop: '1px solid #f1f5f9', paddingTop: 16, paddingBottom: 16, fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center' }}>
        © 2026 Hexamad Digital
      </div>
    </div>
  );
};
