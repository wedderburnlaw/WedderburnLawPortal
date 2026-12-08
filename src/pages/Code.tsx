import React, { useRef, useState, useEffect } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { getVCardStringForQR, downloadVCard } from '../utils/vcard';
import { ActionPopup } from '../components/ActionPopup';
import { AppleIcon, AndroidIcon } from '../components/Icons';
import { siteConfig } from '../siteConfig';

export function Code() {
  const qrRefFront = useRef<HTMLCanvasElement>(null);
  const qrRefBack = useRef<HTMLCanvasElement>(null);
  const [imgDataFront, setImgDataFront] = useState<string>('');
  const [imgDataBack, setImgDataBack] = useState<string>('');
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);

  const [rotation, setRotation] = useState({ x: 0, y: 0 });
  const [backRotation, setBackRotation] = useState({ x: 180, y: 0 });
  const pointerDown = useRef<{x: number, y: number, time: number} | null>(null);

  useEffect(() => {
    // Fetch and resize the logo to avoid large base64 payload and canvas tainting
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, 128, 128);
        setLogoDataUrl(canvas.toDataURL("image/png"));
      }
    };
    img.src = siteConfig.logo;
  }, []);

  useEffect(() => {
    if (!logoDataUrl) return;
    
    // Wait for QRCodeCanvas to render with the new logo
    const timer = setTimeout(() => {
      [
        { ref: qrRefFront, setter: setImgDataFront },
        { ref: qrRefBack, setter: setImgDataBack }
      ].forEach(({ ref, setter }) => {
        if (!ref.current) return;
        const canvas = ref.current;
        
        const padding = 20;
        const paddedCanvas = document.createElement('canvas');
        paddedCanvas.width = canvas.width + padding * 2;
        paddedCanvas.height = canvas.height + padding * 2;
        const ctx = paddedCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = "white";
          ctx.fillRect(0, 0, paddedCanvas.width, paddedCanvas.height);
          ctx.drawImage(canvas, padding, padding);
          setter(paddedCanvas.toDataURL("image/png", 1.0));
        }
      });
    }, 500);

    return () => clearTimeout(timer);
  }, [logoDataUrl]);

  const handlePointerDown = (e: React.PointerEvent) => {
    // We only want to handle drag on the container, but since the image itself is long-pressable,
    // let's ensure we don't interfere with long press. 
    // We'll use a standard flip interaction.
    pointerDown.current = { x: e.clientX, y: e.clientY, time: Date.now() };
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!pointerDown.current) return;

    const dx = e.clientX - pointerDown.current.x;
    const dy = e.clientY - pointerDown.current.y;
    const dt = Date.now() - pointerDown.current.time;
    
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    pointerDown.current = null;

    if (Math.max(absDx, absDy) > 40 && dt < 1000) {
      // Swipe
      if (rotation.x !== 0 || rotation.y !== 0) {
        setRotation({ x: 0, y: 0 });
      } else {
        const newRot = absDx > absDy 
          ? { x: 0, y: dx > 0 ? 180 : -180 }
          : { x: dy > 0 ? -180 : 180, y: 0 };
        setBackRotation(newRot);
        setRotation(newRot);
      }
    } else if (Math.max(absDx, absDy) < 10) {
      // Tap
      if (rotation.x !== 0 || rotation.y !== 0) {
        setRotation({ x: 0, y: 0 });
      } else {
        const directions = [
          { x: 180, y: 0 },
          { x: -180, y: 0 },
          { x: 0, y: 180 },
          { x: 0, y: -180 }
        ];
        const randomDir = directions[Math.floor(Math.random() * directions.length)];
        setBackRotation(randomDir);
        setRotation(randomDir);
      }
    }
  };

  return (
    <div className="fixed inset-0 overflow-hidden bg-surface-950 flex items-center justify-center p-4 sm:p-6 landscape:p-4" style={{ perspective: '2000px' }}>
      
      {/* Hidden Canvas for Generation */}
      <div className="absolute opacity-0 pointer-events-none" aria-hidden="true">
        {logoDataUrl && (
          <>
            <QRCodeCanvas
              ref={qrRefFront}
              value={`${siteConfig.websiteUrl}/card`}
              size={512}
              bgColor="#ffffff"
              fgColor="#09090b"
              level="H"
              imageSettings={{
                src: logoDataUrl,
                height: 128,
                width: 128,
                excavate: true,
              }}
            />
            <QRCodeCanvas
              ref={qrRefBack}
              value={getVCardStringForQR()}
              size={512}
              bgColor="#ffffff"
              fgColor="#09090b"
              level="M"
              imageSettings={{
                src: logoDataUrl,
                height: 128,
                width: 128,
                excavate: true,
              }}
            />
          </>
        )}
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0, rotateX: rotation.x, rotateY: rotation.y }}
        transition={{ 
          opacity: { duration: 0.4 },
          scale: { type: "spring", damping: 30, stiffness: 100 },
          y: { type: "spring", damping: 30, stiffness: 100 },
          rotateX: { type: "spring", damping: 20, stiffness: 80 },
          rotateY: { type: "spring", damping: 20, stiffness: 80 }
        }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => pointerDown.current = null}
        className="relative w-full max-w-[400px] h-[500px] landscape:max-h-[90dvh] cursor-pointer shrink-0"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {/* FRONT FACE */}
        <div 
          className="absolute inset-0 bg-surface-900/60 backdrop-blur-md p-6 sm:p-8 landscape:p-6 rounded-[2.5rem] border border-surface-800 shadow-2xl flex flex-col items-center"
          style={{ 
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
          }}
        >
          <div className="flex-1 w-full bg-white rounded-3xl flex items-center justify-center mb-6 landscape:mb-4 relative overflow-hidden min-h-0 pointer-events-none">
            {imgDataFront ? (
              <img 
                src={imgDataFront} 
                alt={`${siteConfig.name} Business Card QR Code`}
                className="w-full h-full object-contain p-4 pointer-events-auto" 
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-primary-500/30 border-t-primary-500 rounded-full animate-spin"></div>
              </div>
            )}
          </div>
          
          <div className="text-center shrink-0">
            <Link to="/card" className="inline-block text-surface-500 hover:text-primary-500 font-mono text-xs sm:text-sm uppercase tracking-widest transition-colors py-2 px-4 rounded-full hover:bg-surface-800/50">Business Card</Link>
          </div>
        </div>

        {/* BACK FACE */}
        <div 
          className="absolute inset-0 bg-surface-900/60 backdrop-blur-md p-6 sm:p-8 landscape:p-6 rounded-[2.5rem] border border-surface-800 shadow-2xl flex flex-col items-center"
          style={{ 
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: `rotateX(${backRotation.x}deg) rotateY(${backRotation.y}deg)`
          }}
        >
          <div className="flex-1 w-full bg-white rounded-3xl flex items-center justify-center mb-6 landscape:mb-4 relative overflow-hidden min-h-0 pointer-events-none">
            {imgDataBack ? (
              <img 
                src={imgDataBack} 
                alt={`${siteConfig.name} Contact QR Code`}
                className="w-full h-full object-contain p-4 pointer-events-auto" 
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-primary-500/30 border-t-primary-500 rounded-full animate-spin"></div>
              </div>
            )}
          </div>
          
          <div className="text-center shrink-0">
            <ActionPopup
              options={[
                { label: "Add to Apple", icon: <AppleIcon className="w-4 h-4" />, onClick: downloadVCard },
                { label: "Add to Google Contacts", icon: <AndroidIcon className="w-4 h-4" />, onClick: downloadVCard }
              ]}
            >
              <button className="inline-block text-surface-500 hover:text-primary-500 font-mono text-xs sm:text-sm uppercase tracking-widest transition-colors py-2 px-4 rounded-full hover:bg-surface-800/50">Add to Contacts</button>
            </ActionPopup>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
