import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiPlus, FiTrash2, FiTruck } from 'react-icons/fi';
import { supabase } from '../../supabaseClient';

export const ManageVehicles = () => {
  const navigate = useNavigate();
  const [vehicles, setVehicles] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newVehicle, setNewVehicle] = useState({ vehicle_number: '', type: 'Car', parking_number: '' });

  const resident = {
    flat: localStorage.getItem('currentResidentFlat'),
    name: localStorage.getItem('currentResidentName')
  };

  useEffect(() => {
    if (!resident.flat) {
      navigate('/resident');
      return;
    }
    fetchVehicles();
  }, []);

  const fetchVehicles = async () => {
    const { data } = await supabase
      .from('vehicles')
      .select('*')
      .eq('flat_number', resident.flat);
    if (data) setVehicles(data);
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newVehicle.vehicle_number) return;
    
    const { error } = await supabase
      .from('vehicles')
      .insert([{ 
        vehicle_number: newVehicle.vehicle_number.toUpperCase(), 
        type: newVehicle.type,
        parking_number: newVehicle.parking_number.toUpperCase(),
        flat_number: resident.flat 
      }]);
      
    if (!error) {
      setShowAdd(false);
      setNewVehicle({ vehicle_number: '', type: 'Car', parking_number: '' });
      fetchVehicles();
    } else {
      alert("Failed to add vehicle. Ensure plate number is unique.");
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Remove this vehicle?')) {
      await supabase.from('vehicles').delete().eq('id', id);
      fetchVehicles();
    }
  };

  if (!resident.flat) return null;

  return (
    <div className="container animate-slide-up">
      <div className="header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: 16, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <button onClick={() => navigate('/resident/dash')} style={{ background: 'transparent', border: 'none', padding: 0, color: 'var(--text-main)', cursor: 'pointer' }}>
            <FiArrowLeft size={24} />
          </button>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800 }}>My Vehicles</h1>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>Manage parking access</p>
          </div>
        </div>
        <img 
          src="/hexamad_logo.png" 
          alt="Hexamad Logo" 
          style={{ height: '36px', width: 'auto', objectFit: 'contain' }} 
        />
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
        <button className="btn-green" style={{ padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9rem' }} onClick={() => setShowAdd(!showAdd)}>
          <FiPlus /> Add Vehicle
        </button>
      </div>

      {showAdd && (
        <div className="card" style={{ marginBottom: 24, border: '2px solid var(--primary-blue)' }}>
          <h3 style={{ marginTop: 0, marginBottom: 16 }}>Register New Vehicle</h3>
          <form onSubmit={handleAdd}>
            <div className="input-group">
              <label className="input-label">Vehicle Plate Number</label>
              <input 
                type="text" 
                placeholder="E.g. MH 12 AB 1234" 
                value={newVehicle.vehicle_number}
                onChange={e => setNewVehicle({...newVehicle, vehicle_number: e.target.value})}
                required
              />
            </div>
            <div className="input-group">
              <label className="input-label">Vehicle Type</label>
              <select 
                value={newVehicle.type}
                onChange={e => setNewVehicle({...newVehicle, type: e.target.value})}
              >
                <option>Car</option>
                <option>Two-Wheeler</option>
                <option>Commercial</option>
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">Parking Spot Number (Optional)</label>
              <input 
                type="text" 
                placeholder="E.g. P-14" 
                value={newVehicle.parking_number}
                onChange={e => setNewVehicle({...newVehicle, parking_number: e.target.value})}
              />
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <button type="submit" className="btn-green" style={{ flex: 1, padding: 12 }}>Save</button>
              <button type="button" onClick={() => setShowAdd(false)} className="btn-outline" style={{ flex: 1, padding: 12 }}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="grid-list">
        {vehicles.map(v => (
          <div key={v.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ width: 48, height: 48, borderRadius: 8, backgroundColor: 'rgba(13, 42, 106, 0.1)', display: 'flex', justifyContent: 'center', alignItems: 'center', color: 'var(--primary-blue)' }}>
              <FiTruck size={24} />
            </div>
            <div style={{ flex: 1 }}>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 700, margin: '0 0 4px', letterSpacing: '0.05em' }}>{v.vehicle_number}</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>
                {v.type} {v.parking_number ? `• Spot: ${v.parking_number}` : ''}
              </p>
            </div>
            <button onClick={() => handleDelete(v.id)} style={{ background: 'transparent', border: 'none', color: 'var(--danger-red)', cursor: 'pointer', padding: 8 }}>
              <FiTrash2 size={20} />
            </button>
          </div>
        ))}
        {vehicles.length === 0 && !showAdd && (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', marginTop: 40 }}>No vehicles registered yet.</p>
        )}
      </div>
      
      {/* Simple Professional Footer */}
      <div style={{ marginTop: 40, borderTop: '1px solid #f1f5f9', paddingTop: 16, paddingBottom: 16, fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center' }}>
        © 2026 Hexamad Digital
      </div>
    </div>
  );
};
