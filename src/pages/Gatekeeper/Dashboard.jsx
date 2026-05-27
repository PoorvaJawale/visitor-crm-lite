import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FiPlus, FiClock, FiCheckCircle, FiXCircle, FiLogOut, 
  FiUser, FiHome, FiList, FiAlertTriangle, FiTruck, 
  FiKey, FiBriefcase, FiArrowRight, FiShield, FiTag 
} from 'react-icons/fi';
import { playGatekeeperAlert, playPanicAlarm, playOverstayAlarm } from '../../utils/audio';
import { supabase } from '../../supabaseClient';

export const Dashboard = () => {
  const navigate = useNavigate();

  const activeSocietyId = localStorage.getItem('currentGatekeeperSocietyId');
  const activeSocietyName = localStorage.getItem('currentGatekeeperSocietyName') || 'Security Station';
  const activeGuardName = localStorage.getItem('currentGatekeeperName') || 'Main Gate';

  const handleGatekeeperSignOut = async () => {
    await supabase.auth.signOut();
    localStorage.clear();
    navigate('/gatekeeper/auth');
  };
  
  // Dashboard Tabs: 'arrivals' | 'preapprovals' | 'complaints' | 'notices'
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

  // Notices Section
  const [notices, setNotices] = useState([]);
  const [societies, setSocieties] = useState([]);
  const [showAddNotice, setShowAddNotice] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeCategory, setNoticeCategory] = useState('Society announcements');
  const [noticeContent, setNoticeContent] = useState('');
  const [noticeIsPinned, setNoticeIsPinned] = useState(false);
  const [selectedNoticeSocietyId, setSelectedNoticeSocietyId] = useState('');
  const [isNoticeSubmitting, setIsNoticeSubmitting] = useState(false);
  const [noticeSearch, setNoticeSearch] = useState('');
  const [noticeFilterCategory, setNoticeFilterCategory] = useState('All');

  useEffect(() => {
    if (!activeSocietyId) {
      navigate('/gatekeeper/auth', { replace: true });
      return;
    }

    fetchVisitors();
    fetchPreApprovals();
    fetchComplaints();
    fetchNotices();
    fetchSocieties();

    // Aggressive Polling
    const interval = setInterval(() => {
      fetchVisitors();
      checkPanicAlerts();
      fetchPreApprovals();
      fetchComplaints();
      fetchNotices();
    }, 3000);

    const checkPanicAlerts = async () => {
      if (!activeSocietyId) return;

      const { data } = await supabase
        .from('panic_alerts')
        .select('*')
        .eq('status', 'active')
        .order('created_at', { ascending: false });

      if (data && data.length > 0) {
        const { data: flatsData } = await supabase
          .from('flats')
          .select('flat_number')
          .eq('society_id', activeSocietyId);

        if (flatsData && flatsData.length > 0) {
          const flatNumbers = flatsData.map(f => f.flat_number);
          const activeAlert = data.find(alert => flatNumbers.includes(alert.flat_number));
          if (activeAlert) {
            setPanicAlert(activeAlert);
            return;
          }
        }
      }
      setPanicAlert(null);
    };
    checkPanicAlerts();

    return () => clearInterval(interval);
  }, [activeSocietyId]);

  const fetchNotices = async () => {
    if (!activeSocietyId) return;

    const { data } = await supabase
      .from('notices')
      .select('*, societies(name)')
      .eq('society_id', activeSocietyId)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });
    if (data) setNotices(data);
  };

  const fetchSocieties = async () => {
    const { data } = await supabase
      .from('societies')
      .select('*')
      .order('name');
    if (data) {
      setSocieties(data);
    }
  };

  const handleNoticeSubmit = async (e) => {
    e.preventDefault();
    if (!noticeTitle || !noticeContent || !activeSocietyId) {
      alert("Title and Content are required.");
      return;
    }
    
    setIsNoticeSubmitting(true);
    try {
      const { error } = await supabase
        .from('notices')
        .insert([{
          society_id: activeSocietyId,
          title: noticeTitle,
          content: noticeContent,
          category: noticeCategory,
          is_pinned: noticeIsPinned
        }]);
        
      if (error) throw error;
      
      alert("Notice successfully published!");
      setNoticeTitle('');
      setNoticeContent('');
      setNoticeIsPinned(false);
      setShowAddNotice(false);
      fetchNotices();
    } catch(err) {
      alert("Failed to publish notice: " + err.message);
    } finally {
      setIsNoticeSubmitting(false);
    }
  };

  const handleDeleteNotice = async (id) => {
    if (window.confirm("Are you sure you want to delete this notice?")) {
      try {
        const { error } = await supabase
          .from('notices')
          .delete()
          .eq('id', id);
        if (error) throw error;
        fetchNotices();
      } catch (err) {
        alert("Failed to delete notice: " + err.message);
      }
    }
  };

  const fetchVisitors = async () => {
    if (!activeSocietyId) return;

    // Fetch flats belonging strictly to this society
    const { data: flatsData } = await supabase
      .from('flats')
      .select('flat_number')
      .eq('society_id', activeSocietyId);

    if (!flatsData || flatsData.length === 0) {
      setVisitors([]);
      return;
    }

    const flatNumbers = flatsData.map(f => f.flat_number);

    const { data } = await supabase
      .from('visitors')
      .select('*')
      .in('flat_number', flatNumbers)
      .order('created_at', { ascending: false });

    if (data) {
      let hasChanges = false;
      
      data.forEach(newV => {
        const oldStatus = prevStatusMap.current[newV.id];
        
        if (oldStatus && oldStatus === 'pending' && oldStatus !== newV.status) {
          if (newV.status === 'approved') playGatekeeperAlert('approve', newV.name, newV.flat_number);
          if (newV.status === 'rejected') playGatekeeperAlert('reject', newV.name, newV.flat_number);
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
            playOverstayAlarm();
          }
        }
      });

      setVisitors(data);
    }
  };

  const fetchPreApprovals = async () => {
    if (!activeSocietyId) return;

    const { data: flatsData } = await supabase
      .from('flats')
      .select('id')
      .eq('society_id', activeSocietyId);

    if (!flatsData || flatsData.length === 0) {
      setPreApprovals([]);
      return;
    }

    const flatIds = flatsData.map(f => f.id);

    const { data } = await supabase
      .from('pre_approvals')
      .select('*')
      .in('flat_id', flatIds)
      .order('created_at', { ascending: false });
    if (data) setPreApprovals(data);
  };

  const fetchComplaints = async () => {
    if (!activeSocietyId) return;

    const { data: flatsData } = await supabase
      .from('flats')
      .select('id')
      .eq('society_id', activeSocietyId);

    if (!flatsData || flatsData.length === 0) {
      setComplaints([]);
      return;
    }

    const flatIds = flatsData.map(f => f.id);

    const { data } = await supabase
      .from('complaints')
      .select('*')
      .in('flat_id', flatIds)
      .order('created_at', { ascending: false });
    if (data) setComplaints(data);
  };

  useEffect(() => {
    if (panicAlert) {
      playPanicAlarm(panicAlert.flat_number);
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
            playGatekeeperAlert('approve');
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
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(239, 68, 68, 0.98)', zIndex: 9999, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'white', padding: 20 }}>
          <FiAlertTriangle size={80} color="white" style={{ marginBottom: 24, animation: 'pulse 1s infinite' }} />
          <h1 style={{ fontSize: '3rem', fontWeight: 900, marginBottom: 8, letterSpacing: '0.05em' }}>⚠️ EMERGENCY SOS ⚠️</h1>
          <h2 style={{ fontSize: '2.5rem', fontWeight: 800, marginBottom: 24, backgroundColor: 'rgba(255,255,255,0.2)', padding: '8px 24px', borderRadius: 12 }}>Flat {panicAlert.flat_number}</h2>
          
          {panicAlert.latitude === 0 && panicAlert.longitude === 0 ? (
            <div style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: 32, padding: '16px 24px', border: '2px dashed white', borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.2)', maxWidth: 480, textAlign: 'center' }}>
              📍 Location: Inside Residence<br />
              <span style={{ fontSize: '0.9rem', fontWeight: 500, opacity: 0.8 }}>(Device GPS coordinates not shared by resident)</span>
            </div>
          ) : (
            <a 
              href={`https://www.google.com/maps/search/?api=1&query=${panicAlert.latitude},${panicAlert.longitude}`} 
              target="_blank" 
              rel="noreferrer"
              style={{ padding: '16px 32px', backgroundColor: 'white', color: 'var(--danger-red)', borderRadius: 30, textDecoration: 'none', fontWeight: 800, fontSize: '1.2rem', marginBottom: 32, boxShadow: '0 8px 24px rgba(0,0,0,0.2)', transition: 'transform 0.2s' }}
              onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.05)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
            >
              📍 View Live GPS Location
            </a>
          )}
          
          <button 
            onClick={dismissPanicAlert}
            style={{ padding: '14px 28px', backgroundColor: 'transparent', border: '2px solid white', color: 'white', borderRadius: 8, fontSize: '1.05rem', fontWeight: 700, cursor: 'pointer', transition: 'var(--transition)' }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'white';
              e.currentTarget.style.color = 'var(--danger-red)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = 'white';
            }}
          >
            Mark Alert as Resolved
          </button>
        </div>
      )}

      <div className="container animate-slide-up" style={{ paddingBottom: '90px' }}>
        
        {/* Main Station Header */}
        <div className="flex-between header" style={{ borderBottom: '1px solid #e5e7eb', paddingBottom: 16, marginBottom: 20, alignItems: 'center' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
              <img 
                src="/hexamad_logo.png" 
                alt="Hexamad Logo" 
                style={{ height: '60px', width: 'auto', objectFit: 'contain' }} 
              />
              <span style={{ fontSize: '0.75rem', backgroundColor: 'var(--primary-blue)', color: 'white', padding: '2px 8px', borderRadius: 4, fontWeight: 700, textTransform: 'uppercase' }}>
                Gatekeeper Station
              </span>
            </div>
            <h1 style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: 4 }}>{activeSocietyName}</h1>
            <p style={{ margin: 0, marginTop: 2 }}>📍 Main Security Desk • {activeGuardName}</p>
          </div>
          <button 
            onClick={handleGatekeeperSignOut} 
            style={{ padding: '8px 12px', background: 'transparent', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.9rem' }}
            title="Sign Out"
          >
            <FiLogOut size={24} />
          </button>
        </div>
        
        {/* Sub-navigation tabs */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, margin: '16px 0 24px 0' }}>
          <button 
            onClick={() => { setActiveMainTab('arrivals'); }} 
            style={{ backgroundColor: activeMainTab === 'arrivals' ? 'var(--primary-blue)' : '#e2e8f0', color: activeMainTab === 'arrivals' ? 'white' : 'var(--text-main)', borderRadius: 8, padding: '10px 4px', fontSize: '0.8rem', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
          >
            📋 Arrivals
          </button>
          <button 
            onClick={() => { setActiveMainTab('preapprovals'); }} 
            style={{ backgroundColor: activeMainTab === 'preapprovals' ? 'var(--primary-blue)' : '#e2e8f0', color: activeMainTab === 'preapprovals' ? 'white' : 'var(--text-main)', borderRadius: 8, padding: '10px 4px', fontSize: '0.8rem', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
          >
            🎫 Passes
          </button>
          <button 
            onClick={() => { setActiveMainTab('complaints'); }} 
            style={{ backgroundColor: activeMainTab === 'complaints' ? 'var(--primary-blue)' : '#e2e8f0', color: activeMainTab === 'complaints' ? 'white' : 'var(--text-main)', borderRadius: 8, padding: '10px 4px', fontSize: '0.8rem', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
          >
            🔧 Issues
          </button>
          <button 
            onClick={() => { setActiveMainTab('notices'); }} 
            style={{ backgroundColor: activeMainTab === 'notices' ? 'var(--primary-blue)' : '#e2e8f0', color: activeMainTab === 'notices' ? 'white' : 'var(--text-main)', borderRadius: 8, padding: '10px 4px', fontSize: '0.8rem', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
          >
            📢 Notices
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

            {/* Static Add Visitor Button at the bottom of arrivals tab */}
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 24, marginBottom: 12 }}>
              <button 
                className="btn-green btn-large" 
                style={{ maxWidth: 440, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, borderRadius: 30, boxShadow: '0 4px 14px rgba(243,112,33,0.2)' }}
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

        {/* ==================== TAB 4: SOCIETY NOTICE BOARD ==================== */}
        {activeMainTab === 'notices' && (
          <div className="animate-slide-up" style={{ paddingBottom: '20px' }}>
            <div className="flex-between" style={{ marginBottom: 16 }}>
              <h2 style={{ fontSize: '1.2rem', color: 'var(--primary-blue)', fontWeight: 800 }}>Society Announcements</h2>
              <button 
                onClick={() => setShowAddNotice(!showAddNotice)}
                style={{ backgroundColor: 'var(--primary-orange)', color: 'white', borderRadius: 20, display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px' }}
              >
                <FiPlus /> {showAddNotice ? 'View Notices' : 'Publish Notice'}
              </button>
            </div>

            {showAddNotice ? (
              <div className="card" style={{ padding: 20, border: '2px solid var(--primary-blue)' }}>
                <h3 style={{ fontSize: '1.1rem', marginBottom: 16, color: 'var(--primary-blue)', fontWeight: 800 }}>Publish a New Notice</h3>
                <form onSubmit={handleNoticeSubmit}>
                  

                  <div className="input-group">
                    <label className="input-label">Notice Title</label>
                    <input 
                      type="text" 
                      placeholder="E.g. Annual General Meeting (AGM), Lift Repair scheduled" 
                      value={noticeTitle}
                      onChange={e => setNoticeTitle(e.target.value)}
                      required
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div className="input-group">
                      <label className="input-label">Category</label>
                      <select 
                        value={noticeCategory}
                        onChange={e => setNoticeCategory(e.target.value)}
                      >
                        <option value="Society announcements">📢 Announcement</option>
                        <option value="Maintenance">🔧 Maintenance</option>
                        <option value="Events">🎉 Event</option>
                        <option value="Security">🛡️ Security</option>
                        <option value="Emergency">🚨 Emergency</option>
                      </select>
                    </div>

                    <div className="input-group" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                      <label className="input-label" style={{ marginBottom: 8 }}>Pin to Top?</label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9rem', cursor: 'pointer', fontWeight: 600 }}>
                        <input 
                          type="checkbox" 
                          checked={noticeIsPinned}
                          onChange={e => setNoticeIsPinned(e.target.checked)}
                          style={{ width: 'auto', margin: 0 }}
                        /> Pin Notice
                      </label>
                    </div>
                  </div>

                  <div className="input-group">
                    <label className="input-label">Detailed Content</label>
                    <textarea 
                      rows="5" 
                      placeholder="Write the full notice text here. Be detailed so residents have all information."
                      value={noticeContent}
                      onChange={e => setNoticeContent(e.target.value)}
                      required
                    />
                  </div>

                  <div style={{ display: 'flex', gap: 12 }}>
                    <button type="submit" disabled={isNoticeSubmitting} className="btn-green" style={{ flex: 1, padding: 12 }}>
                      {isNoticeSubmitting ? 'Publishing...' : '📢 Publish Notice'}
                    </button>
                    <button type="button" onClick={() => setShowAddNotice(false)} className="btn-outline" style={{ flex: 1, padding: 12 }}>
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div>
                {/* Search and Filters */}
                <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                  <div style={{ position: 'relative', flex: 1 }}>
                    <input 
                      type="text" 
                      placeholder="Search notices..." 
                      value={noticeSearch}
                      onChange={e => setNoticeSearch(e.target.value)}
                      style={{ padding: '10px 10px 10px 14px', fontSize: '0.85rem', margin: 0 }}
                    />
                  </div>
                  
                  <select 
                    value={noticeFilterCategory} 
                    onChange={e => setNoticeFilterCategory(e.target.value)}
                    style={{ width: '120px', padding: '10px', fontSize: '0.85rem', appearance: 'none', backgroundColor: 'white' }}
                  >
                    <option value="All">All Categories</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Events">Events</option>
                    <option value="Security">Security</option>
                    <option value="Emergency">Emergency</option>
                    <option value="Society announcements">Announcements</option>
                  </select>
                </div>

                {/* Notice Cards List */}
                {notices.filter(n => {
                  const matchSearch = n.title.toLowerCase().includes(noticeSearch.toLowerCase()) || n.content.toLowerCase().includes(noticeSearch.toLowerCase());
                  const matchCat = noticeFilterCategory === 'All' || n.category === noticeFilterCategory;
                  return matchSearch && matchCat;
                }).length === 0 ? (
                  <div className="card text-center" style={{ padding: '40px 20px', border: 'none', boxShadow: 'none' }}>
                    <p style={{ color: 'var(--text-muted)' }}>No society notices match your criteria.</p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {notices.filter(n => {
                      const matchSearch = n.title.toLowerCase().includes(noticeSearch.toLowerCase()) || n.content.toLowerCase().includes(noticeSearch.toLowerCase());
                      const matchCat = noticeFilterCategory === 'All' || n.category === noticeFilterCategory;
                      return matchSearch && matchCat;
                    }).map(notice => (
                      <div 
                        key={notice.id} 
                        className="card" 
                        style={{ 
                          borderLeft: notice.is_pinned ? '4px solid var(--primary-orange)' : '1px solid #cbd5e1',
                          backgroundColor: notice.is_pinned ? '#fffcf9' : 'white',
                          padding: 16
                        }}
                      >
                        <div className="flex-between">
                          <div>
                            <span style={{ 
                              fontSize: '0.7rem', 
                              backgroundColor: notice.category === 'Emergency' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(13, 42, 106, 0.08)',
                              color: notice.category === 'Emergency' ? 'var(--danger-red)' : 'var(--primary-blue)',
                              padding: '2px 8px', 
                              borderRadius: 4, 
                              fontWeight: 700,
                              marginRight: 6
                            }}>
                              {notice.category}
                            </span>
                            <span style={{ fontSize: '0.7rem', backgroundColor: '#e2e8f0', color: 'var(--text-main)', padding: '2px 8px', borderRadius: 4, fontWeight: 600 }}>
                              {notice.societies?.name || 'All'}
                            </span>
                          </div>
                          
                          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                            {notice.is_pinned && <span style={{ fontSize: '0.7rem', color: 'var(--primary-orange)', fontWeight: 800 }}>📌 PINNED</span>}
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                              {new Date(notice.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                            </span>
                            <button 
                              onClick={() => handleDeleteNotice(notice.id)}
                              style={{ background: 'transparent', color: 'var(--danger-red)', padding: 0, fontSize: '0.8rem', fontWeight: 600 }}
                            >
                              Delete
                            </button>
                          </div>
                        </div>

                        <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: '8px 0', color: 'var(--text-main)' }}>{notice.title}</h3>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.4', whiteSpace: 'pre-line' }}>{notice.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        
        {/* Simple Professional Footer */}
        <div style={{ marginTop: 40, borderTop: '1px solid #f1f5f9', paddingTop: 16, paddingBottom: 16, fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center' }}>
          © 2026 Hexamad Digital
        </div>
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
