/// <reference types="vite/client" />
import React, { useState, useEffect, useRef } from 'react';
import { collection, query, where, onSnapshot, doc, setDoc, addDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { auth, db, storage } from '../utils/firebase';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { MapPin, Truck, CheckCircle2, NavigationIcon, Clock, LogOut, Camera, Upload, ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../hooks/useAdminAuth';

export function DriverApp() {
  const navigate = useNavigate();
  const { loading: authLoading, adminEmail, adminName } = useAdminAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [isDriving, setIsDriving] = useState(false);
  const [loading, setLoading] = useState(true);
  
  // Batch routing
  const [selectedOrders, setSelectedOrders] = useState<Set<string>>(new Set());

  const [activePhotoOrderId, setActivePhotoOrderId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [photoError, setPhotoError] = useState('');
  
  // Camera state
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);

  // GPS state
  const lastGpsUpdate = useRef<number>(0);
  const [geofencingLoading, setGeofencingLoading] = useState(false);

  // Use a ref for orders to prevent recreating the watchPosition listener on every DB update
  const ordersRef = useRef<any[]>(orders);
  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  useEffect(() => {
    if (authLoading) return;
    if (!adminEmail) {
      navigate('/login');
      return;
    }

    // Listen to my driver status
    const unsubAdmin = onSnapshot(doc(db, 'admins', adminEmail), (docSnap) => {
      if (docSnap.exists()) {
        setIsDriving(docSnap.data().isDriving || false);
      }
    });

    // Listen to my assigned orders
    const q = query(
      collection(db, 'pos_orders'),
      where('fulfillmentMethod', '==', 'local_delivery'),
      where('driverEmail', '==', adminEmail)
    );
    
    const unsubOrders = onSnapshot(q, (snapshot) => {
      const o: any[] = [];
      snapshot.forEach(docSnap => {
        const data = docSnap.data();
        if (data.status === 'accepted' || data.status === 'out_for_delivery') {
          o.push({ id: docSnap.id, ...data });
        }
      });
      setOrders(o);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching driver orders:", error);
      setLoading(false);
    });

    return () => {
      unsubAdmin();
      unsubOrders();
    };
  }, [authLoading, adminEmail, navigate]);

  // Live GPS Tracking Loop
  useEffect(() => {
    if (!isDriving) return;

    let watchId: number;
    if ('geolocation' in navigator) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          const now = Date.now();
          const localLastGps = parseInt(localStorage.getItem('lastGpsUpdate') || '0', 10);
          
          if (now - localLastGps < 60000) return; // 1-minute throttle across tabs
          localStorage.setItem('lastGpsUpdate', now.toString());

          const { latitude, longitude } = pos.coords;
          // Update the driverLocation on all active orders this driver is handling
          const currentOrders = ordersRef.current;
          
          if (currentOrders.length === 0) return;

          currentOrders.forEach(async (order) => {
            if (order.driverStatus === 'out_for_delivery') {
              try {
                await updateDoc(doc(db, 'pos_orders', order.id), {
                  driverLocation: {
                    lat: latitude,
                    lng: longitude,
                    timestamp: new Date().toISOString()
                  }
                });
              } catch (err) {
                console.error('Failed to update GPS for order', order.id, err);
              }
            }
          });
        },
        (err) => {
          console.error("GPS Watch Error:", err);
        },
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 }
      );
    }

    return () => {
      if (watchId !== undefined && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [isDriving]);

  const handleOpenMaps = (address: string) => {
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`, '_blank');
  };

  const handleBatchRoute = () => {
    if (selectedOrders.size === 0) return;
    const selectedAddresses = orders
      .filter(o => selectedOrders.has(o.id))
      .map(o => o.deliveryAddress);
    
    if (selectedAddresses.length === 0) return;
    
    const destination = encodeURIComponent(selectedAddresses[selectedAddresses.length - 1]);
    const waypoints = selectedAddresses.slice(0, -1).map(addr => encodeURIComponent(addr)).join('|');
    
    let url = `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
    if (waypoints) {
      url += `&waypoints=${waypoints}`;
    }
    window.open(url, '_blank');
  };

  const handleRequestLocation = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          alert('GPS Location secured successfully!');
        },
        (err) => {
          alert('Failed to get location. Please check your browser permissions.');
          console.error(err);
        },
        { enableHighAccuracy: true }
      );
    } else {
      alert('Geolocation is not supported by your browser.');
    }
  };

  const toggleOrderSelection = (orderId: string) => {
    const newSet = new Set(selectedOrders);
    if (newSet.has(orderId)) {
      newSet.delete(orderId);
    } else {
      newSet.add(orderId);
    }
    setSelectedOrders(newSet);
  };

  const handleStartDelivery = async (orderId: string) => {
    try {
      await updateDoc(doc(db, 'pos_orders', orderId), {
        driverStatus: 'out_for_delivery'
      });
    } catch (err) {
      console.error('Error starting delivery:', err);
    }
  };

  const handleReturnToDispatch = async (orderId: string) => {
    if (!window.confirm('Are you sure you want to return this delivery to dispatch?')) return;
    try {
      await updateDoc(doc(db, 'pos_orders', orderId), {
        status: 'pending_delivery',
        driverEmail: null,
        driverStatus: null
      });
    } catch (err) {
      console.error('Error returning delivery:', err);
      alert('Failed to return delivery to dispatch.');
    }
  };

  const getDistanceFromLatLonInMiles = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 3958.8; // Radius of the earth in miles
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * 
      Math.sin(dLon / 2) * Math.sin(dLon / 2); 
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); 
    return R * c;
  };

  const handleInitiateCompletion = async (order: any) => {
    setGeofencingLoading(true);
    try {
      // 1. Get driver's current location
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000 });
      });
      const driverLat = pos.coords.latitude;
      const driverLng = pos.coords.longitude;

      // 2. Geocode destination address
      const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(order.deliveryAddress)}&key=${import.meta.env.VITE_GOOGLE_MAPS_API_KEY}`);
      const data = await res.json();
      
      if (data.results && data.results.length > 0) {
        const destLat = data.results[0].geometry.location.lat;
        const destLng = data.results[0].geometry.location.lng;

        // 3. Calculate distance
        const dist = getDistanceFromLatLonInMiles(driverLat, driverLng, destLat, destLng);
        if (dist > 0.5) {
          alert(`You are ${dist.toFixed(2)} miles away from the delivery address. You must be within 0.5 miles to complete this order.`);
          setGeofencingLoading(false);
          return;
        }
      } else {
        alert("Could not verify destination coordinates. Proceeding with completion.");
      }

      // Geofence passed. Open camera.
      setActivePhotoOrderId(order.id);
      openCamera();
    } catch (err) {
      console.error("Geofencing error:", err);
      alert("Could not verify your location. Please ensure location services are enabled.");
    }
    setGeofencingLoading(false);
  };

  const openCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      setCameraStream(stream);
      setIsCameraOpen(true);
      // We must wait for the video element to render before attaching the stream
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 100);
    } catch (err) {
      console.error("Error accessing camera:", err);
      alert("Could not access camera. Please allow camera permissions.");
    }
  };

  const closeCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
    }
    setCameraStream(null);
    setIsCameraOpen(false);
    setActivePhotoOrderId(null);
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current || !activePhotoOrderId) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      closeCamera();
      
      const file = new File([blob], `delivery_${Date.now()}.jpg`, { type: 'image/jpeg' });
      await processPhotoUpload(file, activePhotoOrderId);
    }, 'image/jpeg', 0.8);
  };

  const processPhotoUpload = async (file: File, orderId: string) => {
    setUploadProgress(1);
    setPhotoError('');

    try {
      const storageRef = ref(storage, `deliveries/${orderId}/${file.name}`);
      const uploadTask = uploadBytesResumable(storageRef, file);

      uploadTask.on('state_changed', 
        (snapshot) => {
          const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          setUploadProgress(progress);
        },
        (error) => {
          console.error(error);
          setPhotoError("Upload failed: " + error.message);
          setUploadProgress(0);
        },
        async () => {
          const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
          
          // Update Order Status
          await updateDoc(doc(db, 'pos_orders', orderId), {
            status: 'completed',
            driverStatus: 'delivered',
            proofOfDeliveryUrl: downloadURL,
            completedAt: serverTimestamp()
          });

          setUploadProgress(0);
        }
      );
    } catch (err: any) {
      setPhotoError(err.message);
      setUploadProgress(0);
    }
  };

  if (authLoading || loading) return <div className="min-h-screen bg-surface-950 flex items-center justify-center text-primary-500">Loading Driver App...</div>;

  return (
    <div className="min-h-screen bg-surface-950 flex flex-col pb-20">
      {/* In-App Camera Overlay */}
      {isCameraOpen && (
        <div className="fixed inset-0 bg-black z-50 flex flex-col">
          <div className="flex items-center justify-between p-4 bg-black/50 absolute top-0 left-0 right-0 z-10">
            <button onClick={closeCamera} className="text-white bg-white/20 p-2 rounded-full">
              <ArrowLeft className="w-6 h-6" />
            </button>
            <span className="text-white font-medium shadow-md">Take Proof of Delivery</span>
            <div className="w-10"></div>
          </div>
          
          <div className="flex-1 relative overflow-hidden bg-black flex items-center justify-center">
            <video 
              ref={videoRef} 
              autoPlay 
              playsInline 
              className="absolute min-w-full min-h-full object-cover"
            />
            <canvas ref={canvasRef} className="hidden" />
          </div>

          <div className="p-8 bg-black flex justify-center pb-12">
            <button 
              onClick={capturePhoto}
              className="w-20 h-20 bg-white rounded-full border-4 border-gray-300 active:bg-gray-200 transition-colors"
            />
          </div>
        </div>
      )}

      {/* Header */}
      <div className="bg-surface-900 border-b border-surface-800 p-4 sticky top-0 z-10 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-3">
          <Link to="/" className="p-2 -ml-2 text-surface-400 hover:text-surface-100 transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <Truck className="w-6 h-6 text-orange-500" />
          <h1 className="text-xl font-bold text-surface-100">Driver App</h1>
        </div>
        <Link to="/dashboard" className="p-2 rounded-lg bg-surface-800 text-surface-400 hover:text-white transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </Link>
      </div>

      <div className="flex-1 p-4 md:p-6 max-w-4xl mx-auto w-full space-y-6">
        
        {/* Deliveries */}
        {isDriving && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-surface-100">Assigned Deliveries</h2>
              {selectedOrders.size > 0 && (
                <button
                  onClick={handleBatchRoute}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-medium shadow-lg shadow-blue-500/20 flex items-center gap-2"
                >
                  <NavigationIcon className="w-4 h-4" /> Batch Route ({selectedOrders.size})
                </button>
              )}
            </div>

            {orders.length === 0 ? (
              <div className="bg-surface-900 rounded-2xl border border-surface-800 p-8 text-center">
                <Truck className="w-12 h-12 text-surface-700 mx-auto mb-3" />
                <p className="text-surface-400">No active deliveries assigned to you.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {orders.map(order => (
                  <div key={order.id} className="bg-surface-900 border border-surface-800 rounded-xl p-5 shadow-lg relative">
                    <div className="absolute top-4 right-4">
                      <input 
                        type="checkbox" 
                        checked={selectedOrders.has(order.id)}
                        onChange={() => toggleOrderSelection(order.id)}
                        className="w-5 h-5 accent-orange-500 rounded cursor-pointer"
                      />
                    </div>
                    
                    <p className="text-xs text-surface-500 font-bold mb-2">ORDER #{order.id.slice(-6).toUpperCase()}</p>
                    <div className="flex items-start gap-3 mb-4">
                      <MapPin className="w-5 h-5 text-orange-400 shrink-0 mt-0.5" />
                      <span className="text-surface-200 text-sm">{order.deliveryAddress}</span>
                    </div>

                    <div className="flex gap-2">
                      <button 
                        onClick={() => handleOpenMaps(order.deliveryAddress)}
                        className="flex-1 py-2.5 bg-surface-800 hover:bg-surface-700 text-surface-200 text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors"
                      >
                        <NavigationIcon className="w-4 h-4 text-blue-400" /> Navigate
                      </button>
                      
                      {order.driverStatus !== 'out_for_delivery' ? (
                        <button 
                          onClick={() => handleStartDelivery(order.id)}
                          className="flex-1 py-2.5 bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors shadow-lg shadow-purple-500/20"
                        >
                          <Truck className="w-4 h-4" /> Start Delivery
                        </button>
                      ) : activePhotoOrderId === order.id ? (
                        <div className="flex-1 relative bg-surface-800 rounded-lg overflow-hidden border border-emerald-500/30 h-10 flex items-center justify-center">
                          <span className="text-emerald-400 font-bold text-sm">
                            {uploadProgress > 0 ? `Uploading ${Math.round(uploadProgress)}%` : 'Processing...'}
                          </span>
                        </div>
                      ) : (
                        <div className="flex-1 relative">
                          <button 
                            onClick={() => handleInitiateCompletion(order)}
                            disabled={uploadProgress > 0 || geofencingLoading}
                            className="w-full py-2.5 bg-green-600 hover:bg-green-500 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                          >
                            <Camera className="w-4 h-4" /> 
                            {geofencingLoading ? 'Verifying location...' : uploadProgress > 0 ? `Uploading ${Math.round(uploadProgress)}%` : 'Take Photo & Complete'}
                          </button>
                        </div>
                      )}
                    </div>
                    
                    <button 
                      onClick={() => handleReturnToDispatch(order.id)}
                      className="w-full mt-3 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors border border-red-500/20"
                    >
                      Return to Dispatch
                    </button>

                    {photoError && activePhotoOrderId === order.id && <p className="text-red-400 text-xs mt-2">{photoError}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
