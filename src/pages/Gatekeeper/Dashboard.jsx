import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FiPlus, FiClock, FiCheckCircle, FiXCircle, FiLogOut, 
  FiUser, FiHome, FiList, FiAlertTriangle, FiTruck, 
  FiKey, FiBriefcase, FiArrowRight, FiShield, FiTag 
} from 'react-icons/fi';
import { playGatekeeperAlert, playPanicAlarm } from '../../utils/audio';
import { supabase } from '../../supabaseClient';

export const Dashboard = () => {
  const navigate = useNavigate();
  
  // Dashboard Tabs: 'arrivals' | 'preapprovals' | 'complaints'
  const [activeMainTab, setActiveMainTab] = useState('arrivals');
  const [activeArrivalsTab, setActiveArrivalsTab] = useState('pending'); // 'pending' | 'approved' | 'rejected'
  
  const [visitors, setVisitors] = useState([]);
  const [panicAlert, setPanicAlert] = useState(null);
  const [shiftStarted, setShiftStarted] = useState(() => {
    return localStorage.getItem('gatekeeperShiftStarted') === 'true';
  });
  const prevStatusMap = useRef({});

  // Pre-Approvals & Parcels
  const [preApprovals, setPreApprovals] = useState([]);
  const [otpInputs, setOtpInputs] = useState({}); // { [passId]: '' }
  const [otpError, setOtpError] = useState({});

  // Complaints
  const [complaints, setComplaints] = useState([]);
  const [selectedComplaintId, setSelectedComplaintId] = useState(null);
  const [compStatusInput, setCompStatusInput] = useState('In Progress');
  const [compResponseInput, setCompResponseInput] = useState('');
  const [isCompSubmitting, setIsCompSubmitting] = useState(false);

  useEffect(() => {
    fetchVisitors();
    fetchPreApprovals();
    fetchComplaints();

    // Aggressive Polling
    const interval = setInterval(() => {
      fetchVisitors();
      checkPanicAlerts();
      fetchPreApprovals();
      fetchComplaints();
    }, 3000);

    const checkPanicAlerts = async () => {
      const { data } = await supabase
        .from('panic_alerts')
        .select('*')
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(1);
      
      if (data && data.length > 0) {
        setPanicAlert(data[0]);
      } else {
        setPanicAlert(null);
      }
    };
    checkPanicAlerts();

    return () => clearInterval(interval);
  }, []);

  const fetchVisitors = async () => {
    const { data } = await supabase
      .from('visitors')
      .select('*')
      .order('created_at', { ascending: false });

    if (data) {
      let hasChanges = false;
      
      data.forEach(newV => {
        const oldStatus = prevStatusMap.current[newV.id];
        
        if (oldStatus && oldStatus === 'pending' && oldStatus !== newV.status) {
          if (newV.status === 'approved') playGatekeeperAlert('approve');
          if (newV.status === 'rejected') playGatekeeperAlert('reject');
          hasChanges = true;
        }
        
        prevStatusMap.current[newV.id] = newV.status;
      });

      // Check for Delivery overstays (10 mins)
      const now = new Date();
      data.forEach(v => {
        if (v.status === 'approved' && v.purpose === 'Delivery' && !v.check_out_time) {
          const entryTime = new Date(v.created_at);
          const diffMins = (now - entryTime) / 1000 / 60;
          if (diffMins > 10) {
            import('../../utils/audio').then(({ playOverstayAlarm }) => {
              playOverstayAlarm();
            });
          }
        }
      });

      setVisitors(data);
    }
  };

  const fetchPreApprovals = async () => {
    const { data } = await supabase
      .from('pre_approvals')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) setPreApprovals(data);
  };

  const fetchComplaints = async () => {
    const { data } = await supabase
      .from('complaints')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) setComplaints(data);
  };

  useEffect(() => {
    if (panicAlert) {
      playPanicAlarm();
    }
  }, [panicAlert]);

  const dismissPanicAlert = async () => {
    if (!panicAlert) return;
    await supabase.from('panic_alerts').update({ status: 'resolved' }).eq('id', panicAlert.id);
    setPanicAlert(null);
  };

  // Allow Pre-approved Direct Entry
  const handlePreApprovedEntry = async (pass) => {
    try {
      // 1. Create a visitor record marked approved
      const { error: visErr } = await supabase.from('visitors').insert([{
        name: pass.visitor_name,
        phone_number: pass.phone_number,
        flat_number: pass.flat_number,
        purpose: pass.visitor_type,
        status: 'approved',
        pre_approval_id: pass.id,
        vehicle_number: pass.vehicle_number,
        approval_type: pass.approval_type
      }]);

      if (visErr) throw visErr;

      // 2. Mark pre-approval pass as used
      await supabase.from('pre_approvals').update({ is_used: true }).eq('id', pass.id);

      // 3. Notify flat members
      await supabase.from('notifications').insert([{
        flat_id: pass.flat_id,
        title: 'Pre-Approved Entry Arrived',
        message: `${pass.visitor_name} (${pass.visitor_type}) has entered the society via pre-approved pass.`,
        type: 'visitor'
      }]);

      alert("Pre-approved visitor checked in successfully!");
      fetchPreApprovals();
      fetchVisitors();
    } catch (e) {
      alert("Error checking in pre-approved entry: " + e.message);
    }
  };

  // Handover Parcel via OTP
  const handleParcelHandover = async (pass) => {
    const inputOtp = otpInputs[pass.id];
    setOtpError(prev => ({ ...prev, [pass.id]: '' }));

    if (inputOtp !== pass.otp) {
      setOtpError(prev => ({ ...prev, [pass.id]: 'Invalid OTP. Please verify with the resident.' }));
      return;
    }

    try {
      const { error } = await supabase
        .from('pre_approvals')
        .update({ delivery_status: 'Picked Up', is_used: true })
        .eq('id', pass.id);

      if (error) throw error;

      // Notify resident
      await supabase.from('notifications').insert([{
        flat_id: pass.flat_id,
        title: 'Parcel Handed Over',
        message: `Your parcel from ${pass.visitor_name} has been picked up and handed over.`,
        type: 'parcel'
      }]);

      alert("Parcel successfully checked out and marked as Picked Up!");
      
      // Clean input state
      setOtpInputs(prev => {
        const next = { ...prev };
        delete next[pass.id];
        return next;
      });
      fetchPreApprovals();
    } catch (e) {
      alert("Error updating parcel: " + e.message);
    }
  };

  // Manage Complaint status/response
  const handleComplaintUpdateSubmit = async (e) => {
    e.preventDefault();
    if (!selectedComplaintId) return;

    setIsCompSubmitting(true);
    try {
      const comp = complaints.find(c => c.id === selectedComplaintId);
      
      const { error } = await supabase
        .from('complaints')
        .update({ 
          status: compStatusInput, 
          admin_response: compResponseInput 
        })
        .eq('id', selectedComplaintId);

      if (error) throw error;

      // Add Notification for Resident
      await supabase.from('notifications').insert([{
        flat_id: comp.flat_id,
        title: `Complaint Updated: ${compStatusInput}`,
        message: `Your complaint "${comp.title}" was updated to: ${compStatusInput}. Message: ${compResponseInput}`,
        type: 'complaint'
      }]);

      alert("Complaint status updated successfully!");
      setSelectedComplaintId(null);
      setCompResponseInput('');
      fetchComplaints();
    } catch (e) {
      alert("Error: " + e.message);
    } finally {
      setIsCompSubmitting(false);
    }
  };

  const getStatusBadge = (status) => {
    switch(status) {
      case 'pending': return <span className="status-badge status-pending"><FiClock /> Pending</span>;
      case 'approved': return <span className="status-badge status-approved"><FiCheckCircle /> Approved</span>;
      case 'rejected': return <span className="status-badge status-rejected"><FiXCircle /> Rejected</span>;
      default: return null;
    }
  };

  const formatTime = (isoString) => {
    if (!isoString) return '';
    const d = new Date(isoString);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  if (!shiftStarted) {
    return (
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'var(--primary-blue)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'white', zIndex: 9999 }}>
        <h1 style={{ marginBottom: 16 }}>Gatekeeper Station</h1>
        <p style={{ marginBottom: 32, opacity: 0.8 }}>Start your shift to enable audio alarms & SOS signals.</p>
        <button 
          onClick={() => {
            localStorage.setItem('gatekeeperShiftStarted', 'true');
            setShiftStarted(true);
            import('../../utils/audio').then(({ playGatekeeperAlert }) => playGatekeeperAlert('approve'));
          }}
          style={{ padding: '16px 32px', backgroundColor: 'var(--success-green)', color: 'white', borderRadius: 30, border: 'none', fontSize: '1.2rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12, boxShadow: '0 8px 16px rgba(0,0,0,0.2)' }}
        >
          <FiClock size={24} /> Start Shift
        </button>
      </div>
    );
  }

  return (
    <>
      {/* SOS Signal Banner */}
      {panicAlert && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(239, 68, 68, 0.95)', zIndex: 9999, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'white', padding: 20 }}>
          <FiAlertTriangle size={80} color="white" style={{ marginBottom: 24, animation: 'pulse 1s infinite' }} />
          <h1 style={{ fontSize: '2.5rem', marginBottom: 8 }}>EMERGENCY</h1>
          <h2 style={{ fontSize: '2rem', marginBottom: 24 }}>Flat {panicAlert.flat_number}</h2>
          
          <a 
            href={`https://www.google.com/maps/search/?api=1&query=${panicAlert.latitude},${panicAlert.longitude}`} 
            target="_blank" 
            rel="noreferrer"
            style={{ padding: '16px 32px', backgroundColor: 'white', color: 'var(--danger-red)', borderRadius: 30, textDecoration: 'none', fontWeight: 700, fontSize: '1.2rem', marginBottom: 24 }}
          >
            View Live Location
          </a>
          
          <button 
            onClick={dismissPanicAlert}
            style={{ padding: '12px 24px', backgroundColor: 'transparent', border: '2px solid white', color: 'white', borderRadius: 8, fontSize: '1rem', fontWeight: 600, cursor: 'pointer' }}
          >
            Mark as Resolved
          </button>
        </div>
      )}

      <div className="container animate-slide-up" style={{ paddingBottom: '90px' }}>
        
        {/* Main Station Header */}
        <div className="flex-between header" style={{ borderBottom: '1px solid #e5e7eb', paddingBottom: 16 }}>
          <div>
            <h1>Gatekeeper Dashboard</h1>
            <p>Main Security Station • Active Shift</p>
          </div>
          <button onClick={() => navigate('/resident')} style={{ padding: '8px 12px', background: 'transparent', color: 'var(--text-muted)' }} title="Switch to Resident">
            <FiHome size={24} />
          </button>
        </div>
        
        {/* Sub-navigation tabs */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, margin: '16px 0 24px 0' }}>
          <button 
            onClick={() => { setActiveMainTab('arrivals'); }} 
            style={{ backgroundColor: activeMainTab === 'arrivals' ? 'var(--primary-blue)' : '#e2e8f0', color: activeMainTab === 'arrivals' ? 'white' : 'var(--text-main)', borderRadius: 8, padding: 12 }}
          >
            📋 Live Arrivals
          </button>
          <button 
            onClick={() => { setActiveMainTab('preapprovals'); }} 
            style={{ backgroundColor: activeMainTab === 'preapprovals' ? 'var(--primary-blue)' : '#e2e8f0', color: activeMainTab === 'preapprovals' ? 'white' : 'var(--text-main)', borderRadius: 8, padding: 12 }}
          >
            🎫 Passes & Parcels
          </button>
          <button 
            onClick={() => { setActiveMainTab('complaints'); }} 
            style={{ backgroundColor: activeMainTab === 'complaints' ? 'var(--primary-blue)' : '#e2e8f0', color: activeMainTab === 'complaints' ? 'white' : 'var(--text-main)', borderRadius: 8, padding: 12 }}
          >
            🔧 Complaints
          </button>
        </div>

        {/* Quick actions row */}
        {activeMainTab === 'arrivals' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 24 }}>
            <button onClick={() => navigate('/gatekeeper/active-visitors')} style={{ backgroundColor: 'var(--success-green)', color: 'white', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 14, borderRadius: 10 }}>
              <FiLogOut size={22} />
              <span style={{ fontSize: '0.7rem' }}>Active Inside</span>
            </button>
            <button onClick={() => navigate('/gatekeeper/helpers')} style={{ backgroundColor: '#4f46e5', color: 'white', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 14, borderRadius: 10 }}>
              <FiUser size={22} />
              <span style={{ fontSize: '0.7rem' }}>Staff Attendance</span>
            </button>
            <button onClick={() => navigate('/gatekeeper/vehicles')} style={{ backgroundColor: 'var(--warning-yellow)', color: 'white', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 14, borderRadius: 10 }}>
              <FiTruck size={22} />
              <span style={{ fontSize: '0.7rem' }}>Vehicle Logs</span>
            </button>
          </div>
        )}

        {/* ==================== TAB 1: ARRIVALS ==================== */}
        {activeMainTab === 'arrivals' && (
          <div className="animate-slide-up">
            <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
              <button 
                onClick={() => setActiveArrivalsTab('pending')}
                style={{ flex: 1, backgroundColor: activeArrivalsTab === 'pending' ? 'white' : 'transparent', color: activeArrivalsTab === 'pending' ? 'var(--text-main)' : 'var(--text-muted)', border: activeArrivalsTab === 'pending' ? '1px solid #cbd5e1' : 'none' }}>
                Pending Approval
              </button>
              <button 
                onClick={() => setActiveArrivalsTab('approved')}
                style={{ flex: 1, backgroundColor: activeArrivalsTab === 'approved' ? 'white' : 'transparent', color: activeArrivalsTab === 'approved' ? 'var(--text-main)' : 'var(--text-muted)', border: activeArrivalsTab === 'approved' ? '1px solid #cbd5e1' : 'none' }}>
                Approved
              </button>
              <button 
                onClick={() => setActiveArrivalsTab('rejected')}
                style={{ flex: 1, backgroundColor: activeArrivalsTab === 'rejected' ? 'white' : 'transparent', color: activeArrivalsTab === 'rejected' ? 'var(--text-main)' : 'var(--text-muted)', border: activeArrivalsTab === 'rejected' ? '1px solid #cbd5e1' : 'none' }}>
                Rejected
              </button>
            </div>

            <div>
              {visitors.filter(v => v.status === activeArrivalsTab).length === 0 ? (
                <div className="card text-center" style={{ padding: '40px 20px', backgroundColor: 'transparent', border: 'none', boxShadow: 'none' }}>
                  <p style={{ color: 'var(--text-muted)' }}>No {activeArrivalsTab} visitor records found.</p>
                </div>
              ) : (
                <div className="grid-list">
                  {visitors.filter(v => v.status === activeArrivalsTab).map(visitor => (
                    <div key={visitor.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                      <div style={{ width: 60, height: 60, borderRadius: 12, backgroundColor: '#e2e8f0', overflow: 'hidden', flexShrink: 0 }}>
                        {visitor.photo_url ? (
                          <img src={visitor.photo_url} alt="Visitor" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          <div className="flex-center" style={{ height: '100%' }}><FiUser color="#9ca3af" size={24} /></div>
                        )}
                      </div>
                      
                      <div style={{ flex: 1 }}>
                        <div className="flex-between" style={{ marginBottom: 4 }}>
                          <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>{visitor.name}</h3>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{formatTime(visitor.created_at)}</span>
                        </div>
                        <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: 8, display: 'flex', flexDirection: 'column', gap: 2 }}>
                          <span>Flat {visitor.flat_number} • {visitor.purpose}</span>
                          {visitor.phone_number && <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>📞 {visitor.phone_number}</span>}
                        </div>
                        <div>{getStatusBadge(visitor.status)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Floating Add Visitor Button */}
            <div style={{ position: 'fixed', bottom: 85, left: 0, right: 0, padding: '0 20px', display: 'flex', justifyContent: 'center', zIndex: 10, pointerEvents: 'none' }}>
              <button 
                className="btn-green btn-large" 
                style={{ maxWidth: 440, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, pointerEvents: 'auto', borderRadius: 30, boxShadow: '0 8px 30px rgba(243,112,33,0.3)' }}
                onClick={() => navigate('/gatekeeper/add')}
              >
                <FiPlus size={24} /> Register New Visitor
              </button>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: PRE-APPROVALS & STORED PARCELS ==================== */}
        {activeMainTab === 'preapprovals' && (
          <div className="animate-slide-up">
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary-blue)', marginBottom: 12 }}>Homeowner Pre-Approved Entries</h3>
            
            {preApprovals.filter(p => !p.is_used).length === 0 ? (
              <div className="card text-center" style={{ padding: '40px 20px', border: 'none', boxShadow: 'none' }}>
                <p style={{ color: 'var(--text-muted)' }}>No active pre-approved passes at the moment.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {preApprovals.filter(p => !p.is_used).map(pass => (
                  <div key={pass.id} className="card" style={{ 
                    borderLeft: pass.approval_type === 'Keep Parcel at Gate' ? '4px solid var(--primary-orange)' : '4px solid var(--success-green)',
                    padding: 16
                  }}>
                    <div className="flex-between">
                      <div>
                        <span style={{ fontSize: '0.7rem', backgroundColor: '#e2e8f0', color: 'var(--text-main)', padding: '2px 8px', borderRadius: 4, fontWeight: 700, marginRight: 6 }}>
                          Flat {pass.flat_number}
                        </span>
                        <span style={{ 
                          fontSize: '0.7rem', 
                          backgroundColor: pass.approval_type === 'Keep Parcel at Gate' ? 'rgba(243, 112, 33, 0.15)' : 'rgba(16, 185, 129, 0.15)', 
                          color: pass.approval_type === 'Keep Parcel at Gate' ? 'var(--primary-orange)' : 'var(--success-green)', 
                          padding: '2px 8px', 
                          borderRadius: 4, 
                          fontWeight: 700 
                        }}>
                          {pass.approval_type}
                        </span>
                      </div>
                      
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Expected: {new Date(pass.expected_time).toLocaleDateString()}
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
                      <span style={{ fontSize: '1.8rem' }}>
                        {pass.visitor_type === 'Delivery' ? '📦' : pass.visitor_type === 'Cab' ? '🚗' : '👥'}
                      </span>
                      <div style={{ flex: 1 }}>
                        <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>{pass.visitor_name}</h4>
                        <p style={{ margin: '2px 0 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          Type: {pass.visitor_type} {pass.phone_number && `• Phone: ${pass.phone_number}`}
                        </p>
                        {pass.vehicle_number && <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>🚗 Vehicle: {pass.vehicle_number}</p>}
                        {pass.instructions && (
                          <p style={{ margin: '6px 0 0 0', fontSize: '0.8rem', padding: '6px 10px', backgroundColor: '#f9fafb', borderLeft: '2px solid #cbd5e1', fontStyle: 'italic' }}>
                            Resident Message: "{pass.instructions}"
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Action Panel */}
                    {pass.approval_type === 'Keep Parcel at Gate' ? (
                      <div style={{ marginTop: 12, borderTop: '1px dashed #e2e8f0', paddingTop: 12 }}>
                        <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--primary-orange)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 4 }}>
                          <FiKey /> Parcel Stored at Security Cabin • Verification Required
                        </div>
                        
                        <div style={{ display: 'flex', gap: 8 }}>
                          <input 
                            type="text" 
                            placeholder="Enter 4-Digit Resident OTP" 
                            maxLength="4"
                            value={otpInputs[pass.id] || ''}
                            onChange={e => setOtpInputs({ ...otpInputs, [pass.id]: e.target.value.replace(/\D/g,'') })}
                            style={{ flex: 1, padding: 8, fontSize: '0.85rem', margin: 0 }}
                          />
                          <button 
                            onClick={() => handleParcelHandover(pass)}
                            className="btn-green"
                            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
                          >
                            Handover & Close
                          </button>
                        </div>
                        {otpError[pass.id] && (
                          <p style={{ color: 'var(--danger-red)', fontSize: '0.75rem', marginTop: 6 }}>⚠️ {otpError[pass.id]}</p>
                        )}
                      </div>
                    ) : (
                      <div style={{ marginTop: 12, borderTop: '1px dashed #e2e8f0', paddingTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
                        <button 
                          onClick={() => handlePreApprovedEntry(pass)}
                          className="btn-green"
                          style={{ padding: '8px 16px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 6 }}
                        >
                          Allow Instant Entry <FiArrowRight />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 3: COMPLAINT MANAGEMENT ==================== */}
        {activeMainTab === 'complaints' && (
          <div className="animate-slide-up">
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary-blue)', marginBottom: 12 }}>Society Issues & Complaints</h3>
            
            {complaints.length === 0 ? (
              <div className="card text-center" style={{ padding: '40px 20px', border: 'none', boxShadow: 'none' }}>
                <p style={{ color: 'var(--text-muted)' }}>No complaints recorded in the society database.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {complaints.map(comp => (
                  <div key={comp.id} className="card" style={{ padding: 16 }}>
                    <div className="flex-between">
                      <div>
                        <span style={{ fontSize: '0.75rem', backgroundColor: '#e2e8f0', color: 'var(--text-main)', padding: '2px 8px', borderRadius: 4, fontWeight: 700, marginRight: 6 }}>
                          Flat {comp.flat_number}
                        </span>
                        <span style={{ fontSize: '0.75rem', backgroundColor: 'rgba(13, 42, 106, 0.05)', color: 'var(--primary-blue)', padding: '2px 8px', borderRadius: 4 }}>
                          {comp.category}
                        </span>
                      </div>
                      
                      <span style={{ 
                        padding: '4px 10px', 
                        borderRadius: 6, 
                        fontSize: '0.7rem', 
                        fontWeight: 700,
                        backgroundColor: comp.status === 'Open' ? 'rgba(239, 68, 68, 0.1)' : comp.status === 'In Progress' ? 'rgba(245, 158, 11, 0.1)' : 'rgba(16, 185, 129, 0.1)',
                        color: comp.status === 'Open' ? 'var(--danger-red)' : comp.status === 'In Progress' ? 'var(--warning-yellow)' : 'var(--success-green)'
                      }}>
                        {comp.status}
                      </span>
                    </div>

                    <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: '8px 0' }}>{comp.title}</h3>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 12 }}>{comp.description}</p>
                    
                    {comp.image_url && (
                      <div style={{ width: '100%', maxHeight: 150, borderRadius: 8, overflow: 'hidden', marginBottom: 12 }}>
                        <img src={comp.image_url} alt="Attach" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', color: '#9ca3af', borderTop: '1px solid #f3f4f6', paddingTop: 8 }}>
                      <span>Reported: {new Date(comp.created_at).toLocaleString()}</span>
                      
                      <button 
                        onClick={() => {
                          setSelectedComplaintId(comp.id);
                          setCompStatusInput(comp.status);
                          setCompResponseInput(comp.admin_response || '');
                        }}
                        style={{ padding: '4px 10px', background: 'var(--primary-blue)', color: 'white', fontSize: '0.75rem' }}
                      >
                        Update Progress
                      </button>
                    </div>

                    {comp.admin_response && (
                      <div style={{ marginTop: 10, backgroundColor: '#f8fafc', padding: 8, borderRadius: 6, fontSize: '0.8rem', borderLeft: '3px solid var(--primary-blue)', color: 'var(--text-muted)' }}>
                        <strong>Action Message:</strong> "{comp.admin_response}"
                      </div>
                    )}

                    {/* Inline update action sheet */}
                    {selectedComplaintId === comp.id && (
                      <div style={{ marginTop: 14, backgroundColor: '#f1f5f9', padding: 12, borderRadius: 8 }} className="animate-slide-up">
                        <form onSubmit={handleComplaintUpdateSubmit}>
                          <h4 style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: 8, color: 'var(--primary-blue)' }}>Resolve / Update Issue</h4>
                          
                          <div className="input-group" style={{ marginBottom: 10 }}>
                            <label className="input-label" style={{ fontSize: '0.7rem' }}>Set Progress Status</label>
                            <select 
                              value={compStatusInput} 
                              onChange={e => setCompStatusInput(e.target.value)}
                              style={{ padding: 8, fontSize: '0.8rem', appearance: 'none', backgroundColor: 'white' }}
                            >
                              <option value="Open">Open</option>
                              <option value="In Progress">In Progress</option>
                              <option value="Resolved">Resolved</option>
                              <option value="Closed">Closed</option>
                            </select>
                          </div>

                          <div className="input-group" style={{ marginBottom: 10 }}>
                            <label className="input-label" style={{ fontSize: '0.7rem' }}>Official Action Response</label>
                            <input 
                              type="text" 
                              placeholder="E.g. Plumber dispatched, parking space cleared." 
                              value={compResponseInput}
                              onChange={e => setCompResponseInput(e.target.value)}
                              style={{ padding: 8, fontSize: '0.8rem' }}
                              required
                            />
                          </div>

                          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                            <button 
                              type="button" 
                              onClick={() => setSelectedComplaintId(null)}
                              className="btn-outline" 
                              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                            >
                              Cancel
                            </button>
                            <button 
                              type="submit" 
                              disabled={isCompSubmitting}
                              className="btn-green" 
                              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                            >
                              Save Progress
                            </button>
                          </div>
                        </form>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Persistent Bottom Navbar */}
      <div className="bottom-nav">
        <div 
          className={`nav-item ${activeMainTab === 'arrivals' ? 'active' : ''}`}
          onClick={() => { setActiveMainTab('arrivals'); }}
        >
          <FiList />
          <span>Live Arrivals</span>
        </div>
        <div className="nav-item" onClick={() => navigate('/gatekeeper/flats')}>
          <FiHome />
          <span>Flats Directory</span>
        </div>
        <div className="nav-item" onClick={() => navigate('/gatekeeper/history')}>
          <FiClock />
          <span>General History</span>
        </div>
      </div>
    </>
  );
};
