import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CameraCapture } from '../../components/CameraCapture';
import { FiCamera, FiUser, FiHome, FiFileText, FiPhone, FiStar, FiCheckCircle, FiArrowLeft } from 'react-icons/fi';
import { supabase, getFlatNumberVariants } from '../../supabaseClient';

export const AddVisitor = () => {
  const navigate = useNavigate();
  const activeSocietyId = localStorage.getItem('currentGatekeeperSocietyId');

  useEffect(() => {
    if (!activeSocietyId) {
      navigate('/gatekeeper/auth');
    }
  }, [activeSocietyId, navigate]);

  const [showCamera, setShowCamera] = useState(false);
  const [photoUrl, setPhotoUrl] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    flatNumber: '',
    purpose: 'Delivery'
  });

  // Pre-approval VIP matching
  const [matchingPasses, setMatchingPasses] = useState([]);
  const [selectedPass, setSelectedPass] = useState(null);

  useEffect(() => {
    const checkPreApprovals = async () => {
      if (!formData.flatNumber || formData.flatNumber.length < 3 || !activeSocietyId) {
        setMatchingPasses([]);
        return;
      }

      try {
        // Find flats strictly belonging to the guard's linked building/society matching any variant
        const variants = getFlatNumberVariants(formData.flatNumber);
        const { data: flats } = await supabase
          .from('flats')
          .select('id')
          .eq('society_id', activeSocietyId)
          .in('flat_number', variants);

        if (flats && flats.length > 0) {
          const flatIds = flats.map(f => f.id);
          const { data, error } = await supabase
            .from('pre_approvals')
            .select('*')
            .in('flat_id', flatIds)
            .eq('is_used', false);
          
          if (data) {
            setMatchingPasses(data);
            return;
          }
        }
        setMatchingPasses([]);
      } catch (e) {
        console.error(e);
        setMatchingPasses([]);
      }
    };

    const timer = setTimeout(checkPreApprovals, 400);
    return () => clearTimeout(timer);
  }, [formData.flatNumber, activeSocietyId]);

  const handleCapture = (dataUrl) => {
    setPhotoUrl(dataUrl);
    setShowCamera(false);
  };

  const handleSelectPass = (pass) => {
    setSelectedPass(pass);
    setFormData({
      name: pass.visitor_name,
      phone: pass.phone_number || '',
      flatNumber: pass.flat_number,
      purpose: pass.visitor_type
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!photoUrl || !formData.name || !formData.flatNumber || formData.phone.length < 10) {
      alert("Please capture a photo and ensure all fields (including a valid 10-digit phone) are filled.");
      return;
    }
    
    setIsSubmitting(true);
    
    try {
      if (selectedPass) {
        // PRE-APPROVED FLOW (Direct Approved Entry)
        const { error: visErr } = await supabase
          .from('visitors')
          .insert([
            {
              name: formData.name,
              phone_number: formData.phone,
              flat_number: formData.flatNumber,
              purpose: formData.purpose,
              photo_url: photoUrl,
              status: 'approved',
              pre_approval_id: selectedPass.id,
              vehicle_number: selectedPass.vehicle_number || null,
              approval_type: selectedPass.approval_type
            }
          ]);

        if (visErr) throw visErr;

        // Mark pass as used
        await supabase.from('pre_approvals').update({ is_used: true }).eq('id', selectedPass.id);

        // Notify flat
        await supabase.from('notifications').insert([{
          flat_id: selectedPass.flat_id,
          title: 'Pre-Approved Guest Arrived',
          message: `${formData.name} (${formData.purpose}) checked in at the gate. Status: Approved entry.`,
          type: 'visitor'
        }]);

        alert("Pre-approved visitor checked in immediately!");
      } else {
        // STANDARD ENTRY FLOW (Requires resident manual approval)
        const { error: visErr } = await supabase
          .from('visitors')
          .insert([
            {
              name: formData.name,
              phone_number: formData.phone,
              flat_number: formData.flatNumber,
              purpose: formData.purpose,
              photo_url: photoUrl,
              status: 'pending'
            }
          ]);

        if (visErr) throw visErr;

        // Find or create flat strictly under active guard building/society using variants
        const rawFlatUpper = formData.flatNumber.toUpperCase().trim();
        const variants = getFlatNumberVariants(rawFlatUpper);
        let { data: flat } = await supabase
          .from('flats')
          .select('id')
          .eq('society_id', activeSocietyId)
          .in('flat_number', variants)
          .maybeSingle();

        if (!flat) {
          const { data: newFlat, error: flatCreateErr } = await supabase
            .from('flats')
            .insert([{ society_id: activeSocietyId, flat_number: rawFlatUpper }])
            .select()
            .single();
          if (flatCreateErr) throw flatCreateErr;
          flat = newFlat;
        }

        // Trigger notification in database securely
        await supabase.from('notifications').insert([{
          flat_id: flat.id,
          title: 'Visitor Waiting at Gate',
          message: `${formData.name} (${formData.purpose}) is requesting entry permission.`,
          type: 'visitor'
        }]);
        
        alert("Visitor registered. Approval request sent to resident.");
      }
      navigate('/gatekeeper');
    } catch (err) {
      console.error(err);
      alert("An error occurred: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container animate-slide-up">
      {showCamera && (
        <CameraCapture 
          onCapture={handleCapture} 
          onCancel={() => setShowCamera(false)} 
        />
      )}

      <div className="flex-between header" style={{ alignItems: 'center', display: 'flex', borderBottom: '1px solid #f1f5f9', paddingBottom: 16, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button 
            type="button"
            onClick={() => navigate('/gatekeeper')} 
            style={{ background: 'transparent', border: 'none', color: 'var(--text-main)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '8px 0' }}
            title="Back to Dashboard"
          >
            <FiArrowLeft size={24} />
          </button>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, textAlign: 'left' }}>Register New Entry</h1>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'left' }}>Record credentials and dispatch approval requests</p>
          </div>
        </div>
        <img 
          src="/hexamad_logo.png" 
          alt="Hexamad Logo" 
          style={{ height: '24px', width: 'auto', objectFit: 'contain' }} 
        />
      </div>

      {/* Real-time pre-approvals UI */}
      {matchingPasses.length > 0 && (
        <div className="card animate-slide-up" style={{ borderColor: 'var(--warning-yellow)', backgroundColor: '#fffdf6', borderLeftWidth: 6, padding: '16px 20px', marginBottom: 20 }}>
          <h3 style={{ color: 'var(--primary-orange)', display: 'flex', alignItems: 'center', gap: 6, fontSize: '1rem', fontWeight: 800, marginBottom: 8 }}>
            <FiStar /> VIP Pre-Approved Entry Found!
          </h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 12 }}>
            The resident has pre-authorized these entries. Select one to allow instant entry without ringing the apartment:
          </p>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {matchingPasses.map(pass => (
              <div 
                key={pass.id} 
                onClick={() => handleSelectPass(pass)}
                style={{ 
                  padding: 12, 
                  borderRadius: 8, 
                  border: selectedPass?.id === pass.id ? '2px solid var(--success-green)' : '1px solid #cbd5e1',
                  backgroundColor: selectedPass?.id === pass.id ? '#f0fdf4' : 'white',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800 }}>{pass.visitor_name}</h4>
                  <p style={{ margin: '2px 0 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Type: {pass.visitor_type} {pass.vehicle_number && `• Vehicle: ${pass.vehicle_number}`}
                  </p>
                  {pass.instructions && <p style={{ margin: '4px 0 0 0', fontSize: '0.75rem', fontStyle: 'italic', color: 'var(--text-muted)' }}>"{pass.instructions}"</p>}
                </div>
                {selectedPass?.id === pass.id ? (
                  <span style={{ color: 'var(--success-green)', display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', fontWeight: 700 }}><FiCheckCircle /> Selected</span>
                ) : (
                  <span style={{ fontSize: '0.75rem', color: 'var(--primary-blue)', fontWeight: 700 }}>Select Pass</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card" style={{ flex: 1, padding: '32px 24px' }}>
        <div 
          onClick={() => setShowCamera(true)}
          style={{
            height: 180,
            borderRadius: 'var(--border-radius)',
            backgroundColor: '#f9fafb',
            border: '2px dashed #d1d5db',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            marginBottom: 32,
            cursor: 'pointer',
            overflow: 'hidden',
            position: 'relative',
            transition: 'var(--transition)'
          }}
        >
          {photoUrl ? (
            <img src={photoUrl} alt="Visitor" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <>
              <div style={{ backgroundColor: 'white', padding: 16, borderRadius: '50%', boxShadow: 'var(--shadow-sm)', marginBottom: 12 }}>
                <FiCamera size={32} color="var(--primary-orange)" />
              </div>
              <div style={{ color: 'var(--primary-blue)', fontWeight: 600 }}>Capture Live Visitor Photo *</div>
            </>
          )}
          
          {photoUrl && (
            <div style={{ position: 'absolute', bottom: 12, right: 12, background: 'rgba(0,0,0,0.7)', color: 'white', padding: '6px 16px', borderRadius: 20, fontSize: '0.8rem', fontWeight: 600 }}>
              Retake
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label className="input-label">Destination Flat</label>
            <div style={{ position: 'relative' }}>
              <FiHome size={20} color="#9ca3af" style={{ position: 'absolute', top: 18, left: 16 }} />
              <input 
                type="text" 
                placeholder="E.g. A-101" 
                value={formData.flatNumber}
                onChange={e => setFormData({...formData, flatNumber: e.target.value.toUpperCase()})}
                style={{ paddingLeft: 48 }}
                required
                disabled={selectedPass !== null}
              />
            </div>
          </div>

          <div className="input-group">
            <label className="input-label">Visitor Name</label>
            <div style={{ position: 'relative' }}>
              <FiUser size={20} color="#9ca3af" style={{ position: 'absolute', top: 18, left: 16 }} />
              <input 
                type="text" 
                placeholder="E.g. Ramesh Kumar" 
                value={formData.name}
                onChange={e => setFormData({...formData, name: e.target.value})}
                style={{ paddingLeft: 48 }}
                required
                disabled={selectedPass !== null}
              />
            </div>
          </div>

          <div className="input-group">
            <label className="input-label">Mobile Number</label>
            <div style={{ position: 'relative' }}>
              <FiPhone size={20} color="#9ca3af" style={{ position: 'absolute', top: 18, left: 16 }} />
              <input 
                type="tel" 
                placeholder="10-digit number" 
                pattern="[0-9]{10}"
                maxLength="10"
                value={formData.phone}
                onChange={e => setFormData({...formData, phone: e.target.value.replace(/\D/g,'')})}
                style={{ paddingLeft: 48 }}
                required
                disabled={selectedPass !== null}
              />
            </div>
          </div>

          <div className="input-group">
            <label className="input-label">Purpose of Visit</label>
            <div style={{ position: 'relative' }}>
              <FiFileText size={20} color="#9ca3af" style={{ position: 'absolute', top: 18, left: 16 }} />
              <select 
                value={formData.purpose}
                onChange={e => setFormData({...formData, purpose: e.target.value})}
                style={{ paddingLeft: 48, appearance: 'none', cursor: 'pointer' }}
                disabled={selectedPass !== null}
              >
                <option value="Delivery">📦 Delivery</option>
                <option value="Guest">👥 Guest</option>
                <option value="Maintenance">🔧 Maintenance</option>
                <option value="Cab">🚗 Cab / Taxi</option>
                <option value="Maid">🧹 Maid / Helper</option>
              </select>
            </div>
          </div>

          <button type="submit" disabled={isSubmitting} className="btn-large btn-green" style={{ marginTop: 24 }}>
            {isSubmitting ? 'Processing Check-in...' : selectedPass ? 'Approve Entry (Pre-Authorized Pass)' : 'Send Resident Approval Request'}
          </button>
          
          <button 
            type="button" 
            className="btn-large btn-outline" 
            style={{ marginTop: 12 }}
            onClick={() => navigate('/gatekeeper')}
          >
            Cancel
          </button>
        </form>
      </div>
      
      {/* Simple Professional Footer */}
      <div style={{ marginTop: 40, borderTop: '1px solid #f1f5f9', paddingTop: 16, paddingBottom: 16, fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center' }}>
        © 2026 Hexamad Digital
      </div>
    </div>
  );
};
