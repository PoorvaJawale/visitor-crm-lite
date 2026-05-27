import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiLogOut, FiClock, FiCheckCircle, FiHome, FiList, FiAlertTriangle, FiArrowLeft } from 'react-icons/fi';
import { supabase } from '../../supabaseClient';

export const ActiveVisitors = () => {
  const navigate = useNavigate();
  const [activeVisitors, setActiveVisitors] = useState([]);
  const activeSocietyId = localStorage.getItem('currentGatekeeperSocietyId');

  useEffect(() => {
    const fetchActive = async () => {
      if (!activeSocietyId) return;

      const { data: flatsData } = await supabase
        .from('flats')
        .select('flat_number')
        .eq('society_id', activeSocietyId);

      if (!flatsData || flatsData.length === 0) {
        setActiveVisitors([]);
        return;
      }

      const flatNumbers = flatsData.map(f => f.flat_number);

      const { data, error } = await supabase
        .from('visitors')
        .select('*')
        .eq('status', 'approved')
        .is('check_out_time', null)
        .in('flat_number', flatNumbers)
        .order('created_at', { ascending: false });

      if (data) {
        setActiveVisitors(data);
      }
    };

    fetchActive();
    const interval = setInterval(fetchActive, 5000);
    return () => clearInterval(interval);
  }, [activeSocietyId]);

  const handleCheckout = async (id) => {
    const { error } = await supabase
      .from('visitors')
      .update({ check_out_time: new Date().toISOString() })
      .eq('id', id);
    
    if (!error) {
      setActiveVisitors(prev => prev.filter(v => v.id !== id));
    } else {
      alert("Error checking out visitor");
    }
  };

  const getOverstayStatus = (visitor) => {
    if (visitor.purpose !== 'Delivery') return null;
    const now = new Date();
    const entry = new Date(visitor.created_at);
    const diff = (now - entry) / 1000 / 60;
    if (diff > 10) {
      return (
        <div style={{ color: 'var(--danger-red)', fontSize: '0.8rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 4, backgroundColor: 'rgba(239, 68, 68, 0.1)', padding: '4px 8px', borderRadius: '12px' }}>
          <FiAlertTriangle /> TIME'S UP! ({Math.floor(diff)} mins)
        </div>
      );
    }
    return null;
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
              <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800 }}>Active Inside</h1>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>Visitors currently inside</p>
            </div>
          </div>
          <img 
            src="/hexamad_logo.png" 
            alt="Hexamad Logo" 
            style={{ height: '24px', width: 'auto', objectFit: 'contain' }} 
          />
        </div>

        {activeVisitors.length === 0 ? (
          <div className="card text-center" style={{ padding: '40px 20px', backgroundColor: 'transparent', border: 'none', boxShadow: 'none' }}>
            <p style={{ color: 'var(--text-muted)' }}>No active visitors inside.</p>
          </div>
        ) : (
          <div className="grid-list">
            {activeVisitors.map(visitor => (
              <div key={visitor.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ flex: 1 }}>
                  <div className="flex-between" style={{ marginBottom: 4 }}>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>{visitor.name}</h3>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      In: {new Date(visitor.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: 12 }}>
                    Flat {visitor.flat_number} • {visitor.purpose}
                  </div>
                  <div className="flex-between">
                    {getOverstayStatus(visitor)}
                    <button 
                      onClick={() => handleCheckout(visitor.id)}
                      style={{ padding: '8px 16px', backgroundColor: 'var(--warning-yellow)', color: 'white', border: 'none', borderRadius: 8, fontWeight: 600, cursor: 'pointer', marginLeft: 'auto' }}
                    >
                      <FiLogOut style={{ marginRight: 6 }} /> Check Out
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        
        {/* Simple Professional Footer */}
        <div style={{ marginTop: 40, borderTop: '1px solid #f1f5f9', paddingTop: 16, paddingBottom: 16, fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center' }}>
          © 2026 Hexamad Digital
        </div>
      </div>

      <div className="bottom-nav">
        <div className="nav-item" onClick={() => navigate('/gatekeeper')}>
          <FiList />
          <span>Pending</span>
        </div>
        <div className="nav-item active">
          <FiLogOut />
          <span>Active</span>
        </div>
        <div className="nav-item" onClick={() => navigate('/gatekeeper/history')}>
          <FiClock />
          <span>History</span>
        </div>
      </div>
    </>
  );
};
