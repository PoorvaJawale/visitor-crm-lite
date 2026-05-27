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
              <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800 }}>Directory</h1>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>All Flats & Residents</p>
            </div>
          </div>
          <img 
            src="/hexamad_logo.png" 
            alt="Hexamad Logo" 
            style={{ height: '36px', width: 'auto', objectFit: 'contain' }} 
          />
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
              <div style={{ width: '100%' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 8 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: 'rgba(13, 42, 106, 0.05)', display: 'flex', justifyContent: 'center', alignItems: 'center', flexShrink: 0 }}>
                    <FiHome size={20} color="var(--primary-blue)" />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: 'var(--text-main)' }}>Flat {flat.flat_number}</h3>
                  </div>
                </div>
                
                {flat.flat_members && flat.flat_members.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%', paddingLeft: 4 }}>
                    {flat.flat_members.map(m => (
                      <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.85rem', flexWrap: 'wrap', gap: 6, borderBottom: '1px solid #f1f5f9', paddingBottom: 6 }}>
                        <div>
                          <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>{m.name}</span>
                          <span style={{ marginLeft: 6, color: 'var(--text-muted)', fontSize: '0.75rem' }}>({m.role})</span>
                        </div>
                        {m.phone ? (
                          <span style={{ padding: '4px 8px', backgroundColor: 'rgba(13, 42, 106, 0.06)', borderRadius: 6, fontWeight: 700, color: 'var(--primary-blue)', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 4 }}>
                            📞 {m.phone}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', fontStyle: 'italic' }}>No phone registered</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ margin: '4px 0 0 4px', fontSize: '0.85rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>Vacant Flat</p>
                )}
              </div>
            </div>
          ))}
        </div>
        
        {/* Simple Professional Footer */}
        <div style={{ marginTop: 40, borderTop: '1px solid #f1f5f9', paddingTop: 16, paddingBottom: 16, fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center' }}>
          © 2026 Hexamad Digital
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
