import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiTruck, FiClock, FiSearch, FiHome, FiCheck, FiArrowLeft } from 'react-icons/fi';
import { supabase } from '../../supabaseClient';

export const VehicleLogs = () => {
  const navigate = useNavigate();
  const [vehicles, setVehicles] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeLogs, setActiveLogs] = useState({});
  const activeSocietyId = localStorage.getItem('currentGatekeeperSocietyId');

  useEffect(() => {
    const fetchVehiclesAndLogs = async () => {
      if (!activeSocietyId) return;

      const { data: flatsData } = await supabase
        .from('flats')
        .select('flat_number')
        .eq('society_id', activeSocietyId);

      if (!flatsData || flatsData.length === 0) {
        setVehicles([]);
        return;
      }

      const flatNumbers = flatsData.map(f => f.flat_number);

      const { data: vData } = await supabase
        .from('vehicles')
        .select('*')
        .in('flat_number', flatNumbers);

      if (vData) setVehicles(vData);

      const { data: lData } = await supabase
        .from('vehicle_logs')
        .select('*')
        .is('check_out', null); // Currently inside
      
      if (lData) {
        const logsMap = {};
        lData.forEach(log => logsMap[log.vehicle_number] = log);
        setActiveLogs(logsMap);
      }
    };
    fetchVehiclesAndLogs();
  }, [activeSocietyId]);

  const handleCheckIn = async (vehicle_number) => {
    const { data } = await supabase
      .from('vehicle_logs')
      .insert([{ vehicle_number }])
      .select();
    if (data && data.length > 0) {
      setActiveLogs(prev => ({ ...prev, [vehicle_number]: data[0] }));
    }
  };

  const handleCheckOut = async (vehicle_number, logId) => {
    const { data } = await supabase
      .from('vehicle_logs')
      .update({ check_out: new Date().toISOString() })
      .eq('id', logId)
      .select();
    if (data && data.length > 0) {
      setActiveLogs(prev => {
        const next = { ...prev };
        delete next[vehicle_number];
        return next;
      });
    }
  };

  const filtered = vehicles.filter(v => 
    v.vehicle_number.toLowerCase().includes(searchTerm.toLowerCase()) || 
    v.flat_number.toLowerCase().includes(searchTerm.toLowerCase())
  );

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
              <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800 }}>Vehicles</h1>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>Registered Vehicle Tracking</p>
            </div>
          </div>
          <img 
            src="/hexamad_logo.png" 
            alt="Hexamad Logo" 
            style={{ height: '24px', width: 'auto', objectFit: 'contain' }} 
          />
        </div>

        <div className="card" style={{ padding: '16px', display: 'flex', gap: 12, marginBottom: 24 }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <FiSearch size={18} color="#9ca3af" style={{ position: 'absolute', top: 14, left: 14 }} />
            <input 
              type="text" 
              placeholder="Search Plate or Flat..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ padding: '12px 12px 12px 40px', margin: 0, fontSize: '0.9rem' }}
            />
          </div>
        </div>

        <div className="grid-list">
          {filtered.map(vehicle => {
            const activeLog = activeLogs[vehicle.vehicle_number];

            return (
              <div key={vehicle.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ width: 48, height: 48, borderRadius: 8, backgroundColor: 'rgba(243, 112, 33, 0.15)', display: 'flex', justifyContent: 'center', alignItems: 'center', color: 'var(--primary-orange)' }}>
                  <FiTruck size={24} />
                </div>
                <div style={{ flex: 1 }}>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 700, margin: '0 0 4px', letterSpacing: '0.05em' }}>{vehicle.vehicle_number}</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>
                    {vehicle.type} • Flat {vehicle.flat_number} {vehicle.parking_number ? `• Spot: ${vehicle.parking_number}` : ''}
                  </p>
                </div>
                <div>
                  {!activeLog ? (
                    <button onClick={() => handleCheckIn(vehicle.vehicle_number)} className="btn-green" style={{ padding: '8px 16px', borderRadius: 8 }}>
                      Entry
                    </button>
                  ) : (
                    <button onClick={() => handleCheckOut(vehicle.vehicle_number, activeLog.id)} style={{ padding: '8px 16px', backgroundColor: 'var(--warning-yellow)', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
                      Exit
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', marginTop: 40 }}>No vehicles found.</p>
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
          <FiTruck />
          <span>Vehicles</span>
        </div>
        <div className="nav-item" onClick={() => navigate('/gatekeeper/flats')}>
          <FiHome />
          <span>Directory</span>
        </div>
      </div>
    </>
  );
};
