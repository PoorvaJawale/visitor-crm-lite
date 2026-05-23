import React, { useState, useRef } from 'react';
import { FiAlertTriangle } from 'react-icons/fi';
import { supabase } from '../supabaseClient';

export const PanicButton = ({ flatNumber }) => {
  const [isPressing, setIsPressing] = useState(false);
  const [progress, setProgress] = useState(0);
  const pressTimer = useRef(null);
  const intervalTimer = useRef(null);

  const handlePressStart = () => {
    setIsPressing(true);
    setProgress(0);
    
    // Animate progress bar over 2 seconds
    let currentProgress = 0;
    intervalTimer.current = setInterval(() => {
      currentProgress += 5; // 5% every 100ms = 100% in 2000ms
      setProgress(currentProgress);
      if (currentProgress >= 100) {
        clearInterval(intervalTimer.current);
      }
    }, 100);

    pressTimer.current = setTimeout(() => {
      triggerPanicAlert();
    }, 2000); // 2 second long press
  };

  const handlePressEnd = () => {
    setIsPressing(false);
    setProgress(0);
    clearTimeout(pressTimer.current);
    clearInterval(intervalTimer.current);
  };

  const sendAlert = async (lat, lng) => {
    try {
      await supabase.from('panic_alerts').insert([
        { flat_number: flatNumber, latitude: lat, longitude: lng, status: 'active' }
      ]);
      alert("⚠️ EMERGENCY SOS SENT! Watchman and gate security have been alerted with an alarm siren.");
    } catch (err) {
      console.error("Error sending panic alert:", err);
      alert("⚠️ Failed to send panic alert via network. Please contact security directly!");
    }
  };

  const triggerPanicAlert = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          sendAlert(position.coords.latitude, position.coords.longitude);
        },
        (error) => {
          console.warn("Geolocation failed or blocked, sending SOS with default coordinates:", error);
          // Fallback to 0, 0
          sendAlert(0, 0);
        },
        { timeout: 4000 } // Wait maximum 4 seconds for GPS signal
      );
    } else {
      sendAlert(0, 0);
    }
  };

  return (
    <div style={{ marginTop: 24, padding: 20, backgroundColor: 'rgba(239, 68, 68, 0.1)', borderRadius: 'var(--border-radius)', border: '2px dashed var(--danger-red)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <h3 style={{ color: 'var(--danger-red)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
        <FiAlertTriangle /> Emergency SOS
      </h3>
      <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center', marginBottom: 16 }}>
        Long press the button below to send an instant alert with your live location to the main gate.
      </p>
      
      <button
        onMouseDown={handlePressStart}
        onMouseUp={handlePressEnd}
        onMouseLeave={handlePressEnd}
        onTouchStart={handlePressStart}
        onTouchEnd={handlePressEnd}
        style={{
          width: 80,
          height: 80,
          borderRadius: 40,
          backgroundColor: 'var(--danger-red)',
          color: 'white',
          border: 'none',
          boxShadow: isPressing ? '0 0 20px rgba(239, 68, 68, 0.8)' : '0 4px 12px rgba(239, 68, 68, 0.4)',
          transform: isPressing ? 'scale(0.95)' : 'scale(1)',
          transition: 'transform 0.1s, box-shadow 0.1s',
          cursor: 'pointer',
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center'
        }}
      >
        <span style={{ position: 'relative', zIndex: 2, fontWeight: 700, fontSize: '1.2rem' }}>SOS</span>
        
        {/* Progress fill */}
        <div style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: `${progress}%`,
          backgroundColor: 'rgba(0,0,0,0.2)',
          zIndex: 1,
          transition: 'height 0.1s linear'
        }} />
      </button>
    </div>
  );
};
