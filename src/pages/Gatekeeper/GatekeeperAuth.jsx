import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiShield, FiLock, FiMail, FiUser, FiHome, FiMapPin, FiArrowRight, FiArrowLeft, FiPhone } from 'react-icons/fi';
import { supabase } from '../../supabaseClient';

export const GatekeeperAuth = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('login'); // 'login' | 'register'
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Form Fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  // Building/Society Linking Fields (Fully dynamic inputs)
  const [customSocietyName, setCustomSocietyName] = useState('');
  const [customSocietyAddress, setCustomSocietyAddress] = useState('');
  const [customSocietyPhone, setCustomSocietyPhone] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { data, error: authErr } = await supabase.auth.signInWithPassword({ email, password });
      if (authErr) throw authErr;

      const user = data.user;
      const metadata = user.user_metadata || {};

      if (metadata.role !== 'gatekeeper') {
        // Sign out since they are not a gatekeeper
        await supabase.auth.signOut();
        throw new Error("Access Denied. This account is not registered as a Gatekeeper/Admin.");
      }

      // Fetch society details
      const { data: society } = await supabase
        .from('societies')
        .select('*')
        .eq('id', metadata.society_id)
        .single();

      if (!society) throw new Error("Linked building records could not be found.");

      // Save credentials in local storage
      localStorage.setItem('currentGatekeeperSocietyId', society.id);
      localStorage.setItem('currentGatekeeperSocietyName', society.name);
      localStorage.setItem('currentGatekeeperName', metadata.name || 'Security Station');
      localStorage.setItem('currentGatekeeperPhone', society.phone || '');
      localStorage.setItem('gatekeeperShiftStarted', 'true'); // Auto-start shift upon login

      navigate('/gatekeeper');
    } catch (err) {
      setError(err.message || "Failed to log in.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (!name || !email || !password || !customSocietyName || !customSocietyAddress || !customSocietyPhone) {
        throw new Error("All registration fields, including Building Name, Address, and Phone, are required.");
      }

      // Check if society already exists with this name (case-insensitive) to prevent duplication
      let societyId;
      const { data: existingSoc } = await supabase
        .from('societies')
        .select('id')
        .eq('name', customSocietyName.trim())
        .maybeSingle();

      if (existingSoc) {
        societyId = existingSoc.id;
      } else {
        // Insert new society
        const { data: newSoc, error: socErr } = await supabase
          .from('societies')
          .insert([{ 
            name: customSocietyName.trim(), 
            address: customSocietyAddress.trim(), 
            phone: customSocietyPhone.trim() 
          }])
          .select()
          .single();

        if (socErr) throw socErr;
        societyId = newSoc.id;
      }

      // Register the auth account with role metadata
      const { data: authData, error: authErr } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            role: 'gatekeeper',
            society_id: societyId,
            name: name
          }
        }
      });

      if (authErr) throw authErr;

      // Check if session exists (in case auto-confirm is enabled) or set credentials directly
      localStorage.setItem('currentGatekeeperSocietyId', societyId);
      localStorage.setItem('currentGatekeeperSocietyName', customSocietyName.trim());
      localStorage.setItem('currentGatekeeperName', name);
      localStorage.setItem('currentGatekeeperPhone', customSocietyPhone.trim());
      localStorage.setItem('gatekeeperShiftStarted', 'true');

      alert("Building Station successfully registered!");
      navigate('/gatekeeper');
    } catch (err) {
      setError(err.message || "Failed to register building.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container flex-center animate-slide-up" style={{ minHeight: '100vh', padding: '40px 20px', flexDirection: 'column', justifyContent: 'center' }}>
      
      {/* Smaller Centered Hexamad Logo Above Auth Card */}
      <img 
        src="/hexamad_logo.png" 
        alt="Hexamad Digital Logo" 
        style={{ height: '115px', width: 'auto', marginBottom: 24, objectFit: 'contain' }} 
      />

      <div className="auth-container card" style={{ padding: '32px 28px', maxWidth: '450px', border: '1px solid rgba(13, 42, 106, 0.08)', width: '100%' }}>
        
        {/* Back to SocioGate Switcher */}
        <button 
          onClick={() => navigate('/')} 
          style={{ 
            display: 'inline-flex', 
            alignItems: 'center', 
            gap: 6, 
            background: 'none', 
            border: 'none', 
            color: 'var(--text-muted)', 
            cursor: 'pointer', 
            fontSize: '0.85rem', 
            fontWeight: 700, 
            padding: 0, 
            marginBottom: 20,
            transition: 'var(--transition)'
          }}
          onMouseEnter={e => e.currentTarget.style.color = 'var(--primary-blue)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}
        >
          <FiArrowLeft size={16} /> Back to SocioGate Switcher
        </button>

        {/* Guard Station Header Logo */}
        <div className="text-center" style={{ marginBottom: 28 }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', backgroundColor: 'rgba(13, 42, 106, 0.05)', color: 'var(--primary-blue)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px auto' }}>
            <FiShield size={36} color="var(--primary-blue)" />
          </div>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--primary-blue)', margin: 0, letterSpacing: '-0.02em' }}>Gatekeeper Station</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: 4 }}>Security Station Auth & Building Registry</p>
        </div>

        {/* Tab Selectors */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, backgroundColor: '#f1f5f9', padding: 4, borderRadius: 10, marginBottom: 24 }}>
          <button
            onClick={() => { setActiveTab('login'); setError(''); }}
            style={{ padding: '10px 0', backgroundColor: activeTab === 'login' ? 'white' : 'transparent', color: activeTab === 'login' ? 'var(--primary-blue)' : 'var(--text-muted)', borderRadius: 8, fontSize: '0.85rem', boxShadow: activeTab === 'login' ? 'var(--shadow-sm)' : 'none' }}
          >
            Sign In
          </button>
          <button
            onClick={() => { setActiveTab('register'); setError(''); }}
            style={{ padding: '10px 0', backgroundColor: activeTab === 'register' ? 'white' : 'transparent', color: activeTab === 'register' ? 'var(--primary-blue)' : 'var(--text-muted)', borderRadius: 8, fontSize: '0.85rem', boxShadow: activeTab === 'register' ? 'var(--shadow-sm)' : 'none' }}
          >
            Register Building
          </button>
        </div>

        {error && (
          <div style={{ padding: 12, backgroundColor: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger-red)', borderRadius: 8, fontSize: '0.85rem', fontWeight: 600, marginBottom: 16, borderLeft: '3px solid var(--danger-red)' }}>
            ⚠️ {error}
          </div>
        )}

        {activeTab === 'login' ? (
          /* ================= SIGN IN FORM ================= */
          <form onSubmit={handleLogin}>
            <div className="input-group">
              <label className="input-label">Station Email</label>
              <div style={{ position: 'relative' }}>
                <FiMail size={18} color="#9ca3af" style={{ position: 'absolute', top: 18, left: 16, pointerEvents: 'none' }} />
                <input
                  type="email"
                  placeholder="Enter guard station email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  style={{ paddingLeft: 48 }}
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label className="input-label">Password</label>
              <div style={{ position: 'relative' }}>
                <FiLock size={18} color="#9ca3af" style={{ position: 'absolute', top: 18, left: 16, pointerEvents: 'none' }} />
                <input
                  type="password"
                  placeholder="Enter secure password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  style={{ paddingLeft: 48 }}
                  required
                />
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-green btn-large" style={{ marginTop: 12 }}>
              {loading ? 'Authenticating Station...' : '⚡ Enter Security Station'}
            </button>
          </form>
        ) : (
          /* ================= REGISTER BUILDING FORM ================= */
          <form onSubmit={handleRegister}>
            <div className="input-group">
              <label className="input-label">Watchman / Administrator Name</label>
              <div style={{ position: 'relative' }}>
                <FiUser size={18} color="#9ca3af" style={{ position: 'absolute', top: 18, left: 16, pointerEvents: 'none' }} />
                <input
                  type="text"
                  placeholder="E.g. Officer Smith"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  style={{ paddingLeft: 48 }}
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label className="input-label">Station Email</label>
              <div style={{ position: 'relative' }}>
                <FiMail size={18} color="#9ca3af" style={{ position: 'absolute', top: 18, left: 16, pointerEvents: 'none' }} />
                <input
                  type="email"
                  placeholder="E.g. main-gate@palms.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  style={{ paddingLeft: 48 }}
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label className="input-label">Security Station Password</label>
              <div style={{ position: 'relative' }}>
                <FiLock size={18} color="#9ca3af" style={{ position: 'absolute', top: 18, left: 16, pointerEvents: 'none' }} />
                <input
                  type="password"
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  style={{ paddingLeft: 48 }}
                  minLength="6"
                  required
                />
              </div>
            </div>

            <div className="animate-slide-up" style={{ backgroundColor: 'rgba(13, 42, 106, 0.03)', padding: 16, borderRadius: 10, marginBottom: 16, border: '1px dashed rgba(13, 42, 106, 0.15)' }}>
              <h4 style={{ fontSize: '0.85rem', color: 'var(--primary-blue)', fontWeight: 800, marginBottom: 12 }}>Register Building Details</h4>
              <div className="input-group">
                <label className="input-label">Building Name</label>
                <input
                  type="text"
                  placeholder="E.g. Prestige Palms Complex"
                  value={customSocietyName}
                  onChange={e => setCustomSocietyName(e.target.value)}
                  required
                />
              </div>
              <div className="input-group" style={{ marginBottom: 16 }}>
                <label className="input-label">Building Address</label>
                <div style={{ position: 'relative' }}>
                  <FiMapPin size={18} color="#9ca3af" style={{ position: 'absolute', top: 18, left: 16, pointerEvents: 'none' }} />
                  <input
                    type="text"
                    placeholder="E.g. Sector 5, Palm Avenue"
                    value={customSocietyAddress}
                    onChange={e => setCustomSocietyAddress(e.target.value)}
                    style={{ paddingLeft: 48 }}
                    required
                  />
                </div>
              </div>
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label">Gatekeeper / Station Phone Number</label>
                <div style={{ position: 'relative' }}>
                  <FiPhone size={18} color="#9ca3af" style={{ position: 'absolute', top: 18, left: 16, pointerEvents: 'none' }} />
                  <input
                    type="tel"
                    placeholder="E.g. +91 98765 43210"
                    value={customSocietyPhone}
                    onChange={e => setCustomSocietyPhone(e.target.value)}
                    style={{ paddingLeft: 48 }}
                    required
                  />
                </div>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-green btn-large" style={{ marginTop: 12 }}>
              {loading ? 'Creating Building Station...' : '💾 Register & Enter Station'}
            </button>
          </form>
        )}
      </div>

      {/* Sign-in / Registration Footer */}
      <div style={{ marginTop: 24, fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center' }}>
        © 2026 Hexamad Digital • Visitor Management CRM • v1.0
      </div>
    </div>
  );
};
