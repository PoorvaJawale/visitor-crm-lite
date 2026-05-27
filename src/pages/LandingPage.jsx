import React from 'react';
import { useNavigate } from 'react-router-dom';
import { FiHome, FiShield, FiCheckCircle, FiClock, FiActivity, FiArrowRight } from 'react-icons/fi';

export const LandingPage = () => {
  const navigate = useNavigate();

  return (
    <div className="container flex-center animate-slide-up" style={{ minHeight: '100vh', padding: '40px 20px', justifyContent: 'center' }}>
      
      {/* Branding Header Area */}
      <div className="text-center" style={{ marginBottom: 30, maxWidth: '640px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <img 
          src="/hexamad_logo.png" 
          alt="Hexamad Digital Logo" 
          style={{ height: '170px', width: 'auto', marginBottom: 24, objectFit: 'contain' }} 
        />
        
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 16px', backgroundColor: 'rgba(13, 42, 106, 0.05)', borderRadius: 20, color: 'var(--primary-blue)', fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 16 }}>
          <FiActivity size={14} /> Smart Entrance CRM System
        </div>
        
        {/* SocioGate Sleek Title */}
        <h1 style={{ 
          fontSize: '3.2rem', 
          fontWeight: 900, 
          letterSpacing: '-0.03em', 
          margin: 0,
          background: 'linear-gradient(135deg, var(--primary-blue) 0%, var(--primary-orange) 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>
          SocioGate
        </h1>
        <p style={{ fontSize: '1.2rem', color: 'var(--text-main)', fontWeight: 600, marginTop: 8 }}>
          Smart Society Entry & Security Management
        </p>
        <p style={{ fontSize: '0.95rem', color: 'var(--text-muted)', lineHeight: 1.5, marginTop: 8, maxWidth: '540px', margin: '8px auto 0 auto' }}>
          Connect residents with gate watchmen instantly. Register entries, pre-approve guests, track parcels, and raise panic alarms in real-time.
        </p>
      </div>

      {/* Responsive Swapper Grid */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', 
        gap: 24, 
        width: '100%', 
        maxWidth: '820px',
        marginBottom: 40 
      }}>
        
        {/* Card 1: Resident Portal */}
        <div className="card" style={{ 
          display: 'flex', 
          flexDirection: 'column', 
          justifyContent: 'space-between',
          padding: '32px 24px', 
          border: '1px solid rgba(13, 42, 106, 0.08)',
          backgroundColor: 'white',
          borderRadius: 16,
          boxShadow: 'var(--shadow-sm)'
        }}>
          <div>
            {/* Header / Icon */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
              <div style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: 'rgba(13, 42, 106, 0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-blue)' }}>
                <FiHome size={24} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--primary-blue)', margin: 0 }}>Resident Portal</h3>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Homeowner & Tenant Access</span>
              </div>
            </div>
            
            {/* Features list */}
            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 28px 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <li style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', color: 'var(--text-main)', fontWeight: 500 }}>
                <FiCheckCircle color="var(--success-green)" size={16} /> Link multiple society flat profiles
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', color: 'var(--text-main)', fontWeight: 500 }}>
                <FiCheckCircle color="var(--success-green)" size={16} /> Pre-approve guests, cabs, & helpers
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', color: 'var(--text-main)', fontWeight: 500 }}>
                <FiCheckCircle color="var(--success-green)" size={16} /> Generate OTPs for watchman parcel holds
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', color: 'var(--text-main)', fontWeight: 500 }}>
                <FiCheckCircle color="var(--success-green)" size={16} /> Register vehicles & check notices
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', color: 'var(--text-main)', fontWeight: 500 }}>
                <FiCheckCircle color="var(--success-green)" size={16} /> SOS panic trigger directly to the guard
              </li>
            </ul>
          </div>

          <button 
            onClick={() => navigate('/resident')}
            className="btn-green btn-large" 
            style={{ borderRadius: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '14px', fontSize: '0.95rem' }}
          >
            🏠 Enter Resident Portal <FiArrowRight />
          </button>
        </div>

        {/* Card 2: Gatekeeper Portal */}
        <div className="card" style={{ 
          display: 'flex', 
          flexDirection: 'column', 
          justifyContent: 'space-between',
          padding: '32px 24px', 
          border: '1px solid rgba(243, 112, 33, 0.08)',
          backgroundColor: 'white',
          borderRadius: 16,
          boxShadow: 'var(--shadow-sm)'
        }}>
          <div>
            {/* Header / Icon */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
              <div style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: 'rgba(243, 112, 33, 0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-orange)' }}>
                <FiShield size={24} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--primary-orange)', margin: 0 }}>Gatekeeper Portal</h3>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Security Guard & Watchman Station</span>
              </div>
            </div>
            
            {/* Features list */}
            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 28px 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <li style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', color: 'var(--text-main)', fontWeight: 500 }}>
                <FiCheckCircle color="var(--primary-orange)" size={16} /> Register live arrivals with visitor photo
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', color: 'var(--text-main)', fontWeight: 500 }}>
                <FiCheckCircle color="var(--primary-orange)" size={16} /> Scan matching resident pre-approvals
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', color: 'var(--text-main)', fontWeight: 500 }}>
                <FiCheckCircle color="var(--primary-orange)" size={16} /> Verify parcel OTPs to close out holds
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', color: 'var(--text-main)', fontWeight: 500 }}>
                <FiCheckCircle color="var(--primary-orange)" size={16} /> Log staff attendance & vehicle plates
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', color: 'var(--text-main)', fontWeight: 500 }}>
                <FiCheckCircle color="var(--primary-orange)" size={16} /> Flashing alert sirens for active SOS signals
              </li>
            </ul>
          </div>

          <button 
            onClick={() => {
              if (localStorage.getItem('currentGatekeeperSocietyId')) {
                navigate('/gatekeeper');
              } else {
                navigate('/gatekeeper/auth');
              }
            }}
            className="btn-large" 
            style={{ backgroundColor: 'var(--primary-blue)', color: 'white', borderRadius: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '14px', fontSize: '0.95rem', boxShadow: '0 4px 14px rgba(13,42,106,0.15)' }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'var(--primary-blue)';
              e.currentTarget.style.boxShadow = '0 8px 24px rgba(13,42,106,0.3)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'var(--primary-blue)';
              e.currentTarget.style.boxShadow = '0 4px 14px rgba(13,42,106,0.15)';
            }}
          >
            👮‍♂️ Enter Gatekeeper Portal <FiArrowRight />
          </button>
        </div>

      </div>

      {/* Footer Branding Badge */}
      <div className="text-center" style={{ 
        marginTop: 20, 
        paddingTop: 24, 
        borderTop: '1px solid rgba(13, 42, 106, 0.08)', 
        width: '100%', 
        maxWidth: '820px',
        fontSize: '0.8rem', 
        color: 'var(--text-muted)', 
        fontWeight: 500,
        lineHeight: 1.6
      }}>
        <div><strong>© 2026 Hexamad Digital.</strong> All rights reserved.</div>
        <div style={{ fontSize: '0.75rem', marginTop: 4, opacity: 0.85 }}>Visitor Management CRM • Demo v1.0</div>
        <div style={{ fontSize: '0.75rem', marginTop: 4, color: 'var(--primary-orange)', fontWeight: 700 }}>Designed & Developed by Poorva Jawale, Hexamad Digital</div>
      </div>

    </div>
  );
};
