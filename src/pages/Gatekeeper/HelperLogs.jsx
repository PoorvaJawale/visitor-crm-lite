import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiUsers, FiClock, FiCheck, FiLogOut, FiHome } from 'react-icons/fi';
import { supabase } from '../../supabaseClient';

export const HelperLogs = () => {
  const navigate = useNavigate();
  const [helpers, setHelpers] = useState([]);
  const [attendance, setAttendance] = useState({});

  useEffect(() => {
    const fetchHelpers = async () => {
      const { data: helpersData } = await supabase.from('service_personnel').select('*');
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
    };
    fetchHelpers();
  }, []);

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
        <div className="flex-between header">
          <div>
            <h1>Staff Logs</h1>
            <p>Daily Helpers & Maid Attendance</p>
          </div>
        </div>

        <div className="grid-list">
          {helpers.map(helper => {
            const log = attendance[helper.id];
            const isCheckedIn = log && !log.check_out;
            const isCheckedOut = log && log.check_out;

            return (
              <div key={helper.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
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
            );
          })}
          {helpers.length === 0 && (
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', marginTop: 40 }}>No service personnel registered.</p>
          )}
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
