import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiHome, FiList, FiClock, FiSearch, FiPhoneCall, FiArrowLeft } from 'react-icons/fi';
import { supabase } from '../../supabaseClient';

export const FlatsDirectory = () => {
  const navigate = useNavigate();
  const [flats, setFlats] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const activeSocietyId = localStorage.getItem('currentGatekeeperSocietyId');

  useEffect(() => {
    const fetchFlats = async () => {
      if (!activeSocietyId) return;

      const { data, error } = await supabase
        .from('flats')
        .select('*, flat_members(*)')
        .eq('society_id', activeSocietyId)
        .order('flat_number', { ascending: true });

      if (data) {
        setFlats(data);
      }
    };

    fetchFlats();

    // Constant explicit sync to fix disabled Postgres Publication bug in Supabase
    const interval = setInterval(fetchFlats, 3000);
    return () => clearInterval(interval);
  }, [activeSocietyId]);

  const filtered = flats.filter(f => {
    const flatNumMatch = f.flat_number.toLowerCase().includes(searchTerm.toLowerCase());
    const memberNameMatch = f.flat_members && f.flat_members.some(m => m.name.toLowerCase().includes(searchTerm.toLowerCase()));
    return flatNumMatch || memberNameMatch;
  });

  return (
    <>
      <div className="container animate-slide-up">
        <div className="flex-between header" style={{ alignItems: 'center', display: 'flex' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button 
              onClick={() => navigate('/gatekeeper')} 
              style={{ background: 'transparent', border: 'none', color: 'var(--text-main)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '8px 0' }}
              title="Back to Dashboard"
            >
              <FiArrowLeft size={24} />
            </button>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.8rem' }}>Directory</h1>
              <p style={{ margin: 0 }}>All Flats & Residents</p>
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: '16px', display: 'flex', gap: 12, marginBottom: 24 }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <FiSearch size={18} color="#9ca3af" style={{ position: 'absolute', top: 14, left: 14 }} />
            <input 
              type="text" 
              placeholder="Search by Flat or Name..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ padding: '12px 12px 12px 40px', margin: 0, fontSize: '0.9rem' }}
            />
          </div>
        </div>

        <div className="grid-list">
          {filtered.map(flat => (
            <div key={flat.id} className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: 'rgba(13, 42, 106, 0.05)', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                  <FiHome size={24} color="var(--primary-blue)" />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>{flat.flat_number}</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '4px 0 0 0', fontWeight: 500 }}>
                    {flat.flat_members && flat.flat_members.length > 0 
                      ? flat.flat_members.map(m => `${m.name} (${m.role})${m.phone ? ` 📞 ${m.phone}` : ''}`).join(', ') 
                      : 'Vacant Flat'}
                  </p>
                </div>
              </div>
              
              <div style={{ display: 'flex', gap: '8px' }}>
                <button 
                  onClick={() => {
                    const firstMember = flat.flat_members?.[0];
                    if (firstMember && firstMember.phone) {
                      window.location.href = `tel:${firstMember.phone}`;
                    } else if (window.startWebRTCCall) {
                      window.startWebRTCCall(flat.flat_number);
                    } else {
                      alert("Resident mobile number is not registered yet.");
                    }
                  }}
                  style={{
                    backgroundColor: 'var(--success-green)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    width: '32px',
                    height: '32px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <FiPhoneCall size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Navbar Moved Outside */}
      <div className="bottom-nav">
        <div className="nav-item" onClick={() => navigate('/gatekeeper')}>
          <FiList />
          <span>Pending</span>
        </div>
        <div className="nav-item active">
          <FiHome />
          <span>Directory</span>
        </div>
        <div className="nav-item" onClick={() => navigate('/gatekeeper/history')}>
          <FiClock />
          <span>History</span>
        </div>
      </div>
    </>
  );
};
