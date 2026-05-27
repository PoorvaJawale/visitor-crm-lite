import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FiBell, FiLogOut, FiCheckCircle, FiXCircle, FiPhoneCall, 
  FiUsers, FiTruck, FiShield, FiPlus, FiSearch, FiFlag, 
  FiFileText, FiTag, FiBriefcase, FiCornerDownRight, 
  FiGlobe, FiShare2, FiGrid, FiTrash2, FiAlertCircle, FiHome 
} from 'react-icons/fi';
import { playHomeownerAlert } from '../../utils/audio';
import { supabase, getFlatNumberVariants } from '../../supabaseClient';
import { PanicButton } from '../../components/PanicButton';

export const ResidentDashboard = () => {
  const navigate = useNavigate();
  const [activeSubTab, setActiveSubTab] = useState('home'); // 'home' | 'preapprove' | 'notices' | 'complaints' | 'neighbors'
  const [notifications, setNotifications] = useState([]);
  const [visitorAlerts, setVisitorAlerts] = useState([]); // Gatekeeper pending alerts
  const [history, setHistory] = useState([]);
  
  // Active Resident State
  const [resident, setResident] = useState({ 
    name: '', 
    flat: '', 
    flatId: '', 
    societyId: '', 
    societyName: '', 
    role: '' 
  });
  
  // Multi-property & Switcher State
  const [myProperties, setMyProperties] = useState([]);
  const [showPropertySwitcher, setShowPropertySwitcher] = useState(false);
  const [showAddPropertyModal, setShowAddPropertyModal] = useState(false);
  
  // Add Property Fields
  const [societies, setSocieties] = useState([]);
  const [selectedSocietyId, setSelectedSocietyId] = useState('');
  const [customSocietyName, setCustomSocietyName] = useState('');
  const [newFlatNumber, setNewFlatNumber] = useState('');
  const [occupancyRole, setOccupancyRole] = useState('family_member');
  const [occupancyStatus, setOccupancyStatus] = useState('Occupied');
  const [modalError, setModalError] = useState('');
  const [isModalSubmitting, setIsModalSubmitting] = useState(false);

  // Pre-Approval State
  const [preApprovals, setPreApprovals] = useState([]);
  const [showPreApproveForm, setShowPreApproveForm] = useState(false);
  const [preName, setPreName] = useState('');
  const [preType, setPreType] = useState('Delivery'); // 'Delivery' | 'Guest' | 'Cab' | 'Service' | 'Daily helper'
  const [prePhone, setPrePhone] = useState('');
  const [preVehicle, setPreVehicle] = useState('');
  const [preExpectedTime, setPreExpectedTime] = useState('');
  const [preInstructions, setPreInstructions] = useState('');
  const [preApprovalType, setPreApprovalType] = useState('Allow Direct Entry'); // 'Allow Direct Entry' | 'Keep Parcel at Gate'
  
  // Notices State
  const [notices, setNotices] = useState([]);
  const [noticeSearch, setNoticeSearch] = useState('');
  const [noticeCategory, setNoticeCategory] = useState('All');

  // Complaints State
  const [complaints, setComplaints] = useState([]);
  const [showComplaintForm, setShowComplaintForm] = useState(false);
  const [compTitle, setCompTitle] = useState('');
  const [compCategory, setCompCategory] = useState('Parking');
  const [compDescription, setCompDescription] = useState('');
  const [compImageUrl, setCompImageUrl] = useState('');

  // Neighbors State
  const [neighbors, setNeighbors] = useState([]);
  const [neighborSearch, setNeighborSearch] = useState('');

  // Vehicles State
  const [vehicles, setVehicles] = useState([]);
  const [guardPhone, setGuardPhone] = useState('');
  const [showAddVehicle, setShowAddVehicle] = useState(false);
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [vehicleType, setVehicleType] = useState('Car');
  const [parkingNumber, setParkingNumber] = useState('');
  const [isVehicleSubmitting, setIsVehicleSubmitting] = useState(false);

  const prevPendingIds = useRef(new Set());

  // Load User and Properties
  const loadUserData = async () => {
    const flat = localStorage.getItem('currentResidentFlat');
    const name = localStorage.getItem('currentResidentName');
    const flatId = localStorage.getItem('currentResidentFlatId');
    const societyId = localStorage.getItem('currentResidentSocietyId');
    const societyName = localStorage.getItem('currentResidentSocietyName');
    const role = localStorage.getItem('currentResidentRole');

    if (!flat || !flatId) {
      // Redirect to Auth if credentials missing
      navigate('/resident', { replace: true });
      return;
    }

    setResident({ flat, name, flatId, societyId, societyName, role });

    if (societyId) {
      const { data: socData } = await supabase
        .from('societies')
        .select('phone')
        .eq('id', societyId)
        .maybeSingle();
      if (socData) {
        setGuardPhone(socData.phone || '');
      }
    }

    // Fetch user's registered properties (to enable switcher)
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      const { data: members, error } = await supabase
        .from('flat_members')
        .select('*, flats(*, societies(*))')
        .eq('user_id', session.user.id);
      
      if (members) {
        setMyProperties(members);
      }
    }
  };

  useEffect(() => {
    loadUserData();
    fetchSocieties();
  }, [navigate]);

  // Load data relevant to active property & society
  useEffect(() => {
    if (!resident.flatId) return;

    fetchMyVisitors();
    fetchPreApprovals();
    fetchNotices();
    fetchComplaints();
    fetchNeighbors();
    fetchNotifications();
    fetchVehicles();

    // Set polling interval
    const interval = setInterval(() => {
      fetchMyVisitors();
      fetchPreApprovals();
      fetchComplaints();
      fetchNotifications();
      fetchVehicles();
    }, 4000);

    return () => clearInterval(interval);
  }, [resident.flatId, resident.societyId, resident.flat]);

  const fetchSocieties = async () => {
    try {
      const { data } = await supabase.from('societies').select('*').order('name');
      if (data) {
        setSocieties(data);
        if (data.length > 0) {
          setSelectedSocietyId(data[0].id);
        } else {
          setSelectedSocietyId('new');
        }
      } else {
        setSocieties([]);
        setSelectedSocietyId('new');
      }
    } catch (e) {
      console.error(e);
      setSocieties([]);
      setSelectedSocietyId('new');
    }
  };

  const fetchMyVisitors = async () => {
    const variants = getFlatNumberVariants(resident.flat);
    const { data } = await supabase
      .from('visitors')
      .select('*')
      .in('flat_number', variants)
      .order('created_at', { ascending: false });

    if (data) {
      const currentPending = data.filter(v => v.status === 'pending');
      setVisitorAlerts(currentPending);
      setHistory(data.filter(v => v.status !== 'pending'));

      // Sound alert check
      let newPendingFound = false;
      const currentPendingIds = new Set(currentPending.map(v => v.id));
      currentPending.forEach(v => {
        if (!prevPendingIds.current.has(v.id)) {
          newPendingFound = true;
        }
      });
      if (newPendingFound) {
        const newlyAdded = currentPending.find(v => !prevPendingIds.current.has(v.id));
        playHomeownerAlert(newlyAdded ? newlyAdded.name : '');
      }
      prevPendingIds.current = currentPendingIds;
    }
  };

  const fetchPreApprovals = async () => {
    const { data } = await supabase
      .from('pre_approvals')
      .select('*')
      .eq('flat_id', resident.flatId)
      .order('created_at', { ascending: false });
    if (data) setPreApprovals(data);
  };

  const fetchNotices = async () => {
    if (!resident.societyId) return;
    const { data } = await supabase
      .from('notices')
      .select('*')
      .eq('society_id', resident.societyId)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });
    if (data) setNotices(data);
  };

  const fetchComplaints = async () => {
    const { data } = await supabase
      .from('complaints')
      .select('*')
      .eq('flat_id', resident.flatId)
      .order('created_at', { ascending: false });
    if (data) setComplaints(data);
  };

  const fetchNeighbors = async () => {
    if (!resident.societyId) return;
    const { data } = await supabase
      .from('flats')
      .select('*, flat_members(name, role, phone)')
      .eq('society_id', resident.societyId)
      .neq('flat_number', resident.flat);
    if (data) setNeighbors(data);
  };

  const fetchNotifications = async () => {
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('flat_id', resident.flatId)
      .order('created_at', { ascending: false })
      .limit(10);
    if (data) setNotifications(data);
  };

  const fetchVehicles = async () => {
    if (!resident.flat) return;
    const { data } = await supabase
      .from('vehicles')
      .select('*')
      .eq('flat_number', resident.flat);
    if (data) setVehicles(data);
  };

  const handleVehicleSubmit = async (e) => {
    e.preventDefault();
    if (!vehicleNumber) return;

    setIsVehicleSubmitting(true);
    try {
      const { error } = await supabase
        .from('vehicles')
        .insert([{
          vehicle_number: vehicleNumber.toUpperCase().trim(),
          type: vehicleType,
          parking_number: parkingNumber.toUpperCase().trim() || null,
          flat_number: resident.flat
        }]);

      if (error) throw error;

      alert("Vehicle registered successfully!");
      setVehicleNumber('');
      setParkingNumber('');
      setShowAddVehicle(false);
      fetchVehicles();
    } catch(err) {
      alert("Failed to register vehicle. Ensure the plate number is unique.");
    } finally {
      setIsVehicleSubmitting(false);
    }
  };

  const handleDeleteVehicle = async (id) => {
    if (window.confirm("Are you sure you want to remove this vehicle?")) {
      try {
        const { error } = await supabase
          .from('vehicles')
          .delete()
          .eq('id', id);
        if (error) throw error;
        fetchVehicles();
      } catch (err) {
        alert("Failed to remove vehicle: " + err.message);
      }
    }
  };

  // Auth & Session Management
  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.clear();
    navigate('/resident');
  };

  const handlePropertySwitch = (prop) => {
    localStorage.setItem('currentResidentFlat', prop.flats.flat_number);
    localStorage.setItem('currentResidentName', prop.name);
    localStorage.setItem('currentResidentFlatId', prop.flat_id);
    localStorage.setItem('currentResidentSocietyId', prop.flats.society_id);
    localStorage.setItem('currentResidentSocietyName', prop.flats.societies.name);
    localStorage.setItem('currentResidentRole', prop.role);

    // Refresh layout state
    setResident({
      flat: prop.flats.flat_number,
      name: prop.name,
      flatId: prop.flat_id,
      societyId: prop.flats.society_id,
      societyName: prop.flats.societies.name,
      role: prop.role
    });
    setShowPropertySwitcher(false);
  };

  const handleLeaveProperty = async (propId) => {
    if (!window.confirm("Are you sure you want to remove this property from your account?")) return;
    try {
      const { error } = await supabase.from('flat_members').delete().eq('id', propId);
      if (error) throw error;

      alert("Property successfully removed.");
      // Check remaining properties
      const { data: { session } } = await supabase.auth.getSession();
      const { data: members } = await supabase
        .from('flat_members')
        .select('*, flats(*, societies(*))')
        .eq('user_id', session?.user.id);
      
      if (members && members.length > 0) {
        setMyProperties(members);
        handlePropertySwitch(members[0]);
      } else {
        localStorage.clear();
        navigate('/resident');
      }
    } catch (e) {
      alert("Error leaving property: " + e.message);
    }
  };

  const handleAddProperty = async (e) => {
    e.preventDefault();
    setModalError('');
    setIsModalSubmitting(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("No active user session.");

      if (!customSocietyName) {
        throw new Error("Building/Society Name is required.");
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

      const rawFlatUpper = newFlatNumber.toUpperCase().trim();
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

      // Add as member
      const { data: member, error: memberErr } = await supabase
        .from('flat_members')
        .insert([{
          flat_id: flat.id,
          user_id: session.user.id,
          name: resident.name,
          role: occupancyRole,
          occupancy_status: occupancyStatus
        }])
        .select('*, flats(*, societies(*))')
        .single();

      if (memberErr) throw memberErr;

      // Reset fields
      setNewFlatNumber('');
      setCustomSocietyName('');
      setShowAddPropertyModal(false);
      
      // Refresh properties list
      loadUserData();
      // Switch active flat to newly added flat
      handlePropertySwitch(member);

    } catch (err) {
      setModalError(err.message || "Failed to add property.");
    } finally {
      setIsModalSubmitting(false);
    }
  };

  // Submit Pre-Approval
  const handlePreApproveSubmit = async (e) => {
    e.preventDefault();
    if (!preName || !preExpectedTime) {
      alert("Name and Expected Date & Time are required.");
      return;
    }

    const generatedOtp = preApprovalType === 'Keep Parcel at Gate' 
      ? Math.floor(1000 + Math.random() * 9000).toString() 
      : null;

    try {
      const { data, error } = await supabase.from('pre_approvals').insert([{
        flat_id: resident.flatId,
        flat_number: resident.flat,
        visitor_name: preName,
        visitor_type: preType,
        phone_number: prePhone || null,
        vehicle_number: preVehicle || null,
        expected_time: preExpectedTime,
        instructions: preInstructions || null,
        approval_type: preApprovalType,
        otp: generatedOtp,
        delivery_status: preApprovalType === 'Keep Parcel at Gate' ? 'Pending Pickup' : null
      }]).select().single();

      if (error) throw error;

      // Add Notification
      await supabase.from('notifications').insert([{
        flat_id: resident.flatId,
        title: preApprovalType === 'Keep Parcel at Gate' ? 'New Parcel Pre-Approved' : 'Visitor Pre-Approved',
        message: `${preName} (${preType}) has been pre-approved. Delivery Type: ${preApprovalType}.`,
        type: preApprovalType === 'Keep Parcel at Gate' ? 'parcel' : 'visitor'
      }]);

      alert("Pre-approval successfully created!");
      setShowPreApproveForm(false);
      setPreName('');
      setPrePhone('');
      setPreVehicle('');
      setPreExpectedTime('');
      setPreInstructions('');
      setPreApprovalType('Allow Direct Entry');
      fetchPreApprovals();
      fetchNotifications();

    } catch (e) {
      alert("Error: " + e.message);
    }
  };

  const handleCancelPreApproval = async (id) => {
    if (!window.confirm("Are you sure you want to cancel this pre-approval?")) return;
    await supabase.from('pre_approvals').delete().eq('id', id);
    fetchPreApprovals();
  };

  // Submit Complaint
  const handleComplaintSubmit = async (e) => {
    e.preventDefault();
    if (!compTitle || !compDescription) {
      alert("Title and Description are required.");
      return;
    }

    try {
      const { error } = await supabase.from('complaints').insert([{
        flat_id: resident.flatId,
        flat_number: resident.flat,
        title: compTitle,
        category: compCategory,
        description: compDescription,
        image_url: compImageUrl || null,
        status: 'Open'
      }]);

      if (error) throw error;

      await supabase.from('notifications').insert([{
        flat_id: resident.flatId,
        title: 'New Complaint Raised',
        message: `Complaint regarding ${compCategory} has been raised: ${compTitle}`,
        type: 'complaint'
      }]);

      alert("Complaint successfully raised!");
      setShowComplaintForm(false);
      setCompTitle('');
      setCompDescription('');
      setCompImageUrl('');
      fetchComplaints();
      fetchNotifications();
    } catch (e) {
      alert("Error: " + e.message);
    }
  };

  // Mark notifications as read
  const handleMarkNotificationRead = async (id) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    fetchNotifications();
  };

  const formatTime = (isoString) => {
    if (!isoString) return '';
    const d = new Date(isoString);
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Filter Notices
  const filteredNotices = notices.filter(n => {
    const matchesSearch = n.title.toLowerCase().includes(noticeSearch.toLowerCase()) || n.content.toLowerCase().includes(noticeSearch.toLowerCase());
    const matchesCat = noticeCategory === 'All' || n.category === noticeCategory;
    return matchesSearch && matchesCat;
  });

  // Filter Neighbors
  const filteredNeighbors = neighbors.filter(n => 
    n.flat_number.toLowerCase().includes(neighborSearch.toLowerCase()) ||
    (n.flat_members && n.flat_members.some(m => m.name.toLowerCase().includes(neighborSearch.toLowerCase())))
  );

  return (
    <div className="container animate-slide-up" style={{ paddingBottom: '100px' }}>
      
      {/* 1. Header with Society & Property Switcher */}
      <div className="flex-between header" style={{ borderBottom: '1px solid #e5e7eb', paddingBottom: 16, marginBottom: 20, alignItems: 'center' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <img 
              src="/hexamad_logo.png" 
              alt="Hexamad Logo" 
              style={{ height: '24px', width: 'auto', objectFit: 'contain' }} 
            />
            <span style={{ fontSize: '0.8rem', backgroundColor: 'var(--primary-blue)', color: 'white', padding: '2px 8px', borderRadius: 4, fontWeight: 700, textTransform: 'uppercase' }}>
              {resident.role === 'owner' ? 'Owner' : resident.role === 'tenant' ? 'Tenant' : 'Family Member'}
            </span>
            <span style={{ fontSize: '0.8rem', backgroundColor: '#e2e8f0', color: 'var(--text-main)', padding: '2px 8px', borderRadius: 4, fontWeight: 600 }}>
              {resident.societyName}
            </span>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
            <h1 style={{ fontSize: '1.6rem', fontWeight: 800 }}>Flat {resident.flat}</h1>
            <button 
              onClick={() => setShowPropertySwitcher(!showPropertySwitcher)}
              style={{ background: '#f3f4f6', color: 'var(--primary-blue)', border: 'none', padding: '4px 10px', fontSize: '0.75rem', borderRadius: 20, display: 'flex', alignItems: 'center', gap: 4 }}
            >
              <FiGlobe /> Switch Property
            </button>
          </div>
          <p style={{ margin: 0, marginTop: 2 }}>{resident.name}</p>
        </div>

        <button onClick={handleLogout} style={{ padding: '8px 12px', background: 'transparent', color: 'var(--text-muted)' }}>
          <FiLogOut size={24} />
        </button>
      </div>

      {/* Property Switcher Overlay Modal */}
      {showPropertySwitcher && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div className="card" style={{ width: '90%', maxWidth: 440, backgroundColor: 'white', padding: 24, borderRadius: 16 }}>
            <div className="flex-between" style={{ marginBottom: 16 }}>
              <h2 style={{ fontSize: '1.2rem', color: 'var(--primary-blue)', fontWeight: 800 }}>My Properties</h2>
              <button onClick={() => setShowPropertySwitcher(false)} style={{ background: 'transparent', color: 'var(--text-muted)' }}>✕</button>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 240, overflowY: 'auto', marginBottom: 16 }}>
              {myProperties.map(prop => (
                <div 
                  key={prop.id} 
                  style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center',
                    padding: '12px 16px', 
                    borderRadius: 10, 
                    border: prop.flat_id === resident.flatId ? '2px solid var(--primary-orange)' : '1px solid #e5e7eb',
                    backgroundColor: prop.flat_id === resident.flatId ? 'rgba(243, 112, 33, 0.05)' : '#f9fafb',
                    cursor: 'pointer'
                  }}
                  onClick={() => handlePropertySwitch(prop)}
                >
                  <div>
                    <h4 style={{ margin: 0, fontSize: '1rem', color: 'var(--text-main)' }}>Flat {prop.flats.flat_number}</h4>
                    <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>{prop.flats.societies.name}</p>
                    <span style={{ fontSize: '0.7rem', color: 'var(--primary-blue)', fontWeight: 700, textTransform: 'uppercase' }}>Status: {prop.occupancy_status}</span>
                  </div>
                  
                  {myProperties.length > 1 && (
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleLeaveProperty(prop.id); }}
                      style={{ background: 'transparent', color: 'var(--danger-red)', padding: 4 }}
                      title="Remove Property"
                    >
                      <FiTrash2 size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <button 
              onClick={() => { setShowPropertySwitcher(false); setShowAddPropertyModal(true); }}
              className="btn-large btn-outline" 
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
            >
              <FiPlus /> Add Another Property
            </button>
          </div>
        </div>
      )}

      {/* Add Property Modal */}
      {showAddPropertyModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1001, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div className="card" style={{ width: '90%', maxWidth: 440, backgroundColor: 'white', padding: 24, borderRadius: 16 }}>
            <div className="flex-between" style={{ marginBottom: 16 }}>
              <h2 style={{ fontSize: '1.2rem', color: 'var(--primary-blue)', fontWeight: 800 }}>Add Property</h2>
              <button onClick={() => setShowAddPropertyModal(false)} style={{ background: 'transparent', color: 'var(--text-muted)' }}>✕</button>
            </div>

            {modalError && (
              <p style={{ color: 'var(--danger-red)', fontSize: '0.85rem', marginBottom: 12 }}>⚠️ {modalError}</p>
            )}

            <form onSubmit={handleAddProperty}>
              <div className="input-group">
                <label className="input-label">Building / Society Name</label>
                <input 
                  type="text" 
                  placeholder="E.g. Prestige Palms Complex" 
                  value={customSocietyName}
                  onChange={e => setCustomSocietyName(e.target.value)}
                  required
                />
              </div>

              <div className="input-group">
                <label className="input-label">Flat Number</label>
                <input 
                  type="text" 
                  placeholder="E.g. B-202" 
                  value={newFlatNumber}
                  onChange={e => setNewFlatNumber(e.target.value.toUpperCase())}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="input-group">
                  <label className="input-label">Role</label>
                  <select value={occupancyRole} onChange={e => setOccupancyRole(e.target.value)} style={{ backgroundColor: '#f8fbfa' }}>
                    <option value="owner">Owner</option>
                    <option value="tenant">Tenant</option>
                    <option value="family_member">Family Member</option>
                  </select>
                </div>
                <div className="input-group">
                  <label className="input-label">Occupancy</label>
                  <select value={occupancyStatus} onChange={e => setOccupancyStatus(e.target.value)} style={{ backgroundColor: '#f8fbfa' }}>
                    <option value="Occupied">Occupied</option>
                    <option value="Vacant">Vacant</option>
                    <option value="Rented">Rented</option>
                    <option value="Under Maintenance">Under Maint.</option>
                  </select>
                </div>
              </div>

              <button type="submit" disabled={isModalSubmitting} className="btn-large btn-green" style={{ marginTop: 12 }}>
                {isModalSubmitting ? 'Linking...' : 'Add Property'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Main Tabs Navigation */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 24, overflowX: 'auto', paddingBottom: 4 }}>
        <button 
          onClick={() => setActiveSubTab('home')} 
          style={{ flex: '1 0 auto', padding: '10px 16px', backgroundColor: activeSubTab === 'home' ? 'var(--primary-blue)' : '#e2e8f0', color: activeSubTab === 'home' ? 'white' : 'var(--text-main)', borderRadius: 20 }}
        >
          🚨 Alerts & SOS
        </button>
        <button 
          onClick={() => setActiveSubTab('preapprove')} 
          style={{ flex: '1 0 auto', padding: '10px 16px', backgroundColor: activeSubTab === 'preapprove' ? 'var(--primary-blue)' : '#e2e8f0', color: activeSubTab === 'preapprove' ? 'white' : 'var(--text-main)', borderRadius: 20 }}
        >
          🎫 Pre-Approve
        </button>
        <button 
          onClick={() => setActiveSubTab('vehicles')} 
          style={{ flex: '1 0 auto', padding: '10px 16px', backgroundColor: activeSubTab === 'vehicles' ? 'var(--primary-blue)' : '#e2e8f0', color: activeSubTab === 'vehicles' ? 'white' : 'var(--text-main)', borderRadius: 20 }}
        >
          🚗 My Vehicles
        </button>
        <button 
          onClick={() => setActiveSubTab('notices')} 
          style={{ flex: '1 0 auto', padding: '10px 16px', backgroundColor: activeSubTab === 'notices' ? 'var(--primary-blue)' : '#e2e8f0', color: activeSubTab === 'notices' ? 'white' : 'var(--text-main)', borderRadius: 20 }}
        >
          📋 Notices
        </button>
        <button 
          onClick={() => setActiveSubTab('complaints')} 
          style={{ flex: '1 0 auto', padding: '10px 16px', backgroundColor: activeSubTab === 'complaints' ? 'var(--primary-blue)' : '#e2e8f0', color: activeSubTab === 'complaints' ? 'white' : 'var(--text-main)', borderRadius: 20 }}
        >
          🔧 Complaints
        </button>
        <button 
          onClick={() => setActiveSubTab('neighbors')} 
          style={{ flex: '1 0 auto', padding: '10px 16px', backgroundColor: activeSubTab === 'neighbors' ? 'var(--primary-blue)' : '#e2e8f0', color: activeSubTab === 'neighbors' ? 'white' : 'var(--text-main)', borderRadius: 20 }}
        >
          📞 Neighbors
        </button>
      </div>

      {/* ==================== SUB-TAB 1: ALERTS & SOS ==================== */}
      {activeSubTab === 'home' && (
        <div className="animate-slide-up">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 24 }}>
            <div style={{ 
              background: 'linear-gradient(135deg, var(--primary-blue) 0%, #06193d 100%)', 
              color: 'white', 
              padding: '20px', 
              borderRadius: '16px', 
              boxShadow: '0 4px 20px rgba(13, 42, 106, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div>
                <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', opacity: 0.8, fontWeight: 600 }}>Main Gate & Society Admin</span>
                <h4 style={{ margin: '6px 0 0 0', fontSize: '1.25rem', fontWeight: 800 }}>
                  {guardPhone ? `📞 ${guardPhone}` : 'No phone registered'}
                </h4>
              </div>
              <div style={{ backgroundColor: 'rgba(255, 255, 255, 0.15)', padding: 10, borderRadius: 12 }}>
                <FiPhoneCall size={22} />
              </div>
            </div>

            <button 
              onClick={() => navigate('/resident/helpers')} 
              style={{ 
                backgroundColor: 'var(--primary-blue)', 
                color: 'white', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                gap: 10, 
                padding: '14px 16px', 
                borderRadius: 12, 
                fontWeight: 600,
                fontSize: '0.9rem',
                border: 'none',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                width: '100%'
              }}
            >
              <FiUsers size={18} />
              <span>Daily Staff Logs</span>
            </button>
          </div>

          <PanicButton flatNumber={resident.flat} />

          {/* Dynamic Notifications drawer inside page */}
          <div className="card" style={{ marginTop: 24, padding: 20 }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary-blue)', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}><FiBell /> Live Notification Feed</h3>
            {notifications.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No recent notifications.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {notifications.map(notif => (
                  <div 
                    key={notif.id} 
                    style={{ 
                      padding: 10, 
                      borderRadius: 8, 
                      backgroundColor: notif.is_read ? '#f9fafb' : 'rgba(243, 112, 33, 0.08)',
                      borderLeft: notif.is_read ? '3px solid #d1d5db' : '3px solid var(--primary-orange)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start'
                    }}
                  >
                    <div>
                      <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>{notif.title}</h4>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>{notif.message}</p>
                      <span style={{ fontSize: '0.7rem', color: '#9ca3af' }}>{formatTime(notif.created_at)}</span>
                    </div>
                    {!notif.is_read && (
                      <button 
                        onClick={() => handleMarkNotificationRead(notif.id)} 
                        style={{ fontSize: '0.7rem', padding: '2px 6px', background: '#f3f4f6', color: 'var(--text-main)' }}
                      >
                        Read
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pending Visitors */}
          <h3 style={{ marginTop: 24, marginBottom: 12, color: 'var(--text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Pending Arrivals</h3>
          {visitorAlerts.length === 0 ? (
            <div className="card text-center" style={{ padding: '30px 20px', backgroundColor: 'transparent', border: '2px dashed #e5e7eb', boxShadow: 'none' }}>
              <p style={{ color: 'var(--text-muted)' }}>No visitors waiting at gate right now.</p>
            </div>
          ) : (
            <div className="grid-list">
              {visitorAlerts.map(v => (
                <div key={v.id} className="card" style={{ borderLeft: '4px solid var(--warning-yellow)', cursor: 'pointer' }} onClick={() => navigate(`/resident/alert/${v.id}`)}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    <div style={{ width: 56, height: 56, borderRadius: 8, backgroundColor: '#f3f4f6', overflow: 'hidden', flexShrink: 0 }}>
                      {v.photo_url ? <img src={v.photo_url} alt="Visitor" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <div className="flex-center" style={{ height: '100%' }}>👤</div>}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div className="flex-between">
                        <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>{v.name}</h4>
                        <span style={{ fontSize: '0.7rem', color: 'var(--warning-yellow)', fontWeight: 800 }}>Ringing...</span>
                      </div>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '2px 0 6px 0' }}>{v.purpose} • {v.phone_number}</p>
                      <button className="btn-green" style={{ width: '100%', padding: '6px', fontSize: '0.8rem' }}>Respond to Alert</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Historical Logs */}
          <h3 style={{ marginTop: 24, marginBottom: 12, color: 'var(--text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Recent Gate Logs</h3>
          {history.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No past logs.</p>
          ) : (
            <div className="grid-list">
              {history.slice(0, 5).map(v => (
                <div key={v.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 6, backgroundColor: '#f3f4f6', overflow: 'hidden', flexShrink: 0 }}>
                    {v.photo_url ? <img src={v.photo_url} alt="V" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <div className="flex-center" style={{ height: '100%' }}>👤</div>}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div className="flex-between">
                      <h4 style={{ margin: 0, fontSize: '0.9rem' }}>{v.name}</h4>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{formatTime(v.created_at)}</span>
                    </div>
                    <div className="flex-between" style={{ marginTop: 4 }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{v.purpose}</span>
                      <span style={{ 
                        fontSize: '0.75rem', 
                        fontWeight: 700,
                        color: v.status === 'approved' ? 'var(--success-green)' : 'var(--danger-red)' 
                      }}>
                        {v.status === 'approved' ? '✓ Entered' : '✕ Rejected'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-TAB 2: PRE-APPROVE VISITORS & PARCELS ==================== */}
      {activeSubTab === 'preapprove' && (
        <div className="animate-slide-up">
          <div className="flex-between" style={{ marginBottom: 16 }}>
            <h2 style={{ fontSize: '1.2rem', color: 'var(--primary-blue)', fontWeight: 800 }}>Pre-Approved Passes</h2>
            <button 
              onClick={() => setShowPreApproveForm(!showPreApproveForm)}
              style={{ backgroundColor: 'var(--primary-orange)', color: 'white', borderRadius: 20, display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px' }}
            >
              <FiPlus /> {showPreApproveForm ? 'View Passes' : 'Create Pass'}
            </button>
          </div>

          {showPreApproveForm ? (
            <div className="card" style={{ padding: '24px 20px' }}>
              <h3 style={{ fontSize: '1.1rem', marginBottom: 16, color: 'var(--primary-blue)' }}>New Pre-Approval Form</h3>
              <form onSubmit={handlePreApproveSubmit}>
                
                <div className="input-group">
                  <label className="input-label">Visitor Name</label>
                  <input 
                    type="text" 
                    placeholder="E.g. Delivery agent name, Uncle Bob" 
                    value={preName} 
                    onChange={e => setPreName(e.target.value)} 
                    required 
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="input-group">
                    <label className="input-label">Visitor Type</label>
                    <select value={preType} onChange={e => setPreType(e.target.value)} style={{ appearance: 'none', backgroundColor: '#f8fbfa' }}>
                      <option value="Delivery">📦 Delivery</option>
                      <option value="Guest">👥 Guest</option>
                      <option value="Cab">🚗 Cab / Taxi</option>
                      <option value="Service">🔧 Service Personnel</option>
                      <option value="Daily helper">🧹 Daily Helper</option>
                    </select>
                  </div>

                  <div className="input-group">
                    <label className="input-label">Approval Action</label>
                    <select value={preApprovalType} onChange={e => setPreApprovalType(e.target.value)} style={{ appearance: 'none', backgroundColor: '#f8fbfa' }}>
                      <option value="Allow Direct Entry">Allow Direct Entry</option>
                      <option value="Keep Parcel at Gate">Keep Parcel with Watchman</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="input-group">
                    <label className="input-label">Phone Number (Optional)</label>
                    <input 
                      type="tel" 
                      placeholder="10-digit number" 
                      value={prePhone} 
                      onChange={e => setPrePhone(e.target.value.replace(/\D/g,''))} 
                    />
                  </div>

                  <div className="input-group">
                    <label className="input-label">Vehicle Number (Optional)</label>
                    <input 
                      type="text" 
                      placeholder="E.g. KA-01-MJ-5678" 
                      value={preVehicle} 
                      onChange={e => setPreVehicle(e.target.value.toUpperCase())} 
                    />
                  </div>
                </div>

                <div className="input-group">
                  <label className="input-label">Expected Date & Time</label>
                  <input 
                    type="datetime-local" 
                    value={preExpectedTime} 
                    onChange={e => setPreExpectedTime(e.target.value)} 
                    required 
                  />
                </div>

                <div className="input-group">
                  <label className="input-label">Special Instructions for Watchman</label>
                  <textarea 
                    rows="3" 
                    placeholder="E.g. Please leave the box in the lobby, or allow entry directly."
                    value={preInstructions} 
                    onChange={e => setPreInstructions(e.target.value)}
                  />
                </div>

                <button type="submit" className="btn-large btn-green" style={{ marginTop: 12 }}>
                  Generate Pre-Approved Pass
                </button>
              </form>
            </div>
          ) : (
            <div>
              {preApprovals.length === 0 ? (
                <div className="card text-center" style={{ padding: '40px 20px', border: '2px dashed #cbd5e1', boxShadow: 'none', backgroundColor: 'transparent' }}>
                  <p style={{ color: 'var(--text-muted)' }}>No pre-approvals active. Add guests, cabs, or parcel deliveries to make their entry seamless!</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {preApprovals.map(pass => (
                    <div key={pass.id} className="card" style={{ 
                      borderLeft: pass.approval_type === 'Keep Parcel at Gate' ? '4px solid var(--primary-orange)' : '4px solid var(--success-green)',
                      padding: 16
                    }}>
                      <div className="flex-between">
                        <div>
                          <span style={{ fontSize: '0.7rem', backgroundColor: '#f3f4f6', color: 'var(--text-main)', padding: '2px 8px', borderRadius: 4, fontWeight: 700, marginRight: 6 }}>
                            {pass.visitor_type}
                          </span>
                          <span style={{ 
                            fontSize: '0.7rem', 
                            backgroundColor: pass.approval_type === 'Keep Parcel at Gate' ? 'rgba(243, 112, 33, 0.1)' : 'rgba(16, 185, 129, 0.1)', 
                            color: pass.approval_type === 'Keep Parcel at Gate' ? 'var(--primary-orange)' : 'var(--success-green)', 
                            padding: '2px 8px', 
                            borderRadius: 4, 
                            fontWeight: 700 
                          }}>
                            {pass.approval_type}
                          </span>
                        </div>
                        <button 
                          onClick={() => handleCancelPreApproval(pass.id)}
                          style={{ background: 'transparent', color: 'var(--danger-red)', padding: 0 }}
                        >
                          Cancel Pass
                        </button>
                      </div>

                      <div style={{ display: 'flex', gap: 12, marginTop: 12, alignItems: 'center' }}>
                        <div style={{ fontSize: '1.8rem' }}>
                          {pass.visitor_type === 'Delivery' ? '📦' : pass.visitor_type === 'Cab' ? '🚗' : '👥'}
                        </div>
                        <div style={{ flex: 1 }}>
                          <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>{pass.visitor_name}</h4>
                          <p style={{ margin: '2px 0 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            Expected: {formatTime(pass.expected_time)}
                          </p>
                          {pass.phone_number && <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>📞 {pass.phone_number}</p>}
                          {pass.vehicle_number && <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>🚗 {pass.vehicle_number}</p>}
                          {pass.instructions && (
                            <p style={{ margin: '6px 0 0 0', fontSize: '0.8rem', padding: '6px 10px', backgroundColor: '#f9fafb', borderLeft: '2px solid #cbd5e1', fontStyle: 'italic' }}>
                              💬 {pass.instructions}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Parcel Info */}
                      {pass.approval_type === 'Keep Parcel at Gate' && (
                        <div style={{ marginTop: 12, borderTop: '1px dashed #cbd5e1', paddingTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>OTP for Watchman:</div>
                            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--primary-orange)', letterSpacing: '0.05em' }}>{pass.otp}</div>
                          </div>
                          
                          <div style={{ textAlign: 'right' }}>
                            <span style={{ 
                              padding: '4px 10px', 
                              borderRadius: 6, 
                              fontSize: '0.75rem', 
                              fontWeight: 700,
                              backgroundColor: pass.delivery_status === 'Picked Up' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(245, 158, 11, 0.1)',
                              color: pass.delivery_status === 'Picked Up' ? 'var(--success-green)' : 'var(--warning-yellow)'
                            }}>
                              {pass.delivery_status || 'Pending Pickup'}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-TAB: MY VEHICLES ==================== */}
      {activeSubTab === 'vehicles' && (
        <div className="animate-slide-up">
          <div className="flex-between" style={{ marginBottom: 16 }}>
            <h2 style={{ fontSize: '1.2rem', color: 'var(--primary-blue)', fontWeight: 800 }}>Registered Vehicles</h2>
            <button 
              onClick={() => setShowAddVehicle(!showAddVehicle)}
              style={{ backgroundColor: 'var(--primary-orange)', color: 'white', borderRadius: 20, display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px' }}
            >
              <FiPlus /> {showAddVehicle ? 'View Vehicles' : 'Add Vehicle'}
            </button>
          </div>

          {showAddVehicle ? (
            <div className="card animate-slide-up" style={{ padding: 20, border: '2px solid var(--primary-blue)' }}>
              <h3 style={{ fontSize: '1.1rem', marginBottom: 16, color: 'var(--primary-blue)', fontWeight: 800 }}>Register a New Vehicle</h3>
              <form onSubmit={handleVehicleSubmit}>
                <div className="input-group">
                  <label className="input-label">Vehicle Plate Number</label>
                  <input 
                    type="text" 
                    placeholder="E.g. MH 12 AB 1234" 
                    value={vehicleNumber}
                    onChange={e => setVehicleNumber(e.target.value.toUpperCase())}
                    required
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="input-group">
                    <label className="input-label">Vehicle Type</label>
                    <select 
                      value={vehicleType}
                      onChange={e => setVehicleType(e.target.value)}
                      style={{ appearance: 'none', backgroundColor: '#f8fbfa' }}
                    >
                      <option value="Car">🚗 Car</option>
                      <option value="Two-Wheeler">🛵 Two-Wheeler</option>
                      <option value="Commercial">🚛 Commercial / Other</option>
                    </select>
                  </div>

                  <div className="input-group">
                    <label className="input-label">Parking Spot Number (Optional)</label>
                    <input 
                      type="text" 
                      placeholder="E.g. P-14" 
                      value={parkingNumber}
                      onChange={e => setParkingNumber(e.target.value.toUpperCase())}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
                  <button type="submit" disabled={isVehicleSubmitting} className="btn-green" style={{ flex: 1, padding: 12 }}>
                    {isVehicleSubmitting ? 'Registering...' : '💾 Save Vehicle'}
                  </button>
                  <button type="button" onClick={() => setShowAddVehicle(false)} className="btn-outline" style={{ flex: 1, padding: 12 }}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div>
              {vehicles.length === 0 ? (
                <div className="card text-center" style={{ padding: '40px 20px', border: '2px dashed #cbd5e1', boxShadow: 'none', backgroundColor: 'transparent' }}>
                  <p style={{ color: 'var(--text-muted)' }}>No vehicles registered yet. Add your vehicles to allow seamless automated gate logs!</p>
                </div>
              ) : (
                <div className="grid-list">
                  {vehicles.map(v => (
                    <div key={v.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 16, padding: 16 }}>
                      <div style={{ width: 48, height: 48, borderRadius: 8, backgroundColor: 'rgba(13, 42, 106, 0.05)', display: 'flex', justifyContent: 'center', alignItems: 'center', color: 'var(--primary-blue)' }}>
                        <FiTruck size={24} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <h3 style={{ fontSize: '1.2rem', fontWeight: 800, margin: '0 0 4px', letterSpacing: '0.05em', color: 'var(--text-main)' }}>{v.vehicle_number}</h3>
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>
                          {v.type} {v.parking_number ? `• Spot: ${v.parking_number}` : ''}
                        </p>
                      </div>
                      <button 
                        onClick={() => handleDeleteVehicle(v.id)} 
                        style={{ background: 'transparent', border: 'none', color: 'var(--danger-red)', cursor: 'pointer', padding: 8 }}
                      >
                        <FiTrash2 size={20} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-TAB 3: NOTICE BOARD ==================== */}
      {activeSubTab === 'notices' && (
        <div className="animate-slide-up">
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <FiSearch size={16} color="#9ca3af" style={{ position: 'absolute', top: 14, left: 14 }} />
              <input 
                type="text" 
                placeholder="Search notices..." 
                value={noticeSearch}
                onChange={e => setNoticeSearch(e.target.value)}
                style={{ padding: '10px 10px 10px 36px', fontSize: '0.85rem', margin: 0 }}
              />
            </div>
            
            <select 
              value={noticeCategory} 
              onChange={e => setNoticeCategory(e.target.value)}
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

          {filteredNotices.length === 0 ? (
            <div className="card text-center" style={{ padding: '40px 20px', border: 'none', boxShadow: 'none' }}>
              <p style={{ color: 'var(--text-muted)' }}>No notices match your criteria.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {filteredNotices.map(notice => (
                <div 
                  key={notice.id} 
                  className="card animate-slide-up" 
                  style={{ 
                    borderLeft: notice.is_pinned ? '4px solid var(--primary-orange)' : '1px solid #cbd5e1',
                    backgroundColor: notice.is_pinned ? '#fffcf9' : 'white'
                  }}
                >
                  <div className="flex-between">
                    <span style={{ 
                      fontSize: '0.7rem', 
                      backgroundColor: notice.category === 'Emergency' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(13, 42, 106, 0.08)',
                      color: notice.category === 'Emergency' ? 'var(--danger-red)' : 'var(--primary-blue)',
                      padding: '2px 8px', 
                      borderRadius: 4, 
                      fontWeight: 700 
                    }}>
                      {notice.category}
                    </span>
                    
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      {notice.is_pinned && <span style={{ fontSize: '0.7rem', color: 'var(--primary-orange)', fontWeight: 800 }}>📌 PINNED</span>}
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{formatTime(notice.created_at)}</span>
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

      {/* ==================== SUB-TAB 4: COMPLAINT CENTER ==================== */}
      {activeSubTab === 'complaints' && (
        <div className="animate-slide-up">
          <div className="flex-between" style={{ marginBottom: 16 }}>
            <h2 style={{ fontSize: '1.2rem', color: 'var(--primary-blue)', fontWeight: 800 }}>Track Complaints</h2>
            <button 
              onClick={() => setShowComplaintForm(!showComplaintForm)}
              style={{ backgroundColor: 'var(--primary-orange)', color: 'white', borderRadius: 20, display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px' }}
            >
              <FiPlus /> {showComplaintForm ? 'View List' : 'Raise Complaint'}
            </button>
          </div>

          {showComplaintForm ? (
            <div className="card" style={{ padding: 20 }}>
              <h3 style={{ fontSize: '1.1rem', marginBottom: 16, color: 'var(--primary-blue)' }}>Raise a New Complaint</h3>
              <form onSubmit={handleComplaintSubmit}>
                <div className="input-group">
                  <label className="input-label">Complaint Title</label>
                  <input 
                    type="text" 
                    placeholder="Brief summary of the issue" 
                    value={compTitle} 
                    onChange={e => setCompTitle(e.target.value)} 
                    required 
                  />
                </div>

                <div className="input-group">
                  <label className="input-label">Category</label>
                  <select value={compCategory} onChange={e => setCompCategory(e.target.value)} style={{ appearance: 'none', backgroundColor: '#f8fbfa' }}>
                    <option value="Parking">🚗 Parking Issue</option>
                    <option value="Cleanliness">🧹 Cleanliness / Garbage</option>
                    <option value="Lift issue">🛗 Lift / Elevator Failure</option>
                    <option value="Water issue">💧 Water Supply Issue</option>
                    <option value="Security issue">🛡️ Security Breach</option>
                    <option value="Trash collection">🗑️ Trash Collection</option>
                    <option value="Electricity">⚡ Electricity / Power Cut</option>
                    <option value="Noise complaint">🔊 Noise Complaint</option>
                    <option value="Other">❓ Other</option>
                  </select>
                </div>

                <div className="input-group">
                  <label className="input-label">Image URL (Optional)</label>
                  <input 
                    type="url" 
                    placeholder="https://example.com/image.jpg" 
                    value={compImageUrl} 
                    onChange={e => setCompImageUrl(e.target.value)} 
                  />
                </div>

                <div className="input-group">
                  <label className="input-label">Detailed Description</label>
                  <textarea 
                    rows="4" 
                    placeholder="Please explain the problem in detail so the security staff or administrators can resolve it quickly." 
                    value={compDescription} 
                    onChange={e => setCompDescription(e.target.value)} 
                    required 
                  />
                </div>

                <button type="submit" className="btn-large btn-green" style={{ marginTop: 12 }}>
                  File Official Complaint
                </button>
              </form>
            </div>
          ) : (
            <div>
              {complaints.length === 0 ? (
                <div className="card text-center" style={{ padding: '40px 20px', border: '2px dashed #cbd5e1', boxShadow: 'none', backgroundColor: 'transparent' }}>
                  <p style={{ color: 'var(--text-muted)' }}>No complaints raised. If you face parking, water, or lift issues, raise a complaint here.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {complaints.map(comp => (
                    <div key={comp.id} className="card" style={{ padding: 16 }}>
                      <div className="flex-between">
                        <span style={{ fontSize: '0.7rem', backgroundColor: '#f3f4f6', color: 'var(--text-main)', padding: '2px 8px', borderRadius: 4, fontWeight: 700 }}>
                          {comp.category}
                        </span>
                        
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
                        <div style={{ width: '100%', maxHeight: 160, borderRadius: 8, overflow: 'hidden', marginBottom: 12 }}>
                          <img src={comp.image_url} alt="Proof" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </div>
                      )}

                      <div className="flex-between" style={{ fontSize: '0.75rem', color: '#9ca3af' }}>
                        <span>Reported: {formatTime(comp.created_at)}</span>
                      </div>

                      {/* Admin response rendering */}
                      {comp.admin_response ? (
                        <div style={{ marginTop: 12, backgroundColor: '#f8fafc', padding: '10px 12px', borderRadius: 8, borderLeft: '3px solid var(--primary-blue)' }}>
                          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary-blue)', display: 'flex', alignItems: 'center', gap: 4 }}><FiBriefcase /> Security Action Message:</div>
                          <p style={{ margin: '4px 0 0 0', fontSize: '0.8rem', color: 'var(--text-main)', fontStyle: 'italic' }}>"{comp.admin_response}"</p>
                        </div>
                      ) : (
                        <div style={{ marginTop: 8, fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                          ⌛ Waiting for watchman/admin feedback...
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-TAB 5: NEIGHBOR DIRECTORY ==================== */}
      {activeSubTab === 'neighbors' && (
        <div className="animate-slide-up">
          <div className="card" style={{ padding: 16, marginBottom: 20 }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary-blue)', marginBottom: 4 }}>Neighbor Directory</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 12 }}>
              View contact details of neighboring residents in your society. You can note down their mobile number and dial them on your phone.
            </p>
            <div style={{ position: 'relative' }}>
              <FiSearch size={16} color="#9ca3af" style={{ position: 'absolute', top: 14, left: 14 }} />
              <input 
                type="text" 
                placeholder="Search flat number or resident name..." 
                value={neighborSearch}
                onChange={e => setNeighborSearch(e.target.value)}
                style={{ padding: '10px 10px 10px 36px', fontSize: '0.85rem', margin: 0 }}
              />
            </div>
          </div>

          {filteredNeighbors.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', textAlign: 'center' }}>No neighbors found.</p>
          ) : (
            <div className="grid-list">
              {filteredNeighbors.map(flat => (
                <div key={flat.id} className="card" style={{ display: 'flex', flexDirection: 'column', padding: 16, gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(13, 42, 106, 0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <FiHome color="var(--primary-blue)" />
                    </div>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800 }}>Flat {flat.flat_number}</h4>
                    </div>
                  </div>

                  {flat.flat_members && flat.flat_members.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingLeft: 4 }}>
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
                    <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)', fontStyle: 'italic', paddingLeft: 4 }}>Vacant Flat</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Simple Professional Footer */}
      <div style={{ marginTop: 40, borderTop: '1px solid #f1f5f9', paddingTop: 16, paddingBottom: 16, fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center' }}>
        © 2026 Hexamad Digital
      </div>
    </div>
  );
};
