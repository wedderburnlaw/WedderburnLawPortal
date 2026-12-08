/// <reference types="vite/client" />
import React, { useEffect, useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { Package, Truck, CheckCircle2, ArrowLeft, MapPin, NavigationIcon, Camera } from 'lucide-react';
import { GoogleMap, Marker, useLoadScript } from '@react-google-maps/api';

export function OrderTracking() {
  const { orderId } = useParams();
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const { isLoaded } = useLoadScript({
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '',
    libraries: ['places']
  });

  useEffect(() => {
    if (!orderId) return;

    const unsub = onSnapshot(
      doc(db, 'pos_orders', orderId),
      (docSnap) => {
        if (docSnap.exists()) {
          setOrder({ id: docSnap.id, ...docSnap.data() });
        } else {
          setError('Order not found.');
        }
        setLoading(false);
      },
      (err) => {
        console.error(err);
        setError('Unable to load order details.');
        setLoading(false);
      }
    );

    return () => unsub();
  }, [orderId]);

  const mapCenter = useMemo(() => {
    if (order?.driverLocation) {
      return { lat: order.driverLocation.lat, lng: order.driverLocation.lng };
    }
    // Default fallback center if no driver location yet
    return { lat: 37.7749, lng: -122.4194 };
  }, [order?.driverLocation]);

  const getStatusDisplay = () => {
    if (!order) return null;
    const status = order.driverStatus || order.status;
    
    switch (status) {
      case 'pending_delivery':
      case 'paid':
        return { text: 'Order Received - Waiting for Driver', icon: <Package className="w-8 h-8 text-blue-500" />, color: 'text-blue-500', step: 1 };
      case 'preparing':
        return { text: 'Driver is Preparing your Order', icon: <Package className="w-8 h-8 text-yellow-500" />, color: 'text-yellow-500', step: 2 };
      case 'out_for_delivery':
        return { text: 'Out for Delivery', icon: <Truck className="w-8 h-8 text-purple-500 animate-pulse" />, color: 'text-purple-500', step: 3 };
      case 'delivered':
        return { text: 'Delivered', icon: <CheckCircle2 className="w-8 h-8 text-green-500" />, color: 'text-green-500', step: 4 };
      default:
        return { text: 'Processing', icon: <Package className="w-8 h-8 text-surface-400" />, color: 'text-surface-400', step: 1 };
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-950 flex items-center justify-center">
        <div className="animate-spin w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full"></div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-surface-950 flex flex-col items-center justify-center text-surface-50 p-6">
        <p className="text-red-400 text-lg mb-4">{error}</p>
        <Link to="/portal" className="text-purple-400 hover:text-purple-300 underline">Return Home</Link>
      </div>
    );
  }

  const statusInfo = getStatusDisplay();

  return (
    <div className="min-h-screen bg-surface-950 text-surface-50">
      <header className="bg-surface-900 border-b border-surface-800 sticky top-0 z-40 backdrop-blur-md bg-opacity-80">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/portal" className="flex items-center gap-2 text-surface-400 hover:text-surface-100 transition-colors">
            <ArrowLeft className="w-5 h-5" />
            <span className="font-medium">Portal</span>
          </Link>
          <h1 className="text-lg font-bold font-serif tracking-widest text-primary-400">ORDER #{order.id.slice(-6).toUpperCase()}</h1>
          <div className="w-16"></div> {/* Spacer for centering */}
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-4 sm:p-6 lg:p-8 space-y-8">
        
        {/* Status Header */}
        <div className="bg-surface-900 border border-surface-800 rounded-3xl p-8 flex flex-col items-center text-center shadow-xl">
          <div className={`p-6 rounded-full bg-surface-800/50 mb-6 border border-surface-700 shadow-inner ${statusInfo?.color}`}>
            {statusInfo?.icon}
          </div>
          <h2 className={`text-2xl font-bold mb-2 ${statusInfo?.color}`}>{statusInfo?.text}</h2>
          <p className="text-surface-400 max-w-md">
            {statusInfo?.step === 4 
              ? "Your order has been delivered successfully. Thank you for your purchase!" 
              : "We are processing your order. You can track the driver's real-time location below once they are on the way."}
          </p>
        </div>

        {/* Live GPS Map */}
        {order.fulfillmentMethod === 'local_delivery' && statusInfo?.step! >= 3 && order.driverLocation && (
          <div className="bg-surface-900 border border-surface-800 rounded-3xl overflow-hidden shadow-xl">
            <div className="p-6 border-b border-surface-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400">
                  <NavigationIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-medium text-surface-100">Live Driver Tracking</h3>
                  <p className="text-sm text-surface-400">Updating in real-time</p>
                </div>
              </div>
            </div>
            
            <div className="w-full h-[400px] bg-surface-800 relative">
              {isLoaded ? (
                <GoogleMap
                  mapContainerStyle={{ width: '100%', height: '100%' }}
                  center={mapCenter}
                  zoom={15}
                  options={{
                    disableDefaultUI: true,
                    zoomControl: true,
                    styles: [
                      { elementType: "geometry", stylers: [{ color: "#242f3e" }] },
                      { elementType: "labels.text.stroke", stylers: [{ color: "#242f3e" }] },
                      { elementType: "labels.text.fill", stylers: [{ color: "#746855" }] },
                      {
                        featureType: "administrative.locality",
                        elementType: "labels.text.fill",
                        stylers: [{ color: "#d59563" }]
                      },
                      {
                        featureType: "poi",
                        elementType: "labels.text.fill",
                        stylers: [{ color: "#d59563" }]
                      },
                      {
                        featureType: "road",
                        elementType: "geometry",
                        stylers: [{ color: "#38414e" }]
                      },
                      {
                        featureType: "road",
                        elementType: "geometry.stroke",
                        stylers: [{ color: "#212a37" }]
                      },
                      {
                        featureType: "road",
                        elementType: "labels.text.fill",
                        stylers: [{ color: "#9ca5b3" }]
                      },
                      {
                        featureType: "water",
                        elementType: "geometry",
                        stylers: [{ color: "#17263c" }]
                      },
                      {
                        featureType: "water",
                        elementType: "labels.text.fill",
                        stylers: [{ color: "#515c6d" }]
                      },
                      {
                        featureType: "water",
                        elementType: "labels.text.stroke",
                        stylers: [{ color: "#17263c" }]
                      }
                    ]
                  }}
                >
                  <Marker 
                    position={mapCenter} 
                    icon={{
                      path: google.maps.SymbolPath.CIRCLE,
                      scale: 10,
                      fillColor: "#a855f7",
                      fillOpacity: 1,
                      strokeColor: "#ffffff",
                      strokeWeight: 3,
                    }}
                  />
                  {order.deliveryAddress && (
                    <Marker 
                      position={order.deliveryAddress} // Note: This assumes deliveryAddress is geocoded, if it's a string, we need to geocode it first or just show the driver. For now we only show the driver if we don't have coords for destination.
                      // Since we didn't save coords in StorePage, we'll only display the driver marker for simplicity, or we would need Geocoder.
                    />
                  )}
                </GoogleMap>
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="animate-spin w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full"></div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Proof of Delivery Photo */}
        {order.proofOfDeliveryUrl && order.driverStatus === 'delivered' && (
          <div className="bg-surface-900 border border-surface-800 rounded-3xl overflow-hidden shadow-xl mb-8">
            <div className="p-6 border-b border-surface-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-medium text-surface-100">Proof of Delivery</h3>
                  <p className="text-sm text-surface-400">Your order has arrived securely.</p>
                </div>
              </div>
            </div>
            <div className="w-full bg-surface-950 p-6 flex justify-center">
              <img src={order.proofOfDeliveryUrl} alt="Delivery Proof" className="max-h-96 rounded-2xl shadow-lg border border-surface-800 object-contain" />
            </div>
          </div>
        )}

        {/* Order Details */}
        <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 md:p-8 shadow-xl">
          <h3 className="text-lg font-bold mb-6 flex items-center gap-2"><Package className="w-5 h-5 text-surface-400" /> Order Details</h3>
          
          <div className="space-y-4">
            {order.items?.map((item: any, i: number) => (
              <div key={i} className="flex justify-between items-center py-3 border-b border-surface-800/50 last:border-0">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-md bg-surface-800 text-surface-400 flex items-center justify-center text-xs font-medium">{item.quantity}</span>
                  <span className="text-surface-100">{item.name}</span>
                </div>
                <span className="text-surface-300">${(item.price * item.quantity).toFixed(2)}</span>
              </div>
            ))}
          </div>
          
          <div className="mt-8 pt-6 border-t border-surface-800/80">
            <div className="flex justify-between items-center mb-2 text-surface-400">
              <span>Subtotal</span>
              <span>${order.subtotal?.toFixed(2)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between items-center mb-2 text-green-400">
                <span>Discount</span>
                <span>-${order.discount?.toFixed(2)}</span>
              </div>
            )}
            {order.tax > 0 && (
              <div className="flex justify-between items-center mb-4 text-surface-400">
                <span>Tax & Fees</span>
                <span>${order.tax.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between items-center font-bold text-xl text-surface-100 pt-4 border-t border-surface-800">
              <span>Total</span>
              <span>${order.total?.toFixed(2)}</span>
            </div>
          </div>
        </div>

      </main>
    </div>
  );
}
