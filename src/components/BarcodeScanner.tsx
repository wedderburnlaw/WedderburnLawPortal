import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from "html5-qrcode";
import { X, AlertCircle } from 'lucide-react';

interface BarcodeScannerProps {
  onScan: (decodedText: string) => void;
  onClose: () => void;
}

export function BarcodeScanner({ onScan, onClose }: BarcodeScannerProps) {
  const hasScannedRef = useRef(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const html5QrCode = new Html5Qrcode("reader");
    
    const startScanner = (config: any) => {
      return html5QrCode.start(
        config,
        {
          fps: 10,
          qrbox: { width: 250, height: 150 }
        },
        (decodedText) => {
          if (!hasScannedRef.current) {
            hasScannedRef.current = true;
            try {
              const audio = new Audio('/chat-notif.wav');
              audio.play().catch(() => {});
            } catch(e) {}
            
            html5QrCode.stop().then(() => {
              onScan(decodedText);
            }).catch(() => {
              onScan(decodedText);
            });
          }
        },
        () => {} // ignore parse errors
      );
    };

    Html5Qrcode.getCameras().then(devices => {
      if (devices && devices.length > 0) {
        // Try environment camera first
        startScanner({ facingMode: "environment" }).catch((err) => {
          console.warn("Could not start environment camera, falling back to default.", err);
          // Fallback to the first available camera
          startScanner(devices[0].id).catch((fallbackErr) => {
            console.error("Fallback camera failed:", fallbackErr);
            setErrorMsg("Could not start your camera. Check browser permissions.");
          });
        });
      } else {
        setErrorMsg("No cameras found on your device.");
      }
    }).catch(err => {
      console.error("Error getting cameras", err);
      setErrorMsg("Camera access denied. Please enable camera permissions in your browser.");
    });

    return () => {
      if (html5QrCode.isScanning) {
        html5QrCode.stop().catch(console.error);
      }
    };
  }, [onScan]);

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[200]">
      <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 w-full max-w-md shadow-2xl relative flex flex-col items-center">
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-surface-400 hover:text-white bg-surface-800 p-2 rounded-full transition-colors z-10"
        >
          <X className="w-6 h-6" />
        </button>
        <h2 className="text-xl font-bold text-surface-100 mb-6 text-center">Scan Barcode</h2>
        
        <div className="w-full bg-black rounded-2xl overflow-hidden border-2 border-primary-500 min-h-[300px] flex items-center justify-center relative">
          {errorMsg ? (
            <div className="p-6 text-center flex flex-col items-center gap-3 text-red-400">
              <AlertCircle className="w-10 h-10" />
              <p className="font-medium text-sm">{errorMsg}</p>
            </div>
          ) : (
            <div id="reader" className="w-full h-full"></div>
          )}
        </div>
        
        <p className="text-center text-surface-400 text-sm mt-6">
          Point your camera at a barcode or QR code. It will scan automatically.
        </p>
      </div>
    </div>
  );
}
