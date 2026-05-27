import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiUsers, FiClock, FiCheck, FiLogOut, FiHome, FiArrowLeft } from 'react-icons/fi';
import { supabase } from '../../supabaseClient';

export const HelperLogs = () => {
  const navigate = useNavigate();
  const [helpers, setHelpers] = useState([]);
  const [attendance, setAttendance] = useState({});
  const [historicalLogs, setHistoricalLogs] = useState([]);
  const activeSocietyId = localStorage.getItem('currentGatekeeperSocietyId');

  useEffect(() => {
    const fetchHelpers = async () => {
      if (!activeSocietyId) return;

      const { data: flatsData } = await supabase
        .from('flats')
        .select('flat_number')
        .eq('society_id', activeSocietyId);

      if (!flatsData || flatsData.length === 0) {
        setHelpers([]);
        return;
      }

      const flatNumbers = flatsData.map(f => f.flat_number);

      const { data: helpersData } = await supabase
        .from('service_personnel')
        .select('*')
        .in('flat_number', flatNumbers);

      if (helpersData) {
        setHelpers(helpersData);
      }

      // Fetch today's attendance to know who is checked in
      const today = new Date().toISOString().split('T')[0];
      const { data: attData } = await supabase
        .from('attendance_logs')
        .select('*')
        .eq('date', today);
      
      if (attData) {
        const attMap = {};
        attData.forEach(log => {
          attMap[log.personnel_id] = log;
        });
        setAttendance(attMap);
      }

      // Fetch last 7 days of logs for the calendar dots
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      const { data: histData } = await supabase
        .from('attendance_logs')
        .select('*')
        .gte('date', sevenDaysAgo.toISOString().split('T')[0]);
      
      if (histData) {
        setHistoricalLogs(histData);
      }
    };
    fetchHelpers();
  }, [activeSocietyId]);

  const handleCheckIn = async (personnelId) => {
    const { data, error } = await supabase
      .from('attendance_logs')
      .insert([{ personnel_id: personnelId }])
      .select();
      
    if (data && data.length > 0) {
      setAttendance(prev => ({ ...prev, [personnelId]: data[0] }));
    }
  };

  const handleCheckOut = async (personnelId, logId) => {
    const { data, error } = await supabase
      .from('attendance_logs')
      .update({ check_out: new Date().toISOString() })
      .eq('id', logId)
      .select();

    if (data && data.length > 0) {
      setAttendance(prev => ({ ...prev, [personnelId]: data[0] }));
    }
  };

  return (
    <>
      <div className="container animate-slide-up">
        <div className="flex-between header" style={{ alignItems: 'center', display: 'flex', borderBottom: '1px solid #f1f5f9', paddingBottom: 16, marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button 
              onClick={() => navigate('/gatekeeper')} 
              style={{ background: 'transparent', border: 'none', color: 'var(--text-main)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '8px 0' }}
              title="Back to Dashboard"
            >
              <FiArrowLeft size={24} />
            </button>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800 }}>Staff Logs</h1>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>Daily Helpers & Maid Attendance</p>
            </div>
          </div>
          <img 
            src="/hexamad_logo.png" 
            alt="Hexamad Logo" 
            style={{ height: '36px', width: 'auto', objectFit: 'contain' }} 
          />
        </div>

        <div className="grid-list">
          {helpers.map(helper => {
            const log = attendance[helper.id];
            const isCheckedIn = log && !log.check_out;
            const isCheckedOut = log && log.check_out;

            return (
              <div key={helper.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: 'var(--primary-blue)', display: 'flex', justifyContent: 'center', alignItems: 'center', color: 'white' }}>
                    <FiUsers size={24} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 600, margin: '0 0 4px' }}>{helper.name}</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>
                      {helper.role} • Flat {helper.flat_number}
                    </p>
                  </div>
                  <div>
                    {!log && (
                      <button onClick={() => handleCheckIn(helper.id)} className="btn-green" style={{ padding: '8px 16px', borderRadius: 8 }}>
                        Check In
                      </button>
                    )}
                    {isCheckedIn && (
                      <button onClick={() => handleCheckOut(helper.id, log.id)} style={{ padding: '8px 16px', backgroundColor: 'var(--warning-yellow)', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
                        Check Out
                      </button>
                    )}
                    {isCheckedOut && (
                      <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                        <FiCheck color="var(--success-green)" /> Done
                      </span>
                    )}
                  </div>
                </div>

                {/* 7-Day Calendar Dots */}
                <div style={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center', gap: 6, marginTop: 8, paddingTop: 12, borderTop: '1px solid #f3f4f6' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginRight: 4 }}>Past 7 Days:</span>
                  {[...Array(7)].map((_, i) => {
                    const d = new Date();
                    d.setDate(d.getDate() - (6 - i));
                    const dateStr = d.toISOString().split('T')[0];
                    const wasPresent = historicalLogs.some(l => l.personnel_id === helper.id && l.date === dateStr);
                    return (
                      <div 
                        key={i} 
                        title={dateStr}
                        style={{
                          width: 12, 
                          height: 12, 
                          borderRadius: 6, 
                          backgroundColor: wasPresent ? 'var(--success-green)' : 'var(--danger-red)',
                          opacity: wasPresent ? 1 : 0.4
                        }} 
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
          {helpers.length === 0 && (
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', marginTop: 40 }}>No service personnel registered.</p>
          )}
        </div>
        
        {/* Simple Professional Footer */}
        <div style={{ marginTop: 40, borderTop: '1px solid #f1f5f9', paddingTop: 16, paddingBottom: 16, fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center' }}>
          © 2026 Hexamad Digital
        </div>
      </div>

      <div className="bottom-nav">
        <div className="nav-item" onClick={() => navigate('/gatekeeper')}>
          <FiClock />
          <span>Pending</span>
        </div>
        <div className="nav-item active">
          <FiUsers />
          <span>Staff</span>
        </div>
        <div className="nav-item" onClick={() => navigate('/gatekeeper/flats')}>
          <FiHome />
          <span>Directory</span>
        </div>
      </div>
    </>
  );
};
