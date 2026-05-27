import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiHome, FiUser, FiArrowRight, FiTag, FiMail, FiLock, FiGlobe, FiAlertCircle, FiArrowLeft, FiPhone } from 'react-icons/fi';
import { supabase, getFlatNumberVariants } from '../../supabaseClient';

export const ResidentAuth = () => {
  const navigate = useNavigate();
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'signup' | 'forgot'
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Form Fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  
  // Property Linkage Fields (Used during Sign Up or if logged-in user has no properties)
  const [customSocietyName, setCustomSocietyName] = useState('');
  const [flatNumber, setFlatNumber] = useState('');
  const [occupancyRole, setOccupancyRole] = useState('member'); // 'owner' | 'tenant' | 'family_member'
  const [occupancyStatus, setOccupancyStatus] = useState('Occupied'); // 'Occupied' | 'Vacant' | 'Rented' | 'Under Maintenance'
  const [needsPropertyLink, setNeedsPropertyLink] = useState(false);
  const [tempUserId, setTempUserId] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    // Check if already logged in and has active flat
    const checkSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          // Double check if they have properties linked
          const { data: members, error } = await supabase
            .from('flat_members')
            .select('*, flats(*, societies(*))')
            .eq('user_id', session.user.id);
          
          if (members && members.length > 0) {
            // Set first property as active if not set already
            if (!localStorage.getItem('currentResidentFlat')) {
              const first = members[0];
              localStorage.setItem('currentResidentFlat', first.flats.flat_number);
              localStorage.setItem('currentResidentName', first.name);
              localStorage.setItem('currentResidentFlatId', first.flat_id);
              localStorage.setItem('currentResidentSocietyId', first.flats.society_id);
              localStorage.setItem('currentResidentSocietyName', first.flats.societies.name);
              localStorage.setItem('currentResidentRole', first.role);
              localStorage.setItem('currentResidentPhone', first.phone || '');
            }
            navigate('/resident/dash', { replace: true });
            return;
          } else {
            setTempUserId(session.user.id);
            setNeedsPropertyLink(true);
          }
        }
      } catch (err) {
        console.error("Session check failed", err);
      } finally {
        setCheckingSession(false);
      }
    };
    checkSession();
  }, [navigate]);

  const handleSignOut = async () => {
    setIsSubmitting(true);
    try {
      await supabase.auth.signOut();
      localStorage.clear();
      setTempUserId(null);
      setNeedsPropertyLink(false);
      setAuthMode('login');
      setEmail('');
      setPassword('');
      setFullName('');
      setPhone('');
      setCustomSocietyName('');
      setFlatNumber('');
      setErrorMessage('');
      setSuccessMessage('');
    } catch (err) {
      console.error("Sign out failed", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAuthentication = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setIsSubmitting(true);

    try {
      if (authMode === 'login') {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;

        // Fetch property details
        const { data: members, error: memberErr } = await supabase
          .from('flat_members')
          .select('*, flats(*, societies(*))')
          .eq('user_id', data.user.id);

        if (memberErr) throw memberErr;

        if (members && members.length > 0) {
          const first = members[0];
          localStorage.setItem('currentResidentFlat', first.flats.flat_number);
          localStorage.setItem('currentResidentName', first.name);
          localStorage.setItem('currentResidentFlatId', first.flat_id);
          localStorage.setItem('currentResidentSocietyId', first.flats.society_id);
          localStorage.setItem('currentResidentSocietyName', first.flats.societies.name);
          localStorage.setItem('currentResidentRole', first.role);
          localStorage.setItem('currentResidentPhone', first.phone || '');
          navigate('/resident/dash');
        } else {
          setTempUserId(data.user.id);
          setNeedsPropertyLink(true);
        }

      } else if (authMode === 'signup') {
        if (!phone) {
          throw new Error("Mobile Number is required to create an account.");
        }

        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              phone: phone
            }
          }
        });

        if (error) throw error;

        if (data?.user) {
          setTempUserId(data.user.id);
          // If auto-confirm is enabled, they can link property immediately
          setNeedsPropertyLink(true);
          setSuccessMessage("Account created successfully! Now please link your flat/property.");
        }

      } else if (authMode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/resident`
        });

        if (error) throw error;
        setSuccessMessage("Password reset email sent! Please check your inbox.");
      }
    } catch (err) {
      console.error(err);
      setErrorMessage(err.message || "An unexpected authentication error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLinkProperty = async (e) => {
    e.preventDefault();
    if (!tempUserId) return;
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      if (!customSocietyName) {
        throw new Error("Building Name is required.");
      }
      if (!phone) {
        throw new Error("Your Mobile Number is required.");
      }

      const trimmedName = customSocietyName.trim();
      let societyId;

      // Check if society already exists (case-insensitive)
      const { data: existingSoc } = await supabase
        .from('societies')
        .select('id')
        .ilike('name', trimmedName)
        .maybeSingle();

      if (existingSoc) {
        societyId = existingSoc.id;
      } else {
        const { data: newSoc, error: socErr } = await supabase
          .from('societies')
          .insert([{ name: trimmedName }])
          .select()
          .single();

        if (socErr) throw socErr;
        societyId = newSoc.id;
      }

      const rawFlatUpper = flatNumber.toUpperCase().trim();
      const variants = getFlatNumberVariants(rawFlatUpper);

      // Find if flat exists using any of the variants (with space, without, with dash)
      let { data: flat } = await supabase
        .from('flats')
        .select('*')
        .eq('society_id', societyId)
        .in('flat_number', variants)
        .maybeSingle();

      if (!flat) {
        // If not found, insert flat with raw capitalized spelling
        const { data: newFlat, error: flatCreateErr } = await supabase
          .from('flats')
          .insert([{ society_id: societyId, flat_number: rawFlatUpper }])
          .select()
          .single();

        if (flatCreateErr) throw flatCreateErr;
        flat = newFlat;
      }

      // Create flat member (Profile linkage)
      const { data: member, error: memberErr } = await supabase
        .from('flat_members')
        .insert([{
          flat_id: flat.id,
          user_id: tempUserId,
          name: fullName || email.split('@')[0],
          role: occupancyRole,
          occupancy_status: occupancyStatus,
          phone: phone.trim() // Save mobile number to flat member!
        }])
        .select('*, flats(*, societies(*))')
        .single();

      if (memberErr) throw memberErr;

      // Save to localStorage and go to dash
      localStorage.setItem('currentResidentFlat', member.flats.flat_number);
      localStorage.setItem('currentResidentName', member.name);
      localStorage.setItem('currentResidentFlatId', member.flat_id);
      localStorage.setItem('currentResidentSocietyId', member.flats.society_id);
      localStorage.setItem('currentResidentSocietyName', member.flats.societies.name);
      localStorage.setItem('currentResidentRole', member.role);
      localStorage.setItem('currentResidentPhone', member.phone || '');

      navigate('/resident/dash');
    } catch (err) {
      console.error(err);
      setErrorMessage(err.message || "Failed to link property flat.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (checkingSession) {
    return (
      <div className="container flex-center" style={{ backgroundColor: 'var(--primary-blue)', color: 'white', minHeight: '100vh', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{
          border: '4px solid rgba(255,255,255,0.1)',
          borderLeftColor: 'white',
          borderRadius: '50%',
          width: 40,
          height: 40,
          animation: 'spin 1s linear infinite'
        }}></div>
        <p>Checking session...</p>
        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  if (needsPropertyLink) {
    return (
      <div className="container flex-center animate-slide-up" style={{ minHeight: '100vh', padding: '40px 20px', flexDirection: 'column', justifyContent: 'center' }}>
        {/* Smaller Centered Hexamad Logo */}
        <img 
          src="/hexamad_logo.png" 
          alt="Hexamad Digital Logo" 
          style={{ height: '115px', width: 'auto', marginBottom: 24, objectFit: 'contain' }} 
        />
        
        <div className="card auth-container" style={{ color: 'var(--text-main)', padding: '40px 30px', width: '100%' }}>
          {/* Back to Sign In */}
          <button 
            onClick={handleSignOut} 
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
            <FiArrowLeft size={16} /> Back to Sign In
          </button>
          <div className="text-center header">
            <div style={{ backgroundColor: '#f0f8ff', width: 80, height: 80, borderRadius: '50%', margin: '0 auto 24px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <FiHome size={40} color="var(--primary-blue)" />
            </div>
            <h1 style={{ marginBottom: 8, fontSize: '1.8rem' }}>Link Property</h1>
            <p>Select your society and property to complete registration.</p>
          </div>

          {errorMessage && (
            <div style={{ backgroundColor: 'rgba(239,68,68,0.1)', color: 'var(--danger-red)', padding: 12, borderRadius: 8, display: 'flex', gap: 8, alignItems: 'center', marginBottom: 16, fontSize: '0.85rem' }}>
              <FiAlertCircle size={18} /> <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleLinkProperty}>
            {/* Society Name */}
            <div className="input-group">
              <label className="input-label">Building / Society Name</label>
              <div style={{ position: 'relative' }}>
                <FiGlobe size={20} color="#94a3b8" style={{ position: 'absolute', top: 18, left: 16, pointerEvents: 'none' }} />
                <input
                  type="text"
                  placeholder="E.g. Prestige Palms Complex"
                  value={customSocietyName}
                  onChange={e => setCustomSocietyName(e.target.value)}
                  style={{ paddingLeft: 48 }}
                  required
                />
              </div>
            </div>

            {/* Flat Number */}
            <div className="input-group">
              <label className="input-label">Flat / Block Number</label>
              <div style={{ position: 'relative' }}>
                <FiHome size={20} color="#94a3b8" style={{ position: 'absolute', top: 18, left: 16, pointerEvents: 'none' }} />
                <input
                  type="text"
                  placeholder="E.g. A-605"
                  value={flatNumber}
                  onChange={e => setFlatNumber(e.target.value.toUpperCase())}
                  style={{ paddingLeft: 48 }}
                  required
                />
              </div>
            </div>

            {/* Mobile Number */}
            <div className="input-group">
              <label className="input-label">Your Mobile Number</label>
              <div style={{ position: 'relative' }}>
                <FiPhone size={20} color="#94a3b8" style={{ position: 'absolute', top: 18, left: 16, pointerEvents: 'none' }} />
                <input
                  type="tel"
                  placeholder="E.g. +91 98765 43210"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  style={{ paddingLeft: 48 }}
                  required
                />
              </div>
            </div>

            {/* Occupancy Status & Role */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="input-group">
                <label className="input-label">Your Role</label>
                <div style={{ position: 'relative' }}>
                  <FiUser size={16} color="#94a3b8" style={{ position: 'absolute', top: 18, left: 12, pointerEvents: 'none' }} />
                  <select
                    value={occupancyRole}
                    onChange={e => setOccupancyRole(e.target.value)}
                    style={{ paddingLeft: 36, fontSize: '0.85rem', backgroundColor: '#f8fbfa' }}
                  >
                    <option value="owner">Owner</option>
                    <option value="tenant">Tenant</option>
                    <option value="family_member">Family Member</option>
                  </select>
                </div>
              </div>

              <div className="input-group">
                <label className="input-label">Occupancy Status</label>
                <div style={{ position: 'relative' }}>
                  <FiTag size={16} color="#94a3b8" style={{ position: 'absolute', top: 18, left: 12, pointerEvents: 'none' }} />
                  <select
                    value={occupancyStatus}
                    onChange={e => setOccupancyStatus(e.target.value)}
                    style={{ paddingLeft: 36, fontSize: '0.85rem', backgroundColor: '#f8fbfa' }}
                  >
                    <option value="Occupied">Occupied</option>
                    <option value="Vacant">Vacant</option>
                    <option value="Rented">Rented</option>
                    <option value="Under Maintenance">Maintenance</option>
                  </select>
                </div>
              </div>
            </div>

            <button type="submit" disabled={isSubmitting} className="btn-large btn-green" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 12 }}>
              {isSubmitting ? 'Linking Flat...' : 'Link Property & Enter'} <FiArrowRight size={24} />
            </button>
          </form>
          
          <div className="text-center" style={{ marginTop: 20 }}>
            <span 
              onClick={handleSignOut} 
              style={{ fontSize: '0.85rem', color: 'var(--primary-orange)', cursor: 'pointer', fontWeight: 700 }}
            >
              Cancel & Back to Sign In
            </span>
          </div>
        </div>

        {/* Sign-in / Registration Footer */}
        <div style={{ marginTop: 24, fontSize: '0.75rem', color: 'rgba(255,255,255,0.7)', fontWeight: 600, textAlign: 'center' }}>
          © 2026 Hexamad Digital • Visitor Management CRM • v1.0
        </div>
      </div>
    );
  }

  return (
    <div className="container flex-center animate-slide-up" style={{ minHeight: '100vh', padding: '40px 20px', flexDirection: 'column', justifyContent: 'center' }}>
      {/* Smaller Centered Hexamad Logo */}
      <img 
        src="/hexamad_logo.png" 
        alt="Hexamad Digital Logo" 
        style={{ height: '115px', width: 'auto', marginBottom: 24, objectFit: 'contain' }} 
      />

      <div className="card auth-container" style={{ color: 'var(--text-main)', padding: '40px 30px', width: '100%' }}>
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
        <div className="text-center header">
          <div style={{ backgroundColor: '#f0f8ff', width: 80, height: 80, borderRadius: '50%', margin: '0 auto 24px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FiHome size={40} color="var(--primary-blue)" />
          </div>
          <h1 style={{ marginBottom: 8, fontSize: '1.8rem' }}>
            {authMode === 'login' ? 'Homeowner Sign In' : authMode === 'signup' ? 'Create Account' : 'Reset Password'}
          </h1>
          <p>
            {authMode === 'login' ? 'Sign in to access your properties & alerts.' : authMode === 'signup' ? 'Sign up to manage visitors & societies.' : 'Enter your email to receive a recovery link.'}
          </p>
        </div>

        {errorMessage && (
          <div style={{ backgroundColor: 'rgba(239,68,68,0.1)', color: 'var(--danger-red)', padding: 12, borderRadius: 8, display: 'flex', gap: 8, alignItems: 'center', marginBottom: 16, fontSize: '0.85rem' }}>
            <FiAlertCircle size={18} /> <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div style={{ backgroundColor: 'rgba(16,185,129,0.1)', color: 'var(--success-green)', padding: 12, borderRadius: 8, display: 'flex', gap: 8, alignItems: 'center', marginBottom: 16, fontSize: '0.85rem' }}>
            <FiUser size={18} /> <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleAuthentication}>
          {authMode === 'signup' && (
            <>
              <div className="input-group">
                <label className="input-label">Full Name</label>
                <div style={{ position: 'relative' }}>
                  <FiUser size={20} color="#94a3b8" style={{ position: 'absolute', top: 18, left: 16, pointerEvents: 'none' }} />
                  <input
                    type="text"
                    placeholder="E.g. John Doe"
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    style={{ paddingLeft: 48 }}
                    required
                  />
                </div>
              </div>

              <div className="input-group">
                <label className="input-label">Mobile Number</label>
                <div style={{ position: 'relative' }}>
                  <FiPhone size={20} color="#94a3b8" style={{ position: 'absolute', top: 18, left: 16, pointerEvents: 'none' }} />
                  <input
                    type="tel"
                    placeholder="E.g. +91 98765 43210"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    style={{ paddingLeft: 48 }}
                    required
                  />
                </div>
              </div>
            </>
          )}

          <div className="input-group">
            <label className="input-label">Email Address</label>
            <div style={{ position: 'relative' }}>
              <FiMail size={20} color="#94a3b8" style={{ position: 'absolute', top: 18, left: 16, pointerEvents: 'none' }} />
              <input
                type="email"
                placeholder="E.g. john@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                style={{ paddingLeft: 48 }}
                required
              />
            </div>
          </div>

          {authMode !== 'forgot' && (
            <div className="input-group">
              <div className="flex-between" style={{ marginBottom: 6 }}>
                <label className="input-label" style={{ margin: 0 }}>Password</label>
                {authMode === 'login' && (
                  <span
                    onClick={() => setAuthMode('forgot')}
                    style={{ fontSize: '0.75rem', color: 'var(--primary-orange)', cursor: 'pointer', fontWeight: 600 }}
                  >
                    Forgot Password?
                  </span>
                )}
              </div>
              <div style={{ position: 'relative' }}>
                <FiLock size={20} color="#94a3b8" style={{ position: 'absolute', top: 18, left: 16, pointerEvents: 'none' }} />
                <input
                  type="password"
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  style={{ paddingLeft: 48 }}
                  minLength={6}
                  required
                />
              </div>
            </div>
          )}

          <button type="submit" disabled={isSubmitting} className="btn-large btn-green" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 24 }}>
            {authMode === 'login' ? 'Sign In & Enter' : authMode === 'signup' ? 'Create Account' : 'Send Recovery Email'} <FiArrowRight size={24} />
          </button>
        </form>
        
        <div className="text-center" style={{ marginTop: 24 }}>
          {authMode === 'login' ? (
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
              Don't have an account?{' '}
              <span 
                onClick={() => { setAuthMode('signup'); setErrorMessage(''); setSuccessMessage(''); }} 
                style={{ color: 'var(--primary-orange)', cursor: 'pointer', fontWeight: 700 }}
              >
                Sign Up
              </span>
            </p>
          ) : (
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
              Already have an account?{' '}
              <span 
                onClick={() => { setAuthMode('login'); setErrorMessage(''); setSuccessMessage(''); }} 
                style={{ color: 'var(--primary-orange)', cursor: 'pointer', fontWeight: 700 }}
              >
                Sign In
              </span>
            </p>
          )}
        </div>
      </div>

      {/* Sign-in / Registration Footer */}
      <div style={{ marginTop: 24, fontSize: '0.75rem', color: 'rgba(255,255,255,0.7)', fontWeight: 600, textAlign: 'center' }}>
        © 2026 Hexamad Digital • Visitor Management CRM • v1.0
      </div>
    </div>
  );
};
